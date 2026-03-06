import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { createPublicClient, http, decodeEventLog } from 'viem';
import { base } from 'viem/chains';
import { dailySpinContractAddress, dailySpinContractABI } from '@/lib/contract';

const client = createPublicClient({
  chain: base,
  transport: http('https://mainnet.base.org'),
});

// Prize amounts in ETH for each segment (0 = no prize)
const SEGMENT_PRIZES: Record<number, number> = {
  1: 0,         // Better Luck Next Time
  2: 0,         // So Close!
  3: 0.0005,    // 0.0005 ETH Lucky Win
  4: 0,         // Spin Again Later
  5: 0.001,     // 0.001 ETH Big Win
  6: 0.0002,    // 0.0002 ETH Reward
  7: 0.0002,    // 0.0002 ETH Reward
  8: 0.0001,    // 0.0001 ETH Small Win
};

const SPIN_ZONE_SIZE = 45;
const SPIN_RESULT_OFFSET_DEG = 22.5;
const SPIN_WHEEL_VISUAL_OFFSET_DEG = 0;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, txHash, wheelRotation } = body as {
      userAddress: string;
      txHash: string;
      wheelRotation: number;
    };

    const address = (userAddress as string)?.toLowerCase();
    if (!address || !txHash || wheelRotation === undefined) {
      return NextResponse.json(
        { error: 'Missing userAddress, txHash, or wheelRotation' },
        { status: 400 }
      );
    }

    // Verify tx on-chain
    const receipt = await client.getTransactionReceipt({ hash: txHash as `0x${string}` });
    if (receipt.status !== 'success') {
      return NextResponse.json({ error: 'Spin transaction failed on-chain' }, { status: 400 });
    }

    await connectDB();

    // Prevent double-claim for same tx
    const existingSpin = await User.findOne({
      address,
      [`spins.${txHash}`]: { $exists: true },
    });
    if (existingSpin) {
      return NextResponse.json({ error: 'Spin already claimed', alreadyClaimed: true }, { status: 409 });
    }

    // Determine segment from wheel rotation (client-side wheel is source of truth for prize)
    const actualDegRaw = ((wheelRotation % 360) + 360) % 360;
    const normalizedVisualDeg = (actualDegRaw + SPIN_WHEEL_VISUAL_OFFSET_DEG + 360) % 360;
    const pointerRelativeDeg = (360 - normalizedVisualDeg + SPIN_RESULT_OFFSET_DEG) % 360;
    const segmentNumber = (Math.floor(pointerRelativeDeg / SPIN_ZONE_SIZE) % 8) + 1;
    const prizeAmount = SEGMENT_PRIZES[segmentNumber] ?? 0;

    // Extract on-chain SpinUsed event so we know this tx really called DailySpin.spin
    let spinsLeftOnChain: bigint | null = null;
    for (const log of receipt.logs) {
      if (log.address?.toLowerCase() !== dailySpinContractAddress.toLowerCase()) continue;
      try {
        const decoded = decodeEventLog({
          abi: dailySpinContractABI,
          data: log.data,
          topics: log.topics,
        });
        if (decoded.eventName === 'SpinUsed' && decoded.args) {
          const { spinsLeft } = decoded.args as unknown as { user: string; spinsLeft: bigint };
          spinsLeftOnChain = spinsLeft;
          break;
        }
      } catch {
        // ignore logs that don't match DailySpin's events
      }
    }

    if (spinsLeftOnChain == null) {
      return NextResponse.json(
        { error: 'No SpinUsed event found for this transaction' },
        { status: 400 }
      );
    }

    // Credit freeSpinBalance (non-withdrawable)
    const user = await User.findOneAndUpdate(
      { address },
      {
        $inc: {
          balance: prizeAmount,
          freeSpinBalance: prizeAmount,
        },
        $set: {
          updatedAt: new Date(),
          [`spins.${txHash}`]: { segment: segmentNumber, prize: prizeAmount, ts: Date.now() },
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      segment: segmentNumber,
      prizeAmount,
      newBalance: user.balance,
      freeSpinBalance: user.freeSpinBalance,
      spinsLeft: Number(spinsLeftOnChain),
    });
  } catch (e: any) {
    console.error('POST /api/spin/claim:', e);
    return NextResponse.json({ error: e?.message || 'Spin claim failed' }, { status: 500 });
  }
}

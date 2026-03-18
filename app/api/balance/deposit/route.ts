import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { formatEther, decodeEventLog } from 'viem';
import { publicClient } from '@/lib/viem';
import { contractAddress, contractABI } from '@/lib/contract';

const TREASURY = contractAddress.toLowerCase();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, txHash } = body;
    const address = (userAddress as string)?.toLowerCase();
    if (!address || !txHash) {
      return NextResponse.json(
        { error: 'Missing userAddress or txHash' },
        { status: 400 }
      );
    }

    let receipt: Awaited<ReturnType<typeof publicClient.getTransactionReceipt>>;
    try {
      receipt = await publicClient.getTransactionReceipt({ hash: txHash as `0x${string}` });
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      if (msg.toLowerCase().includes('could not be found')) {
        return NextResponse.json(
          { error: 'Transaction not found yet (still pending or wrong network/RPC)' },
          { status: 404 }
        );
      }
      throw e;
    }
    if (receipt.status !== 'success') {
      return NextResponse.json({ error: 'Transaction failed on-chain' }, { status: 400 });
    }

    // Prefer EthDeposited event so we support deposits that arrive via internal calls
    let ethAmount = 0;
    for (const log of receipt.logs) {
      if (log.address?.toLowerCase() !== TREASURY) continue;
      try {
        const decoded = decodeEventLog({
          abi: contractABI,
          data: log.data,
          topics: log.topics,
        });
        if (decoded.eventName === 'EthDeposited' && decoded.args) {
          const { user, amount } = decoded.args as unknown as { user: string; amount: bigint };
          if (user.toLowerCase() === address) {
            ethAmount = Number(formatEther(amount));
            break;
          }
        }
      } catch {
        // ignore non-matching logs
      }
    }

    // Fallback: direct simple transfer to treasury contract
    if (ethAmount <= 0) {
      const tx = await publicClient.getTransaction({ hash: txHash as `0x${string}` });
      if (tx.from.toLowerCase() !== address) {
        return NextResponse.json({ error: 'Transaction sender mismatch' }, { status: 400 });
      }
      const toAddr = tx.to?.toLowerCase();
      if (!toAddr || toAddr !== TREASURY) {
        return NextResponse.json(
          { error: 'Transaction not sent to Blitz treasury contract or no EthDeposited event' },
          { status: 400 }
        );
      }
      ethAmount = Number(formatEther(tx.value));
    }

    if (ethAmount <= 0) {
      return NextResponse.json({ error: 'Zero value transaction' }, { status: 400 });
    }

    await connectDB();

    const existing = await User.findOne({ address, [`deposits.${txHash}`]: { $exists: true } });
    if (existing) {
      return NextResponse.json({ error: 'Deposit already credited', newBalance: existing.balance }, { status: 409 });
    }

    const user = await User.findOneAndUpdate(
      { address },
      {
        $inc: { balance: ethAmount, totalDeposited: ethAmount },
        $set: { updatedAt: new Date(), [`deposits.${txHash}`]: ethAmount },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      credited: ethAmount,
      newBalance: user.balance,
    });
  } catch (e: any) {
    console.error('POST deposit:', e);
    return NextResponse.json({ error: e?.message || 'Deposit failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { User } from '@/models/User';
import { createPublicClient, http, encodePacked, keccak256, getAddress, parseEther } from 'viem';
import { signMessage } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';
import { contractAddress, contractABI, BASE_SEPOLIA_CHAIN_ID } from '@/lib/contract';

const client = createPublicClient({
  chain: baseSepolia,
  transport: http('https://sepolia.base.org'),
});

function deriveNonceFromUser(withdrawals: { nonce: number }[] | undefined): bigint {
  if (!withdrawals || withdrawals.length === 0) return BigInt(0);
  const maxNonce = withdrawals.reduce((max, w) => (w.nonce > max ? w.nonce : max), -1);
  return BigInt(maxNonce + 1);
}

async function readUserNonce(address: `0x${string}`): Promise<bigint | null> {
  const checks: Array<'getUserNonce' | 'userNonce' | 'nonces'> = ['getUserNonce', 'userNonce', 'nonces'];
  for (const fn of checks) {
    try {
      const nonce = await client.readContract({
        address: contractAddress as `0x${string}`,
        abi: contractABI,
        functionName: fn,
        args: [address],
      }) as bigint;
      return nonce;
    } catch {
      // Try next method name.
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address: rawAddress, amount } = body;
    const address = (rawAddress as string)?.toLowerCase();
    if (!address || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'Missing or invalid address / amount' },
        { status: 400 }
      );
    }

    const privateKey = process.env.WITHDRAWAL_SIGNER_PRIVATE_KEY as `0x${string}` | undefined;
    if (!privateKey || !privateKey.startsWith('0x')) {
      return NextResponse.json(
        { error: 'Server withdrawal signer not configured' },
        { status: 500 }
      );
    }

    await connectDB();

    const user = await User.findOne({ address }).lean() as { balance: number; withdrawals: { amount: number; nonce: number; status: string }[] } | null;
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    const balance = Number(user.balance) ?? 0;
    if (balance < amount) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    const contractCode = await client.getCode({ address: getAddress(contractAddress) });
    if (!contractCode || contractCode === '0x') {
      return NextResponse.json(
        { error: `No contract bytecode found at ${contractAddress} on Base Sepolia.` },
        { status: 500 }
      );
    }

    const onchainNonce = await readUserNonce(getAddress(address));
    const nonceBigInt = onchainNonce ?? deriveNonceFromUser(user.withdrawals);
    const nonce = Number(nonceBigInt);

    // Must match frontend: parseEther(String(amt)) — same wei the contract will receive
    const amountWei = parseEther(String(amount));
    const messageHash = keccak256(
      encodePacked(
        ['address', 'uint256', 'uint256', 'address', 'uint256'],
        [
          getAddress(address),
          amountWei,
          BigInt(nonce),
          getAddress(contractAddress),
          BigInt(BASE_SEPOLIA_CHAIN_ID),
        ]
      )
    );

    const signature = await signMessage({
      message: { raw: messageHash as `0x${string}` },
      privateKey,
    });

    await User.findOneAndUpdate(
      { address },
      {
        $inc: { balance: -amount },
        $push: {
          withdrawals: {
            amount,
            nonce,
            txHash: null,
            status: 'pending',
            createdAt: new Date(),
          },
        },
      }
    );

    return NextResponse.json({
      success: true,
      amount,
      nonce,
      signature,
    });
  } catch (e) {
    console.error('POST withdraw-request:', e);
    if (isMongoConnectionError(e)) {
      clearConnectionCache();
      return NextResponse.json(
        { error: 'Database temporarily unavailable' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Withdrawal request failed' },
      { status: 500 }
    );
  }
}

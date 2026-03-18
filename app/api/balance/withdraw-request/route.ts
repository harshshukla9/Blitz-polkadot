import { NextRequest, NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { User } from '@/models/User';
import { encodePacked, keccak256, getAddress, parseEther } from 'viem';
import { privateKeyToAccount, signMessage } from 'viem/accounts';
import { contractAddress, contractABI, BASE_CHAIN_ID } from '@/lib/contract';
import { publicClient } from '@/lib/viem';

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
    const signerAccount = privateKeyToAccount(privateKey);

    // Ensure the configured signer matches what the contract expects.
    const expectedSigner = await publicClient.readContract({
      address: contractAddress as `0x${string}`,
      abi: contractABI,
      functionName: 'serverSigner',
    }) as `0x${string}`;
    if (expectedSigner.toLowerCase() !== signerAccount.address.toLowerCase()) {
      return NextResponse.json(
        {
          error: 'Server signer mismatch with contract',
          expected: expectedSigner,
          configured: signerAccount.address,
        },
        { status: 500 }
      );
    }

    await connectDB();

    const user = await User.findOne({ address }).lean() as {
      balance: number;
      freeSpinBalance?: number;
      withdrawals: { amount: number; nonce: number; status: string }[];
    } | null;
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    const balance = Number(user.balance) ?? 0;
    const freeSpinBalance = Number(user.freeSpinBalance ?? 0);
    const withdrawableBalance = Math.max(0, balance - freeSpinBalance);
    if (withdrawableBalance < amount) {
      return NextResponse.json({ error: 'Insufficient withdrawable balance' }, { status: 400 });
    }

    // Read nonce directly from Blitz contract on Polkadot EVM testnet
    const nonceBigInt = await publicClient.readContract({
      address: contractAddress as `0x${string}`,
      abi: contractABI,
      functionName: 'getUserNonce',
      args: [getAddress(address)],
    }) as bigint;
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
          BigInt(BASE_CHAIN_ID),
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
      signer: signerAccount.address,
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

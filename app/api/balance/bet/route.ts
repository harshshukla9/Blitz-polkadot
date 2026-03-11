import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, amount, source } = body as {
      userAddress?: string;
      amount?: number | string;
      source?: 'main' | 'flywheel';
    };
    const address = (userAddress as string | undefined)?.toLowerCase();
    const betAmount = Number(amount);
    if (!address || !(betAmount > 0) || (source !== 'main' && source !== 'flywheel')) {
      return NextResponse.json(
        { error: 'Missing or invalid userAddress, amount, or source' },
        { status: 400 }
      );
    }
    await connectDB();
    const user = await User.findOne({ address }).lean() as {
      balance: number;
      freeSpinBalance?: number;
    } | null;
    const balance = Number(user?.balance ?? 0);
    const freeSpinBalance = Number(user?.freeSpinBalance ?? 0);
    const withdrawableBalance = Math.max(0, balance - freeSpinBalance);

    if (source === 'main') {
      if (withdrawableBalance < betAmount) {
        return NextResponse.json(
          { error: 'Insufficient main balance' },
          { status: 400 }
        );
      }
    } else {
      // flywheel
      if (freeSpinBalance < betAmount) {
        return NextResponse.json(
          { error: 'Insufficient flywheel balance' },
          { status: 400 }
        );
      }
    }

    const inc: Record<string, number> = { balance: -betAmount };
    if (source === 'flywheel') {
      inc.freeSpinBalance = -betAmount;
    }

    const updated = await User.findOneAndUpdate(
      {
        address,
        ...(source === 'main'
          ? { balance: { $gte: betAmount }, $expr: { $gte: [{ $subtract: ['$balance', '$freeSpinBalance'] }, betAmount] } }
          : { freeSpinBalance: { $gte: betAmount } }),
      },
      { $inc: inc, $set: { updatedAt: new Date() } },
      { new: true }
    );
    if (!updated) {
      return NextResponse.json(
        { error: 'Insufficient balance or user not found' },
        { status: 400 }
      );
    }
    const betId = `box_${Date.now()}_${address.slice(-6)}`;
    return NextResponse.json({
      success: true,
      betId,
      remainingBalance: updated.balance,
    });
  } catch (e) {
    console.error('POST bet:', e);
    return NextResponse.json({ error: 'Bet failed' }, { status: 500 });
  }
}

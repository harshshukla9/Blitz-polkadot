import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userAddress, winAmount, betId, betAmount, source } = body as {
      userAddress?: string;
      winAmount?: number | string;
      betId?: string;
      betAmount?: number | string;
      source?: 'main' | 'flywheel';
    };
    const address = (userAddress as string | undefined)?.toLowerCase();
    const amount = Number(winAmount);
    const stake = Number(betAmount ?? 0);
    if (!address || !(amount > 0)) {
      return NextResponse.json(
        { error: 'Missing or invalid userAddress, winAmount' },
        { status: 400 }
      );
    }
    await connectDB();
    let update: Record<string, unknown>;
    if (source === 'flywheel' && stake > 0) {
      // Flywheel bet: principal comes back to flywheel, profit goes to main.
      update = {
        $inc: { balance: amount, freeSpinBalance: stake },
        $set: { updatedAt: new Date() },
      };
    } else {
      // Default: credit all winnings to main balance.
      update = {
        $inc: { balance: amount },
        $set: { updatedAt: new Date() },
      };
    }
    const user = await User.findOneAndUpdate(
      { address },
      update,
      { upsert: true, new: true }
    );
    return NextResponse.json({
      success: true,
      newBalance: user.balance,
      winAmount: amount,
    });
  } catch (e) {
    console.error('POST win:', e);
    return NextResponse.json({ error: 'Credit failed' }, { status: 500 });
  }
}

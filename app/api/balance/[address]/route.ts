import { NextRequest, NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { User } from '@/models/User';

export async function GET(
  _request: NextRequest,
  { params }: { params: { address: string } }
) {
  try {
    const address = params.address?.toLowerCase();
    if (!address) {
      return NextResponse.json({ error: 'Address required' }, { status: 400 });
    }
    await connectDB();
    const user = await User.findOne({ address });
    const balance = user ? Number(user.balance) : 0;
    const freeSpinBalance = user ? Number(user.freeSpinBalance ?? 0) : 0;
    const withdrawableBalance = Math.max(0, balance - freeSpinBalance);
    const icon = user?.icon ?? null;
    return NextResponse.json({ balance, icon, freeSpinBalance, withdrawableBalance });
  } catch (e) {
    console.error('GET balance:', e);
    if (isMongoConnectionError(e)) {
      clearConnectionCache();
      return NextResponse.json(
        { error: 'Database temporarily unavailable. Check your MongoDB Atlas cluster.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Failed to fetch balance' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { User } from '@/models/User';

export async function GET() {
  try {
    await connectDB();
    const result = await User.aggregate([
      { $group: { _id: null, tvl: { $sum: '$totalDeposited' } } },
    ]);
    const tvl = result[0]?.tvl ?? 0;
    return NextResponse.json({ tvl });
  } catch (e) {
    console.error('GET TVL:', e);
    if (isMongoConnectionError(e)) {
      clearConnectionCache();
      return NextResponse.json(
        { error: 'Database temporarily unavailable. Check your MongoDB Atlas cluster.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Failed to fetch TVL' }, { status: 500 });
  }
}

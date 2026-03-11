import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Prediction } from '@/models/Prediction';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const address = searchParams.get('address');

    if (!address) {
      return NextResponse.json({ error: 'Missing address' }, { status: 400 });
    }

    await connectDB();

    const predictions = await Prediction.find({
      userAddress: address.toLowerCase(),
      settled: false,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return NextResponse.json({ predictions });
  } catch (e) {
    console.error('[prediction/active]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


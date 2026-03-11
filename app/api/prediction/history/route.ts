import { NextRequest, NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { Prediction } from '@/models/Prediction';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export async function GET(request: NextRequest) {
  try {
    const address = request.nextUrl.searchParams.get('address')?.toLowerCase();
    const asset = request.nextUrl.searchParams.get('asset');
    const timeframeRaw = request.nextUrl.searchParams.get('timeframe');

    if (!address) {
      return NextResponse.json({ error: 'address required' }, { status: 400 });
    }

    const limit = Math.min(
      Math.max(1, Number(request.nextUrl.searchParams.get('limit')) || DEFAULT_LIMIT),
      MAX_LIMIT
    );

    await connectDB();

    const filter: Record<string, unknown> = {
      userAddress: address,
      settled: true,
    };
    if (asset) filter.asset = asset;
    const timeframe = timeframeRaw ? Number(timeframeRaw) : null;
    if (timeframe && [5, 10, 30, 60].includes(timeframe)) {
      filter.timeframe = timeframe;
    }

    const predictions = await Prediction.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ predictions });
  } catch (e) {
    console.error('[prediction/history]', e);
    if (isMongoConnectionError(e)) {
      clearConnectionCache();
      return NextResponse.json(
        {
          error:
            'Database temporarily unavailable. Check your MongoDB Atlas cluster (e.g. resume if paused, network access).',
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Failed to fetch prediction history' }, { status: 500 });
  }
}


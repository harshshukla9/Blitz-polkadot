import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { Prediction } from '@/models/Prediction';
import { fetchPrice } from '@/lib/price';
import type { Market } from '@/lib/price';
import { randomUUID } from 'crypto';

const VALID_TIMEFRAMES = [5, 10, 30, 60];
const VALID_DIRECTIONS = ['long', 'short'];
const MIN_BET = 0.000001;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userAddress, asset, timeframe, direction, amount } = body;

    if (!userAddress || typeof userAddress !== 'string') {
      return NextResponse.json({ error: 'Missing userAddress' }, { status: 400 });
    }
    if (!asset || typeof asset !== 'string') {
      return NextResponse.json({ error: 'Missing asset' }, { status: 400 });
    }
    if (!VALID_TIMEFRAMES.includes(Number(timeframe))) {
      return NextResponse.json({ error: 'Invalid timeframe. Must be 5, 10, 30, or 60.' }, { status: 400 });
    }
    if (!VALID_DIRECTIONS.includes(direction)) {
      return NextResponse.json({ error: 'Invalid direction. Must be long or short.' }, { status: 400 });
    }
    if (typeof amount !== 'number' || amount < MIN_BET) {
      return NextResponse.json({ error: `Minimum bet is ${MIN_BET}` }, { status: 400 });
    }

    await connectDB();

    const addr = userAddress.toLowerCase();

    const user = await User.findOne({ address: addr });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (user.balance < amount) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    let entryPrice: number;
    try {
      entryPrice = await fetchPrice(asset as Market);
    } catch {
      return NextResponse.json({ error: 'Failed to fetch entry price' }, { status: 503 });
    }

    const updated = await User.findOneAndUpdate(
      { address: addr, balance: { $gte: amount } },
      { $inc: { balance: -amount } },
      { new: true }
    );
    if (!updated) {
      return NextResponse.json({ error: 'Insufficient balance (race condition)' }, { status: 400 });
    }

    const predictionId = randomUUID();
    const expiresAt = new Date(Date.now() + Number(timeframe) * 1000);

    const prediction = await Prediction.create({
      predictionId,
      userAddress: addr,
      asset,
      timeframe: Number(timeframe),
      direction,
      entryPrice,
      amount,
      expiresAt,
      payout: 0,
      settled: false,
    });

    return NextResponse.json({
      predictionId: prediction.predictionId,
      entryPrice,
      expiresAt: expiresAt.toISOString(),
      remainingBalance: updated.balance,
    });
  } catch (e) {
    console.error('[prediction/place]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


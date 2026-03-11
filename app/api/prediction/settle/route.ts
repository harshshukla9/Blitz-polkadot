import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { Prediction } from '@/models/Prediction';

const WIN_MULTIPLIER = 2;
const SETTLE_GRACE_MS = 5000;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { predictionId, userAddress, exitPrice } = body;

    if (!predictionId || !userAddress || typeof exitPrice !== 'number') {
      return NextResponse.json({ error: 'Missing predictionId, userAddress, or exitPrice' }, { status: 400 });
    }

    await connectDB();

    const addr = userAddress.toLowerCase();

    const prediction = await Prediction.findOne({ predictionId, userAddress: addr });
    if (!prediction) {
      return NextResponse.json({ error: 'Prediction not found' }, { status: 404 });
    }
    if (prediction.settled) {
      return NextResponse.json({
        predictionId,
        won: prediction.won,
        payout: prediction.payout,
        exitPrice: prediction.exitPrice,
        alreadySettled: true,
      });
    }

    const expiresAt = new Date(prediction.expiresAt).getTime();
    const now = Date.now();
    if (now < expiresAt - SETTLE_GRACE_MS) {
      return NextResponse.json(
        { error: `Prediction hasn't expired yet. Expires at ${prediction.expiresAt.toISOString()}` },
        { status: 400 }
      );
    }

    const entryPrice = prediction.entryPrice as number;
    let won: boolean;
    if (prediction.direction === 'long') {
      won = exitPrice > entryPrice;
    } else {
      won = exitPrice < entryPrice;
    }

    const payout = won ? prediction.amount * WIN_MULTIPLIER : 0;

    if (won && payout > 0) {
      await User.findOneAndUpdate(
        { address: addr },
        { $inc: { balance: payout } }
      );
    }

    await Prediction.findOneAndUpdate(
      { predictionId },
      {
        $set: {
          settled: true,
          settledAt: new Date(),
          exitPrice,
          won,
          payout,
        },
      }
    );

    return NextResponse.json({
      predictionId,
      won,
      payout,
      exitPrice,
      entryPrice,
      direction: prediction.direction,
    });
  } catch (e) {
    console.error('[prediction/settle]', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


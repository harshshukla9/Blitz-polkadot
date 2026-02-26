import { NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { Trade } from '@/models/Trade';
import { User } from '@/models/User';

export async function GET() {
  try {
    await connectDB();

    // Global leaderboard: rank by total amount bet across all trades
    const stats = await Trade.aggregate([
      {
        $group: {
          _id: '$userAddress',
          totalBetted: { $sum: '$amount' },
          totalBets: { $sum: 1 },
          totalWinnings: {
            $sum: {
              $cond: [{ $eq: ['$won', true] }, '$payout', 0],
            },
          },
          wins: {
            $sum: {
              $cond: [{ $eq: ['$won', true] }, 1, 0],
            },
          },
          biggestWin: {
            $max: {
              $cond: [{ $eq: ['$won', true] }, '$payout', 0],
            },
          },
        },
      },
      {
        $addFields: {
          losses: { $subtract: ['$totalBets', '$wins'] },
          winRate: {
            $cond: [
              { $gt: ['$totalBets', 0] },
              {
                $multiply: [{ $divide: ['$wins', '$totalBets'] }, 100],
              },
              0,
            ],
          },
        },
      },
      { $sort: { totalBetted: -1 } },
      { $limit: 100 },
    ]);

    const addresses = stats.map((l) => l._id as string);
    const users = await User.find({ address: { $in: addresses } })
      .select('address pfpUrl displayName username totalDeposited deposits')
      .lean();
    type U = { address: string; pfpUrl?: string; displayName?: string; username?: string; totalDeposited?: number; deposits?: Record<string, unknown> };
    const userList = users as unknown as U[];
    const userMap = new Map<string, { totalDeposited: number; pfpUrl: string | null; displayName: string | null; username: string | null }>(
      userList.map((u) => {
        const stored = u.totalDeposited ?? 0;
        const fromMap =
          u.deposits && typeof u.deposits === 'object'
            ? Object.values(u.deposits).reduce((a: number, b: unknown) => a + Number(b || 0), 0)
            : 0;
        return [
          u.address,
          {
            totalDeposited: stored > 0 ? stored : fromMap,
            pfpUrl: u.pfpUrl ?? null,
            displayName: u.displayName ?? null,
            username: u.username ?? null,
          },
        ];
      })
    );

    const board = stats.map((l, i) => {
      const addr = l._id as string;
      const u = userMap.get(addr);
      const totalBets = (l.totalBets as number) ?? 0;
      const wins = (l.wins as number) ?? 0;
      const losses = (l.losses as number) ?? Math.max(totalBets - wins, 0);
      const rawWinRate = (l.winRate as number) ?? (totalBets > 0 ? (wins / totalBets) * 100 : 0);
      return {
        rank: i + 1,
        address: addr,
        totalWinnings: l.totalWinnings as number,
        wins,
        losses,
        totalBets,
        totalBetted: (l.totalBetted as number) ?? 0,
        biggestWin: l.biggestWin as number,
        winRate: Math.round(rawWinRate * 100) / 100,
        prizeEligible: i < 10,
        totalDeposited: u?.totalDeposited ?? 0,
        pfpUrl: u?.pfpUrl ?? null,
        displayName: u?.displayName ?? null,
        username: u?.username ?? null,
      };
    });

    return NextResponse.json({ leaderboard: board });
  } catch (e) {
    console.error('GET leaderboard:', e);
    if (isMongoConnectionError(e)) {
      clearConnectionCache();
      return NextResponse.json(
        { error: 'Database temporarily unavailable. Check your MongoDB Atlas cluster (e.g. resume if paused, network access).' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}

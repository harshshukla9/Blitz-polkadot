import { NextResponse } from 'next/server';
import { connectDB, isMongoConnectionError, clearConnectionCache } from '@/lib/db';
import { Trade } from '@/models/Trade';
import { User } from '@/models/User';

export async function GET() {
  try {
    await connectDB();

    const leaders = await Trade.aggregate([
      { $match: { won: true } },
      {
        $group: {
          _id: '$userAddress',
          totalWinnings: { $sum: '$payout' },
          wins: { $sum: 1 },
          biggestWin: { $max: '$payout' },
        },
      },
      { $sort: { totalWinnings: -1 } },
      { $limit: 50 },
    ]);

    const allTrades = await Trade.aggregate([
      {
        $group: {
          _id: '$userAddress',
          totalBetted: { $sum: '$amount' },
          totalBets: { $sum: 1 },
        },
      },
    ]);

    const tradeMap = new Map<string, { totalBetted: number; totalBets: number }>();
    for (const t of allTrades) {
      tradeMap.set(t._id, { totalBetted: t.totalBetted, totalBets: t.totalBets });
    }

    const addresses = leaders.map((l) => l._id as string);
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

    const board = leaders.map((l, i) => {
      const addr = l._id as string;
      const t = tradeMap.get(addr);
      const u = userMap.get(addr);
      const totalBets = t?.totalBets ?? 0;
      const winRate = totalBets > 0 ? (l.wins / totalBets) * 100 : 0;
      return {
        rank: i + 1,
        address: addr,
        totalWinnings: l.totalWinnings as number,
        wins: l.wins as number,
        totalBets,
        totalBetted: t?.totalBetted ?? 0,
        biggestWin: l.biggestWin as number,
        winRate: Math.round(winRate * 100) / 100,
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

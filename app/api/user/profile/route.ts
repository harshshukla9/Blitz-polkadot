import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';

/** POST: upsert Farcaster profile for wallet address (called from FE when frame context available) */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const address = (body.address as string)?.toLowerCase();
    const { fid, pfpUrl, displayName, username } = body;
    if (!address) {
      return NextResponse.json({ error: 'address required' }, { status: 400 });
    }
    await connectDB();
    await User.findOneAndUpdate(
      { address },
      {
        $set: {
          ...(typeof fid === 'number' && { fid }),
          ...(typeof pfpUrl === 'string' && { pfpUrl }),
          ...(typeof displayName === 'string' && { displayName }),
          ...(typeof username === 'string' && { username }),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

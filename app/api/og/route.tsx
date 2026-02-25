import { ImageResponse } from '@vercel/og';
import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

const APP_URL = process.env.NEXT_PUBLIC_URL || process.env.NEXT_PUBLIC_VERCEL_URL || '';

function safeParam(s: string | null): string {
  return s ? decodeURIComponent(s) : '';
}

function safeNum(s: string | null): number {
  if (s == null || s === '') return 0;
  const n = parseFloat(decodeURIComponent(s));
  return Number.isFinite(n) ? n : 0;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'app';

    const name = safeParam(searchParams.get('name'));
    const img = safeParam(searchParams.get('img'));
    const dep = safeNum(searchParams.get('dep'));
    const bet = safeNum(searchParams.get('bet'));
    const wins = Math.floor(safeNum(searchParams.get('wins')));
    const losses = Math.floor(safeNum(searchParams.get('losses')));
    const rate = safeNum(searchParams.get('rate'));
    const trades = Math.floor(safeNum(searchParams.get('trades')));
    const amount = safeNum(searchParams.get('amount'));
    const mult = safeNum(searchParams.get('mult'));

    const bg = '#0f0f23';
    const gold = '#FFD700';
    const green = '#00FF88';
    const red = '#FF6B6B';
    const white = '#ffffff';
    const muted = 'rgba(255,255,255,0.7)';

    if (type === 'win') {
      return new ImageResponse(
        (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: bg,
              padding: 40,
              border: '8px solid #000',
            }}
          >
            <div style={{ fontSize: 28, color: gold, fontWeight: 800, marginBottom: 16 }}>
              TRADEBLITZ
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
              {img ? (
                <img
                  src={img}
                  alt=""
                  width={80}
                  height={80}
                  style={{ borderRadius: '50%', border: '4px solid ' + green }}
                />
              ) : (
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    background: muted,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 36,
                  }}
                >
                  🏆
                </div>
              )}
              <div style={{ color: white, fontSize: 32, fontWeight: 700 }}>
                {name || 'Winner'}
              </div>
            </div>
            <div style={{ color: green, fontSize: 48, fontWeight: 800 }}>
              +{amount.toFixed(4)} ETH
            </div>
            <div style={{ color: muted, fontSize: 20, marginTop: 8 }}>
              {mult > 0 ? `${mult.toFixed(1)}x multiplier` : 'Win'}
            </div>
            <div style={{ color: muted, fontSize: 16, marginTop: 24 }}>
              Box trading on Base Sepolia
            </div>
          </div>
        ),
        { width: 600, height: 400 }
      );
    }

    if (type === 'loss') {
      return new ImageResponse(
        (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: bg,
              padding: 40,
              border: '8px solid #000',
            }}
          >
            <div style={{ fontSize: 28, color: gold, fontWeight: 800, marginBottom: 16 }}>
              TRADEBLITZ
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
              {img ? (
                <img
                  src={img}
                  alt=""
                  width={80}
                  height={80}
                  style={{ borderRadius: '50%', border: '4px solid ' + red }}
                />
              ) : (
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    background: muted,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 36,
                  }}
                >
                  📉
                </div>
              )}
              <div style={{ color: white, fontSize: 32, fontWeight: 700 }}>
                {name || 'Player'}
              </div>
            </div>
            <div style={{ color: red, fontSize: 40, fontWeight: 800 }}>
              -{amount.toFixed(4)} ETH
            </div>
            <div style={{ color: muted, fontSize: 16, marginTop: 24 }}>
              Box trading on Base Sepolia · Try again
            </div>
          </div>
        ),
        { width: 600, height: 400 }
      );
    }

    if (type === 'profile') {
      return new ImageResponse(
        (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: bg,
              padding: 40,
              border: '8px solid #000',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              {img ? (
                <img
                  src={img}
                  alt=""
                  width={96}
                  height={96}
                  style={{ borderRadius: '50%', border: '4px solid ' + gold }}
                />
              ) : (
                <div
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: '50%',
                    background: muted,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 44,
                  }}
                >
                  👤
                </div>
              )}
              <div>
                <div style={{ color: gold, fontSize: 24, fontWeight: 800, marginBottom: 4 }}>
                  TRADEBLITZ
                </div>
                <div style={{ color: white, fontSize: 28, fontWeight: 700 }}>
                  {name || 'Player'}
                </div>
                <div style={{ color: muted, fontSize: 16, marginTop: 4 }}>
                  {trades} trades · {wins}W / {losses}L
                </div>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 8,
              }}
            >
              <div style={{ color: white, fontSize: 18 }}>
                Dep: <span style={{ color: gold }}>{dep.toFixed(4)}</span> ETH
              </div>
              <div style={{ color: white, fontSize: 18 }}>
                Bet: <span style={{ color: gold }}>{bet.toFixed(4)}</span> ETH
              </div>
              <div style={{ color: green, fontSize: 22, fontWeight: 800 }}>
                Win rate {rate.toFixed(0)}%
              </div>
            </div>
          </div>
        ),
        { width: 600, height: 400 }
      );
    }

    // type === 'app' or default: invite card
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: bg,
            padding: 40,
            border: '8px solid #000',
          }}
        >
          <div style={{ color: gold, fontSize: 42, fontWeight: 800, marginBottom: 16 }}>
            TRADEBLITZ
          </div>
          <div style={{ color: white, fontSize: 24, marginBottom: 8 }}>
            Box trading on Base Sepolia
          </div>
          <div style={{ color: muted, fontSize: 18 }}>
            Tap boxes. Win ETH. Share your results.
          </div>
          <div style={{ color: gold, fontSize: 20, fontWeight: 700, marginTop: 32 }}>
            Play now →
          </div>
        </div>
      ),
      { width: 600, height: 400 }
    );
  } catch (e) {
    console.error('OG image error:', e);
    return new Response('Failed to generate image', { status: 500 });
  }
}

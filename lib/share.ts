/**
 * Build OG image URLs for share-to-feed (Farcaster composeCast embeds).
 * Call from client with window.location.origin or pass base.
 */

function enc(s: string | null | undefined): string {
  return s != null ? encodeURIComponent(s) : '';
}

function q(params: Record<string, string | number | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${k}=${enc(String(v))}`);
  return parts.length ? '?' + parts.join('&') : '';
}

export function shareOgUrl(base: string, type: 'app' | 'profile' | 'win' | 'loss', data: Record<string, string | number | undefined | null>): string {
  const path = '/api/og';
  const query = q({ type, ...data });
  return `${base.replace(/\/$/, '')}${path}${query}`;
}

export function shareAppUrl(base: string): string {
  return shareOgUrl(base, 'app', {});
}

/** App root URL to include in every cast so feed has a clickable link to the app */
export function appPageUrl(base: string): string {
  return base.replace(/\/$/, '');
}

/** Share payloads: only app URL (Play now) in embeds — no OG image */
export function shareProfilePayload(base: string, opts: {
  name?: string | null;
  img?: string | null;
  totalDeposited: number;
  totalBetted: number;
  wins: number;
  losses: number;
  winRate: number;
  totalTrades: number;
}) {
  return {
    text: `My TradeBlitz stats: ${opts.winRate.toFixed(0)}% win rate, ${opts.totalTrades} trades. Box trading on Base Sepolia.`,
    embeds: [appPageUrl(base)],
  };
}

export function shareWinPayload(base: string, opts: { amount: number; multiplier?: number; name?: string | null; img?: string | null }) {
  return {
    text: `I won ${opts.amount.toFixed(4)} ETH on TradeBlitz! Box trading on Base Sepolia.`,
    embeds: [appPageUrl(base)],
  };
}

export function shareLossPayload(base: string, opts: { amount: number; name?: string | null; img?: string | null }) {
  return {
    text: `Took an L on TradeBlitz — back for more. Box trading on Base Sepolia.`,
    embeds: [appPageUrl(base)],
  };
}

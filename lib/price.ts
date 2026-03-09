export type Market =
  // Crypto
  | 'eth'
  | 'btc'
  | 'sol'
  | 'bnb'
  | 'arb'
  | 'doge'
  | 'xrp'
  | 'avax'
  | 'link'
  | 'dot'
  | 'ada'
  | 'mon'
  // Metals & commodities
  | 'silver'
  | 'gold'
  | 'palladium'
  | 'platinum'
  | 'us-oil-spot'
  | 'uk-oil-spot'
  // Top 10 US equities (Pyth regular session; trade 9:30–16:00 ET)
  | 'aapl'
  | 'msft'
  | 'nvda'
  | 'amzn'
  | 'googl'
  | 'meta'
  | 'tsla'
  | 'jpm'
  | 'unh'
  | 'jnj';

export type CryptoMarket =
  | 'eth'
  | 'btc'
  | 'sol'
  | 'bnb'
  | 'arb'
  | 'doge'
  | 'xrp'
  | 'avax'
  | 'link'
  | 'dot'
  | 'ada'
  | 'mon';
export type EquityMarket = 'aapl' | 'msft' | 'nvda' | 'amzn' | 'googl' | 'meta' | 'tsla' | 'jpm' | 'unh' | 'jnj';

const HERMES = 'https://hermes.pyth.network';
const COINGECKO_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,bitcoin,solana,binancecoin,arbitrum,dogecoin,ripple,avalanche-2,chainlink,polkadot,cardano&vs_currencies=usd';

const PYTH_FEED_IDS: Record<Market, string> = {
  eth: '0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
  btc: '0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
  sol: '0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
  bnb: '0x2f95862b045670cd22bee3114c39763a4a08beeb663b145d283c31d7d1101c4f',
  arb: '0x3fa4252848f9f0a1480be62745a4629d9eb1322aebab8a791e344b3b9c1adcf5',
  doge: '0xdcef50dd0a4cd2dcc17e45df1676dcb336a11a61c69df7a0299b0150c672d25c',
  xrp: '0xec5d399846a9209f3fe5881d70aae9268c94339ff9817e8d18ff19fa05eea1c8',
  avax: '0x93da3352f9f1d105fdfe4971cfa80e9dd777bfc5d0f683ebb6e1294b92137bb7',
  link: '0x8ac0c70fff57e9aefdf5edf44b51d62c2d433653cbb2cf5cc06bb115af04d221',
  dot: '0xca3eed9b267293f6595901c734c7525ce8ef49adafe8284606ceb307afa2ca5b',
  ada: '0x2a01deaec9e51a579277b34b122399984d0bbf57e2458a7e42fecd2829867a0d',
  mon: '0x31491744e2dbf6df7fcf4ac0820d18a609b49076d45066d3568424e62f686cd1',
  silver: '0xf2fb02c32b055c805e7238d628e5e9dadef274376114eb1f012337cabe93871e',
  gold: '0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2',
  palladium: '0x80367e9664197f37d89a07a804dffd2101c479c7c4e8490501bc9d9e1e7f9021',
  platinum: '0x398e4bbc7cbf89d6648c21e08019d878967677753b3096799595c78f805a34e5',
  'us-oil-spot': '0x925ca92ff005ae943c158e3563f59698ce7e75c5a8c8dd43303a0a154887b3e6',
  'uk-oil-spot': '0x27f0d5e09a830083e5491795cac9ca521399c8f7fd56240d09484b14e614d57a',
  // Pyth Equity.US regular session (9:30–16:00 ET) — https://insights.pyth.network/price-feeds?assetClass=Equity
  aapl: '0x49f6b65cb1de6b10eaf75e7c03ca029c306d0357e91b5311b175084a5ad55688',
  msft: '0xd0ca23c1cc005e004ccf1db5bf76aeb6a49218f43dac3d4b275e92de12ded4d1',
  nvda: '0xb1073854ed24cbc755dc527418f52b7d271f6cc967bbf8d8129112b18860a593',
  amzn: '0xb5d0e0fa58a1f8b81498ae670ce93c872d14434b72c364885d4fa1b257cbb07a',
  googl: '0x5a48c03e9b9cb337801073ed9d166817473697efff0d138874e0f6a33d6d5aa6',
  meta: '0x78a3e3b8e676a8f73c439f5d749737034b139bbbe899ba5775216fba596607fe',
  tsla: '0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1',
  jpm: '0x7f4f157e57bfcccd934c566df536f34933e74338fe241a5425ce561acdab164e',
  unh: '0x05380f8817eb1316c0b35ac19c3caa92c9aa9ea6be1555986c46dce97fed6afd',
  jnj: '0x12848738d5db3aef52f51d78d98fc8b8b8450ffb19fb3aeeb67d38f8c147ff63',
};

/** CoinGecko ids for fallback when Pyth fails. MON (MONAD) has no id on CoinGecko, Pyth-only. */
type CoingeckoCrypto = Exclude<CryptoMarket, 'mon'>;

const COINGECKO_KEYS: Record<CoingeckoCrypto, string> = {
  eth: 'ethereum',
  btc: 'bitcoin',
  sol: 'solana',
  bnb: 'binancecoin',
  arb: 'arbitrum',
  doge: 'dogecoin',
  xrp: 'ripple',
  avax: 'avalanche-2',
  link: 'chainlink',
  dot: 'polkadot',
  ada: 'cardano',
};

async function fetchPythPrice(feedId: string): Promise<number> {
  const res = await fetch(HERMES + '/v2/updates/price/latest?ids%5B%5D=' + feedId);
  if (!res.ok) throw new Error('Pyth failed');
  const data = await res.json();
  const parsed = Array.isArray(data.parsed) ? data.parsed[0] : null;
  const priceObj = parsed?.price;
  if (!priceObj || priceObj.price == null) throw new Error('No price');
  const p = Number(priceObj.price);
  const expo = Number(priceObj.expo ?? 0);
  return p * Math.pow(10, expo);
}

async function fetchCoingeckoPrices(): Promise<Record<CoingeckoCrypto, number>> {
  const res = await fetch(COINGECKO_URL);
  if (!res.ok) throw new Error('Price fetch failed');
  const data = await res.json();
  const eth = data?.ethereum?.usd;
  const btc = data?.bitcoin?.usd;
  const sol = data?.solana?.usd;
  const bnb = data?.binancecoin?.usd;
  const arb = data?.arbitrum?.usd;
  const doge = data?.dogecoin?.usd;
  const xrp = data?.ripple?.usd;
  const avax = data?.['avalanche-2']?.usd;
  const link = data?.chainlink?.usd;
  const dot = data?.polkadot?.usd;
  const ada = data?.cardano?.usd;
  if (
    typeof eth !== 'number' ||
    typeof btc !== 'number' ||
    typeof sol !== 'number' ||
    typeof bnb !== 'number' ||
    typeof arb !== 'number' ||
    typeof doge !== 'number' ||
    typeof xrp !== 'number' ||
    typeof avax !== 'number' ||
    typeof link !== 'number' ||
    typeof dot !== 'number' ||
    typeof ada !== 'number'
  ) {
    throw new Error('No price in response');
  }
  return { eth, btc, sol, bnb, arb, doge, xrp, avax, link, dot, ada };
}

function isCoingeckoCrypto(market: Market): market is CoingeckoCrypto {
  return (market as CryptoMarket) !== 'mon' && market in COINGECKO_KEYS;
}

export async function fetchPrice(market: Market): Promise<number> {
  try {
    return await fetchPythPrice(PYTH_FEED_IDS[market]);
  } catch {
    // Only crypto markets have CoinGecko fallback
    if (isCoingeckoCrypto(market)) {
      const prices = await fetchCoingeckoPrices();
      return prices[market];
    }
    throw new Error('Price fetch failed');
  }
}

/** @deprecated Use fetchPrice('eth') */
export async function fetchEthPrice(): Promise<number> {
  return fetchPrice('eth');
}

/** Top 10 US equity markets (Pyth regular session). */
export const EQUITY_MARKETS: EquityMarket[] = ['aapl', 'msft', 'nvda', 'amzn', 'googl', 'meta', 'tsla', 'jpm', 'unh', 'jnj'];

/** US equity regular session: 9:30 AM – 4:00 PM Eastern, Mon–Fri. */
const MARKET_OPEN_MINS = 9 * 60 + 30;   // 570
const MARKET_CLOSE_MINS = 16 * 60 + 0;  // 960

/** Get current time in America/New_York as { day (0=Sun), hour, minute, totalMinutes }. */
function getET(now: Date): { day: number; hour: number; minute: number; totalMinutes: number } {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const parts = formatter.formatToParts(now);
  let day = 0;
  let hour = 0;
  let minute = 0;
  for (const p of parts) {
    if (p.type === 'weekday') day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.value);
    if (p.type === 'hour') hour = parseInt(p.value, 10);
    if (p.type === 'minute') minute = parseInt(p.value, 10);
  }
  return { day, hour, minute, totalMinutes: hour * 60 + minute };
}

/** Returns true if US market (NYSE/NASDAQ) is open right now (9:30–16:00 ET, Mon–Fri). */
export function isUSMarketOpen(now: Date = new Date()): boolean {
  const { day, totalMinutes } = getET(now);
  if (day === 0 || day === 6) return false;
  return totalMinutes >= MARKET_OPEN_MINS && totalMinutes < MARKET_CLOSE_MINS;
}

/** Minutes from now until next 9:30 AM ET (next open weekday). */
function minutesUntilNextOpen(now: Date): number {
  const { day, totalMinutes } = getET(now);
  const openMins = MARKET_OPEN_MINS;
  if (day === 0) return (24 * 60 - totalMinutes) + 24 * 60 + openMins;
  if (day === 6) return (24 * 60 - totalMinutes) + 24 * 60 + openMins;
  if (totalMinutes < openMins) return openMins - totalMinutes;
  if (totalMinutes >= MARKET_CLOSE_MINS) {
    const daysUntilNext = day === 5 ? 3 : 1;
    return (24 * 60 - totalMinutes) + (daysUntilNext - 1) * 24 * 60 + openMins;
  }
  return 0;
}

/** Next market open as a Date (approximate, for display). */
export function getNextMarketOpen(now: Date = new Date()): Date {
  const mins = minutesUntilNextOpen(now);
  const d = new Date(now.getTime() + mins * 60 * 1000);
  return d;
}

/** Human-readable countdown to next market open (e.g. "Opens in 2h 15m"). */
export function getMarketOpenCountdown(now: Date = new Date()): string {
  const mins = minutesUntilNextOpen(now);
  if (mins <= 0) return 'Open';
  const d = Math.floor(mins / (24 * 60));
  const h = Math.floor((mins % (24 * 60)) / 60);
  const m = mins % 60;
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return `Opens in ${parts.join(' ')}`;
}

// ─── Metals & Commodities (CME / ICE style) ─────────────────────────────────
// Pyth: https://docs.pyth.network/price-feeds/core/market-hours
// Metals: Sun 6PM ET – Fri 5PM ET; maintenance Mon–Thu 5–6PM ET.
// US Oil (WTI): same as metals. UK Oil (Brent): Sun 6PM ET – Fri 6PM ET; maintenance Mon–Thu 6–8PM ET.

export const METAL_MARKETS: readonly Market[] = ['silver', 'gold', 'palladium', 'platinum'];
export const COMMODITIES_MARKETS: readonly Market[] = ['us-oil-spot', 'uk-oil-spot'];

const CME_OPEN_SUNDAY_ET_MINS = 18 * 60;   // 6PM ET Sunday
const CME_CLOSE_FRI_ET_MINS = 17 * 60;     // 5PM ET Friday
const CME_MAINT_MINS_START = 17 * 60;      // 5PM ET
const CME_MAINT_MINS_END = 18 * 60;        // 6PM ET (Mon–Thu)
const UK_OIL_CLOSE_FRI_ET_MINS = 18 * 60; // 6PM ET Friday
const UK_OIL_MAINT_START = 18 * 60;        // 6PM ET
const UK_OIL_MAINT_END = 20 * 60;          // 8PM ET (Mon–Thu)

/** Metals + US oil: Sun 6PM ET – Fri 5PM ET; closed Mon–Thu 5–6PM ET (maintenance). */
export function isCMEStyleMarketOpen(now: Date = new Date()): boolean {
  const { day, totalMinutes } = getET(now);
  if (day === 6) return false; // Saturday
  if (day === 0) return totalMinutes >= CME_OPEN_SUNDAY_ET_MINS; // Sunday: open from 6PM
  if (day === 5) return totalMinutes < CME_CLOSE_FRI_ET_MINS;     // Friday: close at 5PM
  // Mon–Thu: open 24h except 5–6PM maintenance
  if (totalMinutes >= CME_MAINT_MINS_START && totalMinutes < CME_MAINT_MINS_END) return false;
  return true;
}

/** UK oil (Brent): Sun 6PM ET – Fri 6PM ET; closed Mon–Thu 6–8PM ET (maintenance). */
export function isUKOilMarketOpen(now: Date = new Date()): boolean {
  const { day, totalMinutes } = getET(now);
  if (day === 6) return false;
  if (day === 0) return totalMinutes >= CME_OPEN_SUNDAY_ET_MINS;
  if (day === 5) return totalMinutes < UK_OIL_CLOSE_FRI_ET_MINS; // Friday close 6PM
  if (totalMinutes >= UK_OIL_MAINT_START && totalMinutes < UK_OIL_MAINT_END) return false;
  return true;
}

function minutesUntilNextCMEStyleOpen(now: Date): number {
  const { day, totalMinutes } = getET(now);
  if (day === 6) return (24 * 60 - totalMinutes) + 24 * 60 + CME_OPEN_SUNDAY_ET_MINS; // Sat → Sun 6PM
  if (day === 5 && totalMinutes >= CME_CLOSE_FRI_ET_MINS)
    return (24 * 60 - totalMinutes) + 24 * 60 + CME_OPEN_SUNDAY_ET_MINS; // Fri after 5PM → Sun 6PM
  if (day === 0 && totalMinutes < CME_OPEN_SUNDAY_ET_MINS) return CME_OPEN_SUNDAY_ET_MINS - totalMinutes;
  if (day >= 1 && day <= 4 && totalMinutes >= CME_MAINT_MINS_START && totalMinutes < CME_MAINT_MINS_END)
    return CME_MAINT_MINS_END - totalMinutes; // same day 6PM
  return 0;
}

function minutesUntilNextUKOilOpen(now: Date): number {
  const { day, totalMinutes } = getET(now);
  if (day === 6) return (24 * 60 - totalMinutes) + 24 * 60 + CME_OPEN_SUNDAY_ET_MINS;
  if (day === 5 && totalMinutes >= UK_OIL_CLOSE_FRI_ET_MINS)
    return (24 * 60 - totalMinutes) + 24 * 60 + CME_OPEN_SUNDAY_ET_MINS;
  if (day === 0 && totalMinutes < CME_OPEN_SUNDAY_ET_MINS) return CME_OPEN_SUNDAY_ET_MINS - totalMinutes;
  if (day >= 1 && day <= 4 && totalMinutes >= UK_OIL_MAINT_START && totalMinutes < UK_OIL_MAINT_END)
    return UK_OIL_MAINT_END - totalMinutes;
  return 0;
}

/** Whether the given market is currently within Pyth trading hours. */
export function isMarketOpen(market: Market, now: Date = new Date()): boolean {
  if (EQUITY_MARKETS.includes(market as EquityMarket)) return isUSMarketOpen(now);
  if (METAL_MARKETS.includes(market)) return isCMEStyleMarketOpen(now);
  if (market === 'us-oil-spot') return isCMEStyleMarketOpen(now);
  if (market === 'uk-oil-spot') return isUKOilMarketOpen(now);
  return true; // crypto: 24/7
}

/** Minutes until next open for the given market (0 if already open). */
function minutesUntilNextOpenForMarket(market: Market, now: Date): number {
  if (EQUITY_MARKETS.includes(market as EquityMarket)) return minutesUntilNextOpen(now);
  if (METAL_MARKETS.includes(market) || market === 'us-oil-spot') return minutesUntilNextCMEStyleOpen(now);
  if (market === 'uk-oil-spot') return minutesUntilNextUKOilOpen(now);
  return 0;
}

/** Human-readable countdown for any market (equity, metal, commodity). */
export function getMarketOpenCountdownForMarket(market: Market, now: Date = new Date()): string {
  const mins = minutesUntilNextOpenForMarket(market, now);
  if (mins <= 0) return 'Open';
  const d = Math.floor(mins / (24 * 60));
  const h = Math.floor((mins % (24 * 60)) / 60);
  const m = mins % 60;
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return `Opens in ${parts.join(' ')}`;
}

/** Short description of market hours for UI (metals/commodities). */
export function getMarketHoursLabel(market: Market): string {
  if (EQUITY_MARKETS.includes(market as EquityMarket)) return 'Mon–Fri 9:30 AM – 4:00 PM ET';
  if (METAL_MARKETS.includes(market) || market === 'us-oil-spot') return 'Sun 6PM – Fri 5PM ET (daily 5–6PM ET maintenance)';
  if (market === 'uk-oil-spot') return 'Sun 6PM – Fri 6PM ET (Mon–Thu 6–8PM ET maintenance)';
  return '24/7';
}

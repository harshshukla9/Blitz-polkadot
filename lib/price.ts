export type Market =
  | 'eth'
  | 'btc'
  | 'sol'
  | 'bnb'
  | 'arb'
  | 'silver'
  | 'gold'
  | 'palladium'
  | 'platinum'
  | 'us-oil-spot'
  | 'uk-oil-spot';

export type CryptoMarket = 'eth' | 'btc' | 'sol' | 'bnb' | 'arb';

const HERMES = 'https://hermes.pyth.network';
const COINGECKO_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,bitcoin,solana,binancecoin,arbitrum&vs_currencies=usd';

const PYTH_FEED_IDS: Record<Market, string> = {
  eth: '0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
  btc: '0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
  sol: '0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
  bnb: '0x2f95862b045670cd22bee3114c39763a4a08beeb663b145d283c31d7d1101c4f',
  arb: '0x3fa4252848f9f0a1480be62745a4629d9eb1322aebab8a791e344b3b9c1adcf5',
  silver: '0xf2fb02c32b055c805e7238d628e5e9dadef274376114eb1f012337cabe93871e',
  gold: '0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2',
  palladium: '0x80367e9664197f37d89a07a804dffd2101c479c7c4e8490501bc9d9e1e7f9021',
  platinum: '0x398e4bbc7cbf89d6648c21e08019d878967677753b3096799595c78f805a34e5',
  'us-oil-spot': '0x925ca92ff005ae943c158e3563f59698ce7e75c5a8c8dd43303a0a154887b3e6',
  'uk-oil-spot': '0x27f0d5e09a830083e5491795cac9ca521399c8f7fd56240d09484b14e614d57a',
};

const COINGECKO_KEYS: Record<CryptoMarket, string> = {
  eth: 'ethereum',
  btc: 'bitcoin',
  sol: 'solana',
  bnb: 'binancecoin',
  arb: 'arbitrum',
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

async function fetchCoingeckoPrices(): Promise<Record<CryptoMarket, number>> {
  const res = await fetch(COINGECKO_URL);
  if (!res.ok) throw new Error('Price fetch failed');
  const data = await res.json();
  const eth = data?.ethereum?.usd;
  const btc = data?.bitcoin?.usd;
  const sol = data?.solana?.usd;
  const bnb = data?.binancecoin?.usd;
  const arb = data?.arbitrum?.usd;
  if (
    typeof eth !== 'number' ||
    typeof btc !== 'number' ||
    typeof sol !== 'number' ||
    typeof bnb !== 'number' ||
    typeof arb !== 'number'
  ) {
    throw new Error('No price in response');
  }
  return { eth, btc, sol, bnb, arb };
}

export async function fetchPrice(market: Market): Promise<number> {
  try {
    return await fetchPythPrice(PYTH_FEED_IDS[market]);
  } catch {
    // Only crypto markets have CoinGecko fallback
    if (market in COINGECKO_KEYS) {
      const prices = await fetchCoingeckoPrices();
      return prices[market as CryptoMarket];
    }
    throw new Error('Price fetch failed');
  }
}

/** @deprecated Use fetchPrice('eth') */
export async function fetchEthPrice(): Promise<number> {
  return fetchPrice('eth');
}

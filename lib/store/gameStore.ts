import { create } from 'zustand';

export type Market =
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
  | 'silver'
  | 'gold'
  | 'palladium'
  | 'platinum'
  | 'us-oil-spot'
  | 'uk-oil-spot'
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

const BLOCK_MS = 15 * 1000; // 15s per block (matches BoxChart grid)
const MAX_HISTORY = 200;

export interface BoxBet {
  betId: string;
  cellId: string;
  amount: number;
  multiplier: number;
  priceTop: number;
  priceBottom: number;
  roundTimestamp: number;
  status: 'active';
  source: 'main' | 'flywheel';
}

export interface PricePoint {
  timestamp: number;
  price: number;
}

interface GameState {
  market: Market;
  currentPrice: number;
  priceHistory: PricePoint[];
  activeBets: BoxBet[];
  // Total in-app balance (deposits + rewards).
  balance: number;
  // Portion of balance that comes from non-withdrawable rewards (daily spins).
  freeSpinBalance: number;
  // Balance that can be withdrawn on-chain (balance - freeSpinBalance, never negative).
  withdrawableBalance: number;
  // Which balance the user wants to bet from.
  betSource: 'main' | 'flywheel';
  isLoadingBalance: boolean;
  error: string | null;
  history: Array<{
    betId: string;
    amount: number;
    multiplier: number;
    won: boolean;
    payout: number;
    createdAt: number;
  }>;
  // actions
  setMarket: (market: Market) => void;
  setPrice: (price: number) => void;
  placeBoxBet: (params: {
    userAddress: string;
    amount: number;
    cellId: string;
    priceTop: number;
    priceBottom: number;
    roundTimestamp: number;
    multiplier: number;
    source: 'main' | 'flywheel';
  }) => Promise<{ betId: string; remainingBalance: number } | null>;
  resolveBets: (currentPrice: number, userAddress: string) => Promise<void>;
  fetchBalance: (address: string) => Promise<void>;
  fetchHistory: (address: string) => Promise<void>;
  setBalance: (v: number) => void;
  addToHistory: (entry: { betId: string; amount: number; multiplier: number; won: boolean; payout: number; createdAt: number }) => void;
  clearError: () => void;
  setBetSource: (source: 'main' | 'flywheel') => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  market: 'eth',
  currentPrice: 0,
  priceHistory: [],
  activeBets: [],
  balance: 0,
  freeSpinBalance: 0,
  withdrawableBalance: 0,
  betSource: 'main',
  isLoadingBalance: false,
  error: null,
  history: [],

  setMarket: (market: Market) => {
    set({
      market,
      currentPrice: 0,
      priceHistory: [],
    });
  },

  setPrice: (price: number) => {
    const now = Date.now();
    set((s) => ({
      currentPrice: price,
      priceHistory: [...s.priceHistory, { timestamp: now, price }].slice(-MAX_HISTORY),
    }));
  },

  placeBoxBet: async (params) => {
    const { userAddress, amount, cellId, priceTop, priceBottom, roundTimestamp, multiplier, source } = params;
    set({ error: null });
    try {
      const res = await fetch('/api/balance/bet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userAddress, amount, source }),
      });
      const data = await res.json();
      if (!res.ok) {
        set({ error: data.error || 'Bet failed' });
        return null;
      }
      const bet: BoxBet = {
        betId: data.betId,
        cellId,
        amount,
        multiplier,
        priceTop,
        priceBottom,
        roundTimestamp,
        status: 'active',
        source,
      };
      set((s) => ({
        activeBets: [...s.activeBets, bet],
        balance: data.remainingBalance ?? s.balance - amount,
      }));
      return { betId: data.betId, remainingBalance: data.remainingBalance };
    } catch (e) {
      set({ error: e instanceof Error ? e.message : 'Bet failed' });
      return null;
    }
  },

  resolveBets: async (currentPrice: number, userAddress: string) => {
    const { activeBets } = get();
    const now = Date.now();
    const toResolve = activeBets.filter(
      (b) => now >= b.roundTimestamp + BLOCK_MS
    );
    if (toResolve.length === 0 || !userAddress) return;
    const address = userAddress.toLowerCase();

    const stillActive = activeBets.filter(
      (b) => now < b.roundTimestamp + BLOCK_MS
    );

    for (const bet of toResolve) {
      const won = currentPrice <= bet.priceTop && currentPrice >= bet.priceBottom;
      const payout = won ? bet.amount * bet.multiplier : 0;

      if (won) {
        try {
          await fetch('/api/balance/win', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userAddress: address,
              winAmount: payout,
              betId: bet.betId,
            }),
          });
        } catch (_) {}
        try {
          await fetch('/api/trades/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              betId: bet.betId,
              userAddress: address,
              amount: bet.amount,
              multiplier: bet.multiplier,
              cellId: bet.cellId,
              priceTop: bet.priceTop,
              priceBottom: bet.priceBottom,
              roundTimestamp: bet.roundTimestamp,
              won: true,
              payout,
              endPrice: currentPrice,
            }),
          });
        } catch (_) {}
      } else {
        try {
          await fetch('/api/trades/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              betId: bet.betId,
              userAddress: address,
              amount: bet.amount,
              multiplier: bet.multiplier,
              cellId: bet.cellId,
              priceTop: bet.priceTop,
              priceBottom: bet.priceBottom,
              roundTimestamp: bet.roundTimestamp,
              won: false,
              payout: 0,
              endPrice: currentPrice,
            }),
          });
        } catch (_) {}
      }

      get().addToHistory({
        betId: bet.betId,
        amount: bet.amount,
        multiplier: bet.multiplier,
        won,
        payout,
        createdAt: Date.now(),
      });
    }

    set({ activeBets: stillActive });
    await get().fetchBalance(address);
  },

  fetchBalance: async (address: string) => {
    if (!address) return;
    set({ isLoadingBalance: true, error: null });
    try {
      const res = await fetch(`/api/balance/${address}`);
      const data = await res.json();
      if (res.ok) {
        const balance = Number(data.balance ?? 0);
        const freeSpinBalance = Number(data.freeSpinBalance ?? 0);
        const withdrawableBalance = Number(
          data.withdrawableBalance ?? Math.max(0, balance - freeSpinBalance)
        );
        set({ balance, freeSpinBalance, withdrawableBalance });
      }
    } catch (_) {
      set({ error: 'Failed to fetch balance' });
    } finally {
      set({ isLoadingBalance: false });
    }
  },

  fetchHistory: async (address: string) => {
    if (!address) return;
    try {
      const res = await fetch(`/api/trades/history?address=${encodeURIComponent(address)}&limit=50`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.trades)) {
        set({
          history: data.trades.map((t: { betId: string; amount: number; multiplier: number; won: boolean; payout: number; createdAt: string }) => ({
            betId: t.betId,
            amount: t.amount,
            multiplier: t.multiplier,
            won: t.won,
            payout: t.payout,
            createdAt: new Date(t.createdAt).getTime(),
          })),
        });
      }
    } catch (_) {}
  },

  setBalance: (v: number) =>
    set((s) => {
      const balance = v;
      const freeSpinBalance = s.freeSpinBalance ?? 0;
      const withdrawableBalance = Math.max(0, balance - freeSpinBalance);
      return { balance, withdrawableBalance };
    }),

  addToHistory: (entry) => {
    set((s) => ({
      history: [entry, ...s.history].slice(0, 50),
    }));
  },

  clearError: () => set({ error: null }),

  setBetSource: (source: 'main' | 'flywheel') => set({ betSource: source }),
}));

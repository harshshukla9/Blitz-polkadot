import { create } from 'zustand';
import type { Market } from '@/lib/price';

export type PredictionDirection = 'long' | 'short';
export type PredictionTimeframe = 5 | 10 | 30 | 60;

export interface ActivePrediction {
  predictionId: string;
  asset: Market;
  timeframe: PredictionTimeframe;
  direction: PredictionDirection;
  entryPrice: number;
  amount: number;
  expiresAt: number; // ms timestamp
  settled: boolean;
  won?: boolean;
  payout?: number;
  exitPrice?: number;
}

interface PricePoint {
  timestamp: number;
  price: number;
}

const MAX_HISTORY = 300;

interface PredictionState {
  prices: Partial<Record<Market, number>>;
  priceHistories: Partial<Record<Market, PricePoint[]>>;
  activePredictions: ActivePrediction[];
  setAssetPrice: (asset: Market, price: number) => void;
  placePrediction: (params: {
    userAddress: string;
    asset: Market;
    timeframe: PredictionTimeframe;
    direction: PredictionDirection;
    amount: number;
    balance: number;
  }) => Promise<{ predictionId: string; entryPrice: number; expiresAt: number; remainingBalance: number }>;
  settlePrediction: (params: {
    predictionId: string;
    userAddress: string;
    exitPrice: number;
  }) => Promise<{ won: boolean; payout: number } | null>;
  removePrediction: (predictionId: string) => void;
  fetchActivePredictions: (address: string) => Promise<void>;
}

export const usePredictionStore = create<PredictionState>((set, get) => ({
  prices: {},
  priceHistories: {},
  activePredictions: [],

  setAssetPrice: (asset: Market, price: number) => {
    const now = Date.now();
    set((s) => {
      const history = s.priceHistories[asset] ?? [];
      const newHistory = [...history, { timestamp: now, price }].slice(-MAX_HISTORY);
      return {
        prices: { ...s.prices, [asset]: price },
        priceHistories: { ...s.priceHistories, [asset]: newHistory },
      };
    });
  },

  placePrediction: async ({ userAddress, asset, timeframe, direction, amount }) => {
    try {
      const res = await fetch('/api/prediction/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userAddress, asset, timeframe, direction, amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = typeof data?.error === 'string' ? data.error : 'Failed to place bet';
        console.error('[placePrediction]', msg);
        throw new Error(msg);
      }

      const pred: ActivePrediction = {
        predictionId: data.predictionId,
        asset,
        timeframe,
        direction,
        entryPrice: data.entryPrice,
        amount,
        expiresAt: new Date(data.expiresAt).getTime(),
        settled: false,
      };

      set((s) => ({ activePredictions: [...s.activePredictions, pred] }));

      return {
        predictionId: data.predictionId,
        entryPrice: data.entryPrice,
        expiresAt: new Date(data.expiresAt).getTime(),
        remainingBalance: data.remainingBalance,
      };
    } catch (e) {
      console.error('[placePrediction]', e);
      if (e instanceof Error) throw e;
      throw new Error('Failed to place bet');
    }
  },

  settlePrediction: async ({ predictionId, userAddress, exitPrice }) => {
    try {
      const res = await fetch('/api/prediction/settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ predictionId, userAddress, exitPrice }),
      });
      const data = await res.json();
      if (!res.ok) {
        console.error('[settlePrediction]', data.error);
        return null;
      }

      set((s) => ({
        activePredictions: s.activePredictions.map((p) =>
          p.predictionId === predictionId
            ? { ...p, settled: true, won: data.won, payout: data.payout, exitPrice: data.exitPrice }
            : p
        ),
      }));

      return { won: data.won, payout: data.payout };
    } catch (e) {
      console.error('[settlePrediction]', e);
      return null;
    }
  },

  removePrediction: (predictionId: string) => {
    set((s) => ({
      activePredictions: s.activePredictions.filter((p) => p.predictionId !== predictionId),
    }));
  },

  fetchActivePredictions: async (address: string) => {
    try {
      const res = await fetch(`/api/prediction/active?address=${encodeURIComponent(address)}`);
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.predictions)) return;

      const preds: ActivePrediction[] = data.predictions.map((p: {
        predictionId: string;
        asset: Market;
        timeframe: PredictionTimeframe;
        direction: PredictionDirection;
        entryPrice: number;
        amount: number;
        expiresAt: string;
      }) => ({
        predictionId: p.predictionId,
        asset: p.asset,
        timeframe: p.timeframe,
        direction: p.direction,
        entryPrice: p.entryPrice,
        amount: p.amount,
        expiresAt: new Date(p.expiresAt).getTime(),
        settled: false,
      }));

      set({ activePredictions: preds });
    } catch (e) {
      console.error('[fetchActivePredictions]', e);
    }
  },
}));


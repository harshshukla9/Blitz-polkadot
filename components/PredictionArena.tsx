'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { PredictionChart } from '@/components/PredictionChart';
import { usePredictionStore } from '@/lib/store/predictionStore';
import { useGameStore } from '@/lib/store/gameStore';
import { fetchPrice, isMarketOpen } from '@/lib/price';
import type { Market } from '@/lib/price';
import type { PredictionTimeframe, PredictionDirection, ActivePrediction } from '@/lib/store/predictionStore';
import { playWinSound, playLoseSound, playSelectSound } from '@/lib/sounds';

// Use existing crypto markets from BlinkMarkets (no extra tickers)
const CRYPTO_ASSETS: Market[] = ['eth', 'btc', 'sol', 'bnb', 'arb'];
const ASSET_LABEL: Partial<Record<Market, string>> = {
  eth: 'ETH',
  btc: 'BTC',
  sol: 'SOL',
  bnb: 'BNB',
  arb: 'ARB',
};

const TIMEFRAMES: { value: PredictionTimeframe; label: string }[] = [
  { value: 5, label: '5 SEC' },
  { value: 10, label: '10 SEC' },
  { value: 30, label: '30 SEC' },
  { value: 60, label: '1 MIN' },
];

const PRICE_DECIMALS: Partial<Record<Market, number>> = {
  arb: 4,
};
const getDecimals = (asset: Market) => PRICE_DECIMALS[asset] ?? 2;

function formatPrice(price: number, asset: Market) {
  const d = getDecimals(asset);
  return (
    '$' +
    price.toLocaleString('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    })
  );
}

function CountdownRing({ total, remaining }: { total: number; remaining: number }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const progress = Math.max(0, remaining / total);
  const dash = circ * progress;
  const color = progress > 0.5 ? '#22d3ee' : progress > 0.25 ? '#f59e0b' : '#f87171';
  return (
    <svg width={48} height={48} className="absolute inset-0 m-auto" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={24} cy={24} r={r} fill="none" stroke="#1f2937" strokeWidth={3} />
      <circle
        cx={24}
        cy={24}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.3s ease' }}
      />
    </svg>
  );
}

interface ResultFlash {
  key: string;
  won: boolean;
  payout: number;
  direction: PredictionDirection;
  asset: Market;
  timeframe: PredictionTimeframe;
}

interface PredictionArenaProps {
  userAddress: string | null;
}

interface LastOutcome {
  won: boolean;
  amount: number;
  payout: number;
  entryPrice: number | null;
  exitPrice: number | null;
  direction: PredictionDirection;
}

export function PredictionArena({ userAddress }: PredictionArenaProps) {
  const [selectedAsset, setSelectedAsset] = useState<Market>('eth');
  const [betAmount, setBetAmount] = useState('');
  const [resultFlashes, setResultFlashes] = useState<ResultFlash[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState<PredictionTimeframe>(5);
  const [historyRows, setHistoryRows] = useState<LastOutcome[]>([]);
  const toastRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);

  const prices = usePredictionStore((s) => s.prices);
  const priceHistories = usePredictionStore((s) => s.priceHistories);
  const activePredictions = usePredictionStore((s) => s.activePredictions);
  const setAssetPrice = usePredictionStore((s) => s.setAssetPrice);
  const placePrediction = usePredictionStore((s) => s.placePrediction);
  const settlePrediction = usePredictionStore((s) => s.settlePrediction);
  const removePrediction = usePredictionStore((s) => s.removePrediction);
  const fetchActivePredictions = usePredictionStore((s) => s.fetchActivePredictions);

  const balance = useGameStore((s) => s.balance);
  const fetchBalance = useGameStore((s) => s.fetchBalance);

  const currentPrice = prices[selectedAsset] ?? 0;
  const priceHistory = priceHistories[selectedAsset] ?? [];

  useEffect(() => {
    const assetsToWatch = new Set<Market>([selectedAsset]);
    activePredictions.forEach((p) => {
      if (!p.settled) assetsToWatch.add(p.asset);
    });

    let cancelled = false;
    const poll = async () => {
      for (const asset of Array.from(assetsToWatch)) {
        try {
          const price = await fetchPrice(asset);
          if (!cancelled) setAssetPrice(asset, price);
        } catch {
          // keep last
        }
      }
    };
    poll();
    const id = setInterval(poll, 1200);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [selectedAsset, activePredictions.length, setAssetPrice]);

  useEffect(() => {
    if (userAddress) fetchActivePredictions(userAddress);
  }, [userAddress, fetchActivePredictions]);

  useEffect(() => {
    if (balance > 0 && !betAmount) {
      setBetAmount(Math.min(0.001, balance).toFixed(6));
    }
  }, [balance, betAmount]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const settleRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const id = setInterval(async () => {
      if (!userAddress) return;
      const now = Date.now();
      for (const pred of activePredictions) {
        if (pred.settled) continue;
        if (now < pred.expiresAt) continue;
        if (settleRef.current.has(pred.predictionId)) continue;
        settleRef.current.add(pred.predictionId);

        const exitPrice = prices[pred.asset] ?? 0;
        if (exitPrice <= 0) continue;

        const result = await settlePrediction({
          predictionId: pred.predictionId,
          userAddress,
          exitPrice,
        });

        if (result) {
          if (result.won) playWinSound();
          else playLoseSound();
          setResultFlashes((prev) => [
            ...prev,
            {
              key: pred.predictionId + '-' + Date.now(),
              won: result.won,
              payout: result.payout,
              direction: pred.direction,
              asset: pred.asset,
              timeframe: pred.timeframe,
            },
          ]);
          showToast(
            result.won
              ? `🎉 WON! +${result.payout.toFixed(6)} ETH on ${ASSET_LABEL[pred.asset]} ${pred.direction.toUpperCase()}`
              : `❌ LOST ${pred.amount.toFixed(6)} ETH on ${ASSET_LABEL[pred.asset]}`
          );
          if (userAddress) fetchBalance(userAddress);
          setTimeout(() => {
            removePrediction(pred.predictionId);
            settleRef.current.delete(pred.predictionId);
          }, 3000);
        }
      }
    }, 300);
    return () => clearInterval(id);
  }, [activePredictions, prices, userAddress, settlePrediction, removePrediction, showToast, fetchBalance]);

  useEffect(() => {
    if (resultFlashes.length === 0) return;
    const id = setTimeout(() => {
      setResultFlashes((prev) => prev.slice(1));
    }, 3500);
    return () => clearTimeout(id);
  }, [resultFlashes]);

  const handleBet = useCallback(
    async (timeframe: PredictionTimeframe, direction: PredictionDirection) => {
      if (!userAddress) {
        showToast('Connect wallet to play');
        return;
      }
      const amount = parseFloat(betAmount) || 0;
      if (amount <= 0) {
        showToast('Enter a bet amount');
        return;
      }
      if (amount > balance) {
        showToast('Insufficient balance');
        return;
      }
      if (!isMarketOpen(selectedAsset)) {
        showToast('Market is closed');
        return;
      }

      const existing = activePredictions.find(
        (p) => p.asset === selectedAsset && p.timeframe === timeframe && !p.settled
      );
      if (existing) {
        showToast(`Already betting on ${ASSET_LABEL[selectedAsset]} ${timeframe}s market`);
        return;
      }

      try {
        setIsPlacing(true);
        const result = await placePrediction({
          userAddress,
          asset: selectedAsset,
          timeframe,
          direction,
          amount,
          balance,
        });

        playSelectSound();
        fetchBalance(userAddress);
        showToast(
          `${direction === 'long' ? '▲ LONG' : '▼ SHORT'} ${amount.toFixed(6)} ETH on ${
            ASSET_LABEL[selectedAsset]
          } ${timeframe}s`
        );
      } catch (e) {
        const msg = e instanceof Error && e.message ? e.message : 'Failed to place bet. Try again.';
        showToast(msg);
      } finally {
        setIsPlacing(false);
      }
    },
    [userAddress, betAmount, balance, selectedAsset, activePredictions, placePrediction, showToast, fetchBalance]
  );

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [chartSize, setChartSize] = useState({ w: 360, h: 200 });
  useEffect(() => {
    if (!chartContainerRef.current) return;
    const update = () => {
      if (!chartContainerRef.current) return;
      const { width, height } = chartContainerRef.current.getBoundingClientRect();
      setChartSize({ w: Math.max(100, width), h: Math.max(80, height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(chartContainerRef.current);
    return () => ro.disconnect();
  }, []);

  const predByTimeframe = useMemo(() => {
    const m = new Map<number, ActivePrediction>();
    activePredictions.forEach((p) => {
      if (p.asset === selectedAsset && !p.settled) m.set(p.timeframe, p);
    });
    return m;
  }, [activePredictions, selectedAsset]);

  const selectedFrame = useMemo(
    () => TIMEFRAMES.find((t) => t.value === selectedTimeframe) ?? TIMEFRAMES[0],
    [selectedTimeframe]
  );
  const selectedPrediction = predByTimeframe.get(selectedTimeframe) ?? null;
  const lastOutcome = historyRows[0] ?? null;

  const num = parseFloat(betAmount) || 0;
  const canHalf = balance > 0 && num > 0.000001;
  const canDouble = balance > 0 && num > 0 && num < balance;

  useEffect(() => {
    if (!userAddress) {
      setHistoryRows([]);
      return;
    }
    const controller = new AbortController();
    const fetchLast = async () => {
      try {
        const params = new URLSearchParams({
          address: userAddress,
          asset: selectedAsset,
          timeframe: String(selectedTimeframe),
          limit: '50',
        });
        const res = await fetch(`/api/prediction/history?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.predictions) || data.predictions.length === 0) {
          setHistoryRows([]);
          return;
        }
        const rows: LastOutcome[] = data.predictions.map((raw: any) => ({
          won: !!raw.won,
          amount: Number(raw.amount) || 0,
          payout: Number(raw.payout) || 0,
          entryPrice: typeof raw.entryPrice === 'number' ? raw.entryPrice : null,
          exitPrice: typeof raw.exitPrice === 'number' ? raw.exitPrice : null,
          direction: raw.direction as PredictionDirection,
        }));
        setHistoryRows(rows);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setHistoryRows([]);
      }
    };
    fetchLast();
    return () => controller.abort();
  }, [userAddress, selectedAsset, selectedTimeframe]);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-white border-l-4 border-black">
      {toast && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-3 w-full max-w-[420px]">
          <div className="neo-btn bg-[#0E091C] text-white text-xs font-bold px-4 py-2 text-center truncate shadow-[2px_2px_0px_#000] border-2 border-black">
            {toast}
          </div>
        </div>
      )}

      {resultFlashes.map((r) => (
        <div key={r.key} className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div
            className="px-8 py-5 rounded-2xl font-extrabold text-center shadow-[4px_4px_0px_#000]"
            style={{
              background: r.won ? '#ecfdf3' : '#fef2f2',
              border: `2px solid ${r.won ? '#16a34a' : '#dc2626'}`,
              animation: 'fadeInScale 0.3s ease',
            }}
          >
            <div className="text-4xl mb-1">{r.won ? '🎉' : '💸'}</div>
            <div className="text-xl font-black" style={{ color: r.won ? '#16a34a' : '#dc2626' }}>
              {r.won ? `+${r.payout.toFixed(6)} ETH` : 'LOST'}
            </div>
            <div className="text-xs mt-1 text-gray-500">
              {ASSET_LABEL[r.asset]} · {r.direction.toUpperCase()} · {r.timeframe}s
            </div>
          </div>
        </div>
      ))}

      {/* Asset Selector */}
      <div className="shrink-0 border-b-4 border-black bg-white px-2.5 pt-2 pb-1.5 flex gap-1.5 overflow-x-auto">
        {CRYPTO_ASSETS.map((asset) => (
          <button
            key={asset}
            type="button"
            onClick={() => setSelectedAsset(asset)}
            className={`shrink-0 px-3 py-1 text-[11px] font-bold uppercase rounded border-2 transition-all
              ${
                selectedAsset === asset
                  ? 'bg-[#0000ff] text-white border-black shadow-[2px_2px_0px_#000]'
                  : 'bg-white text-black border-black/30 hover:border-[#0000ff] hover:text-[#0000ff]'
              }`}
          >
            {ASSET_LABEL[asset]}
          </button>
        ))}
      </div>

      {/* Price Header */}
      <div className="shrink-0 px-3 py-2 flex items-center justify-between border-b-2 border-black/20 bg-white">
        <div className="flex items-center gap-2">
          <span className="text-black font-extrabold text-sm uppercase tracking-tight">
            {ASSET_LABEL[selectedAsset]}/USD
          </span>
          {!isMarketOpen(selectedAsset) && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-700 border border-amber-300">
              CLOSED
            </span>
          )}
        </div>
        <div className="text-right">
          <div className="text-[#0000ff] text-lg sm:text-xl font-extrabold tabular-nums">
            {currentPrice > 0 ? formatPrice(currentPrice, selectedAsset) : '—'}
          </div>
        </div>
      </div>

      {/* Chart + Right Panel */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <div className="flex-1 min-h-0 md:basis-2/3 md:max-w-[66.6667%] bg-white border-b-4 border-black md:border-b-0 md:border-r-4">
          <div ref={chartContainerRef} className="w-full h-full">
            <PredictionChart
              asset={selectedAsset}
              currentPrice={currentPrice}
              priceHistory={priceHistory}
              activePredictions={activePredictions}
              width={chartSize.w}
              height={chartSize.h}
            />
          </div>
        </div>

        <aside className="md:basis-1/3 md:max-w-[33.3333%] md:min-w-[280px] flex flex-col border-t-4 border-black md:border-t-0 md:border-l-4 bg-white">
          {/* Timeframe filters */}
          <div className="shrink-0 border-b-2 border-black/20 bg-white px-3 py-2 flex gap-1">
            {TIMEFRAMES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setSelectedTimeframe(value)}
                className={`flex-1 py-1 text-[10px] font-bold uppercase rounded border-2 transition-all
                  ${
                    selectedTimeframe === value
                      ? 'bg-[#0000ff] text-white border-black shadow-[2px_2px_0px_#000]'
                      : 'bg-white text-black border-black/30 hover:border-[#0000ff] hover:text-[#0000ff]'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Bet Amount Row */}
          <div className="shrink-0 px-3 py-2 flex items-center gap-2 border-b-4 border-black bg-white">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Bet</span>
            <input
              type="number"
              min="0"
              step="0.00001"
              value={betAmount}
              placeholder={balance > 0 ? balance.toFixed(6) : '0.001'}
              onChange={(e) => setBetAmount(e.target.value)}
              className="flex-1 neo-input text-sm font-mono font-bold"
            />
            <span className="text-[11px] font-bold text-gray-500">ETH</span>
            <button
              type="button"
              disabled={!canHalf}
              onClick={() => canHalf && setBetAmount(Math.max(0.000001, num / 2).toFixed(6))}
              className="neo-btn px-2 py-1 text-xs font-extrabold border-2 border-black bg-white text-[#0000ff] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ½
            </button>
            <button
              type="button"
              disabled={!canDouble}
              onClick={() => canDouble && setBetAmount(Math.min(num * 2, balance).toFixed(6))}
              className="neo-btn px-2 py-1 text-xs font-extrabold border-2 border-black bg-white text-[#0000ff] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              2×
            </button>
            <span className="text-[10px] ml-1 text-gray-500">Bal: {balance.toFixed(4)} ETH</span>
          </div>

          {/* Selected timeframe card */}
          <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 bg-[#f3f4ff] space-y-2">
            <MarketCard
              timeframe={selectedFrame.value}
              label={selectedFrame.label}
              asset={selectedAsset}
              currentPrice={currentPrice}
              activePrediction={selectedPrediction}
              disabled={!userAddress || balance <= 0 || !isMarketOpen(selectedAsset)}
              onBet={(direction) => handleBet(selectedFrame.value, direction)}
              lastOutcome={lastOutcome}
              isPlacing={isPlacing}
            />

            {historyRows.length > 0 && (
              <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000]">
                <div className="px-2.5 py-2 border-b-2 border-black bg-[#0000ff]">
                  <h3 className="text-[11px] font-extrabold text-white uppercase tracking-wider">
                    Last Outcomes
                  </h3>
                </div>
                <div className="max-h-56 overflow-y-auto px-2 py-1 space-y-1.5">
                  {historyRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-2 py-1 text-[11px] font-bold border-b border-black/10 last:border-b-0"
                    >
                      <span
                        className={`${
                          row.won ? 'text-[#16a34a]' : 'text-[#dc2626]'
                        } font-extrabold text-[10px] uppercase`}
                      >
                        {row.won ? 'WIN' : 'LOSS'}
                      </span>
                      <span className="text-gray-700">{row.amount.toFixed(6)} ETH</span>
                      <span
                        className={`${
                          row.won ? 'text-[#16a34a]' : 'text-[#dc2626]'
                        } font-extrabold tabular-nums`}
                      >
                        {row.won ? `+${row.payout.toFixed(6)}` : `-${row.amount.toFixed(6)}`} ETH
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

interface MarketCardProps {
  timeframe: PredictionTimeframe;
  label: string;
  asset: Market;
  currentPrice: number;
  activePrediction: ActivePrediction | null;
  disabled: boolean;
  onBet: (direction: PredictionDirection) => void;
  lastOutcome: LastOutcome | null;
  isPlacing: boolean;
}

function MarketCard({
  timeframe,
  label,
  asset,
  currentPrice,
  activePrediction,
  disabled,
  onBet,
  lastOutcome,
  isPlacing,
}: MarketCardProps) {
  const now = Date.now();
  const remaining =
    activePrediction && !activePrediction.settled
      ? Math.max(0, (activePrediction.expiresAt - now) / 1000)
      : 0;

  const hasBet = !!activePrediction;
  const entryPrice =
    hasBet && activePrediction!.entryPrice > 0
      ? activePrediction!.entryPrice
      : currentPrice;

  return (
    <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">
            QUICK PREDICTION
          </div>
          <div className="text-[13px] font-extrabold text-black">
            {ASSET_LABEL[asset]} · {label}
          </div>
        </div>
        <div className="relative w-12 h-12">
          <CountdownRing total={timeframe} remaining={remaining} />
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-gray-800">
            {remaining > 0 ? `${Math.ceil(remaining)}s` : `${timeframe}s`}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-600 mb-1">
        <span>
          {hasBet ? 'Entry @ ' : 'Spot @ '}
          {entryPrice > 0 ? formatPrice(entryPrice, asset) : '—'}
        </span>
        {lastOutcome && (
          <span
            className={`font-extrabold ${
              lastOutcome.won ? 'text-[#16a34a]' : 'text-[#dc2626]'
            }`}
          >
            Last: {lastOutcome.won ? 'WIN' : 'LOSS'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || isPlacing}
          onClick={() => onBet('long')}
          className={`flex-1 py-2 text-[11px] font-extrabold uppercase rounded border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer ${
            disabled || isPlacing
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-emerald-400 text-black'
          }`}
        >
          {isPlacing ? 'PLACING…' : '▲ Long'}
        </button>
        <button
          type="button"
          disabled={disabled || isPlacing}
          onClick={() => onBet('short')}
          className={`flex-1 py-2 text-[11px] font-extrabold uppercase rounded border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer ${
            disabled || isPlacing
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-rose-400 text-black'
          }`}
        >
          {isPlacing ? 'PLACING…' : '▼ Short'}
        </button>
      </div>
    </div>
  );
}


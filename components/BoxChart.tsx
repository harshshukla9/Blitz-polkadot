'use client';

import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';
import * as d3Shape from 'd3-shape';
import { useGameStore } from '@/lib/store/gameStore';
import type { Market } from '@/lib/store/gameStore';
import { playWinSound, playLoseSound, playSelectSound } from '@/lib/sounds';
import { isMarketOpen, getMarketHoursLabel } from '@/lib/price';

const BLOCK_MS = 15 * 1000;

interface Cell {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  priceTop: number;
  priceBottom: number;
  roundTimestamp: number;
  multiplier: number;
  status: 'future' | 'active' | 'won' | 'lost';
}

interface CellBetLocal {
  cellId: string;
  betId: string;
  amount: number;
  multiplier: number;
  source: 'main' | 'flywheel';
}

interface BetResult {
  id: string;
  won: boolean;
  amount: number;
  payout: number;
  multiplier: number;
  timestamp: number;
  x: number;
  y: number;
}

export interface ShareResult {
  won: boolean;
  amount: number;
  payout: number;
  multiplier: number;
}

interface BoxChartProps {
  width: number;
  height: number;
  betAmount: string;
  userAddress: string | null;
  onToast: (msg: string) => void;
  onResult?: (result: ShareResult) => void;
}

const DEFAULT_PRICE: Record<Market, number> = {
  eth: 2700,
  btc: 97000,
  sol: 200,
  bnb: 600,
  arb: 1.5,
  doge: 0.2,
  xrp: 0.6,
  avax: 40,
  link: 20,
  dot: 10,
  ada: 0.6,
  mon: 2,
  silver: 25,
  gold: 2600,
  palladium: 1000,
  platinum: 950,
  'us-oil-spot': 75,
  'uk-oil-spot': 78,
  aapl: 230,
  msft: 420,
  nvda: 140,
  amzn: 200,
  googl: 180,
  meta: 580,
  tsla: 250,
  jpm: 200,
  unh: 550,
  jnj: 155,
};
const MARKET_LABEL: Record<Market, string> = {
  eth: 'ETH',
  btc: 'BTC',
  sol: 'SOL',
  bnb: 'BNB',
  arb: 'ARB',
  doge: 'DOGE',
  xrp: 'XRP',
  avax: 'AVAX',
  link: 'LINK',
  dot: 'DOT',
  ada: 'ADA',
  mon: 'MON',
  silver: 'SILVER',
  gold: 'GOLD',
  palladium: 'PALL',
  platinum: 'PLAT',
  'us-oil-spot': 'US OIL',
  'uk-oil-spot': 'UK OIL',
  aapl: 'AAPL',
  msft: 'MSFT',
  nvda: 'NVDA',
  amzn: 'AMZN',
  googl: 'GOOGL',
  meta: 'META',
  tsla: 'TSLA',
  jpm: 'JPM',
  unh: 'UNH',
  jnj: 'JNJ',
};
/** Decimal places for price display (low-priced tokens get more decimals) */
const PRICE_DECIMALS: Record<Market, number> = {
  eth: 2,
  btc: 2,
  sol: 2,
  bnb: 2,
  arb: 5,
  doge: 5,
  xrp: 4,
  avax: 2,
  link: 2,
  dot: 2,
  ada: 4,
  mon: 4,
  silver: 2,
  gold: 2,
  palladium: 2,
  platinum: 2,
  'us-oil-spot': 2,
  'uk-oil-spot': 2,
  aapl: 2,
  msft: 2,
  nvda: 2,
  amzn: 2,
  googl: 2,
  meta: 2,
  tsla: 2,
  jpm: 2,
  unh: 2,
  jnj: 2,
};

export function BoxChart({ width, height, betAmount, userAddress, onToast, onResult }: BoxChartProps) {
  const [now, setNow] = useState(Date.now());
  const market = useGameStore((s) => s.market);
  const currentPrice = useGameStore((s) => s.currentPrice);
  const priceHistory = useGameStore((s) => s.priceHistory);
  const activeBets = useGameStore((s) => s.activeBets);
  const balance = useGameStore((s) => s.balance);
  const freeSpinBalance = useGameStore((s) => s.freeSpinBalance);
  const withdrawableBalance = useGameStore((s) => s.withdrawableBalance);
  const betSource = useGameStore((s) => s.betSource);
  const placeBoxBet = useGameStore((s) => s.placeBoxBet);
  const fetchBalance = useGameStore((s) => s.fetchBalance);

  const [betResults, setBetResults] = useState<BetResult[]>([]);

  type AnchorState = { market: Market; block: number; ready: boolean; price: number };
  const [anchor, setAnchor] = useState<AnchorState>(() => ({
    market,
    block: -1,
    ready: false,
    price: DEFAULT_PRICE[market],
  }));

  const currentBlock = Math.floor(now / BLOCK_MS);

  const cellBets = useMemo(() => {
    const m = new Map<string, CellBetLocal>();
    activeBets
      .filter((b) => b.status === 'active' && b.cellId)
      .forEach((b) => {
        m.set(b.cellId, {
          cellId: b.cellId,
          betId: b.betId,
          amount: b.amount,
          multiplier: b.multiplier,
          source: b.source,
        });
      });
    return m;
  }, [activeBets]);

  if (anchor.market !== market) {
    setAnchor({
      market,
      block: -1,
      ready: false,
      price: DEFAULT_PRICE[market],
    });
  } else if (!anchor.ready && currentPrice > 0) {
    setAnchor({
      market,
      block: currentBlock,
      ready: true,
      price: currentPrice,
    });
  } else if (anchor.ready && currentBlock > anchor.block && currentPrice > 0) {
    setAnchor((prev) => ({
      ...prev,
      block: currentBlock,
      price: currentPrice,
    }));
  }

  const priceReady = anchor.market === market && anchor.ready;
  const scaleAnchorPrice = anchor.market === market ? anchor.price : DEFAULT_PRICE[market];

  useEffect(() => {
    let raf: number;
    let last = 0;
    const tick = (t: number) => {
      if (t - last > 60) {
        setNow(Date.now());
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setBetResults((p) => {
        const next = p.filter((r) => Date.now() - r.timestamp < 2500);
        return next.length === p.length ? p : next;
      });
    }, 200);
    return () => clearInterval(t);
  }, []);

  const TOP_BAR_HEIGHT = 28;
  const chartHeight = Math.max(0, height - TOP_BAR_HEIGHT);

  const isMobile = width < 500;
  const gridInterval = BLOCK_MS;
  const pixelsPerSecond = isMobile ? 5 : 10;
  const axisWidth = isMobile ? 48 : 56;
  const chartWidth = width - axisWidth;
  const tipX = axisWidth + chartWidth * 0.35;
  const numRows = isMobile ? 5 : 7;
  const baselinePrice = scaleAnchorPrice;
  const priceDecimals = PRICE_DECIMALS[market];
  const priceFmtOpts = { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals };

  const scales = useMemo(() => {
    if (width === 0 || chartHeight === 0) return null;
    const range = isMobile ? 0.004 : 0.003;
    const minY = scaleAnchorPrice * (1 - range);
    const maxY = scaleAnchorPrice * (1 + range);
    const yScale = (price: number) => chartHeight - ((price - minY) / (maxY - minY)) * chartHeight;
    const xScale = (ts: number) => tipX + ((ts - now) / 1000) * pixelsPerSecond;
    return { yScale, xScale, tipX, minY, maxY, axisWidth, chartWidth };
  }, [width, chartHeight, scaleAnchorPrice, now, isMobile, tipX, pixelsPerSecond, axisWidth, chartWidth]);

  const cells = useMemo((): Cell[] => {
    if (!scales) return [];
    const colW = (gridInterval / 1000) * pixelsPerSecond;
    const priceRange = scales.maxY - scales.minY;
    const priceStep = priceRange / numRows;
    const gapRatio = 0.02;
    const bandHeight = priceStep * (1 - gapRatio);
    const startP = Math.ceil(scales.maxY / priceStep) * priceStep;
    const endP = scales.minY - priceStep;
    const startT = Math.floor(now / gridInterval) * gridInterval - gridInterval;
    const endT = now + ((width - tipX) / pixelsPerSecond) * 1000 + gridInterval * 2;
    const out: Cell[] = [];

    for (let ct = startT; ct <= endT; ct += gridInterval) {
      const cx = scales.xScale(ct);
      if (cx + colW < -10 || cx > width + 50) continue;
      const isCrossing = cx <= tipX && cx + colW > tipX;
      const isPast = cx + colW <= tipX;

      for (let pt = startP; pt >= endP; pt -= priceStep) {
        const pb = pt - bandHeight;
        const pc = (pt + pb) / 2;
        const idx = Math.round(pt / priceStep);
        const y = scales.yScale(pt);
        const yb = scales.yScale(pb);
        const h = yb - y;
        if (y > chartHeight + 30 || yb < -30) continue;

        let status: Cell['status'] = 'future';
        if (isCrossing) {
          status = currentPrice > 0 && currentPrice <= pt && currentPrice >= pb ? 'won' : 'active';
        } else if (isPast) {
          status = 'lost';
        }

        const inRow = currentPrice > 0 && currentPrice <= pt && currentPrice >= pb;
        const dist = Math.abs(pc - scaleAnchorPrice);
        const nd = Math.min(dist / (priceRange * 0.8), 1);
        const mult = inRow ? 1.02 : 1.05 + Math.pow(nd, 1.2) * 3.95;
        const timeBonus = Math.max(0, (cx - tipX) / 800) * 0.25;

        out.push({
          id: `c-${ct}-${idx}`,
          x: cx, y, width: colW - 2, height: Math.max(h - 2, 4),
          priceTop: pt, priceBottom: pb, roundTimestamp: ct,
          multiplier: Math.min(mult + timeBonus, 10),
          status,
        });
      }
    }
    return out;
  }, [scales, chartHeight, now, currentPrice, scaleAnchorPrice, width, tipX, numRows, gridInterval, pixelsPerSecond]);

  useEffect(() => {
    if (!scales || cellBets.size === 0) return;

    cells.forEach((cell) => {
      const bet = cellBets.get(cell.id);
      if (!bet) return;

      const shouldResolve = cell.status === 'won' || cell.status === 'lost';
      if (!shouldResolve) return;

      const won = cell.status === 'won';
      const payout = won ? bet.amount * bet.multiplier : 0;

      setBetResults((prev) => [
        ...prev,
        {
          id: `r-${bet.betId}`,
          won,
          amount: bet.amount,
          payout,
          multiplier: bet.multiplier,
          timestamp: Date.now(),
          x: cell.x,
          y: cell.y,
        },
      ]);

      if (userAddress) {
        if (won) {
          fetch('/api/balance/win', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userAddress,
            winAmount: payout,
            betId: bet.betId,
            betAmount: bet.amount,
            source: bet.source,
          }),
          })
            .then(() => fetchBalance(userAddress))
            .catch(() => {});
        } else {
          fetchBalance(userAddress);
        }
        fetch('/api/trades/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            betId: bet.betId,
            userAddress,
            amount: bet.amount,
            multiplier: bet.multiplier,
            cellId: cell.id,
            priceTop: cell.priceTop,
            priceBottom: cell.priceBottom,
            roundTimestamp: cell.roundTimestamp,
            won,
            payout,
            endPrice: currentPrice,
          }),
        }).catch(() => {});
      }

      useGameStore.setState((s) => ({
        activeBets: s.activeBets.filter((b) => b.betId !== bet.betId),
      }));

      useGameStore.getState().addToHistory({
        betId: bet.betId,
        amount: bet.amount,
        multiplier: bet.multiplier,
        won,
        payout,
        createdAt: Date.now(),
      });

      if (won) playWinSound();
      else playLoseSound();
      onToast(won ? `WON +${payout.toFixed(6)} PAS!` : `LOST ${bet.amount} PAS`);
      onResult?.({ won, amount: bet.amount, payout, multiplier: bet.multiplier });
    });
  }, [cells, cellBets, currentPrice, scales, userAddress, onToast, onResult, fetchBalance]);

  const chartPath = useMemo(() => {
    if (!scales || priceHistory.length < 2) return '';
    const pts = priceHistory.filter((p) => {
      const x = scales.xScale(p.timestamp);
      return x > -50 && x <= tipX + 10;
    });
    if (pts.length < 2) return '';
    const all = [...pts, { timestamp: now, price: currentPrice > 0 ? currentPrice : scaleAnchorPrice }];
    const gen = d3Shape.line<{ timestamp: number; price: number }>()
      .x((d) => scales.xScale(d.timestamp))
      .y((d) => scales.yScale(d.price))
      .curve(d3Shape.curveMonotoneX);
    return gen(all) || '';
  }, [scales, priceHistory, currentPrice, scaleAnchorPrice, now, tipX]);

  const handleCellClick = useCallback(async (cell: Cell) => {
    if (cell.status !== 'future' || !userAddress) return;
    if (!isMarketOpen(market)) {
      onToast(`Market closed. ${getMarketHoursLabel(market)}`);
      return;
    }
    const available =
      betSource === 'flywheel' ? freeSpinBalance : withdrawableBalance;
    const amount = parseFloat(betAmount) || available;
    if (!(amount > 0)) { onToast('Deposit PAS first!'); return; }
    if (available < amount) {
      onToast(
        betSource === 'flywheel'
          ? 'Insufficient flywheel balance'
          : 'Insufficient main balance'
      );
      return;
    }

    const result = await placeBoxBet({
      userAddress, amount,
      cellId: cell.id,
      priceTop: cell.priceTop,
      priceBottom: cell.priceBottom,
      roundTimestamp: cell.roundTimestamp,
      multiplier: cell.multiplier,
      source: betSource,
    });

    if (result) {
      playSelectSound();
      onToast(`Bet ${amount} PAS × ${cell.multiplier.toFixed(2)}x`);
    }
  }, [market, betAmount, balance, userAddress, placeBoxBet, onToast]);

  if (!scales) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#E6007A] font-bold text-sm bg-white">
        LOADING...
      </div>
    );
  }

  const dp = currentPrice > 0 ? currentPrice : scaleAnchorPrice;

  const yAxisTicks = useMemo(() => {
    if (!scales) return [];
    const { minY, maxY, yScale } = scales;
    const ticks: { price: number; y: number; isBase: boolean }[] = [];
    const step = (maxY - minY) / 4;
    for (let i = 0; i <= 4; i++) {
      const price = minY + i * step;
      const y = yScale(price);
      const isBase = Math.abs(price - baselinePrice) < (maxY - minY) * 0.12;
      ticks.push({ price, y, isBase });
    }
    return ticks;
  }, [scales, baselinePrice]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-white flex flex-col">
      {/* Top: market price bar */}
      <div className="shrink-0 flex items-center justify-center gap-2 py-1.5 px-2 border-b-2 border-black/30 bg-white z-30">
        <span className="text-[9px] font-bold text-gray-700 uppercase tracking-wider">{MARKET_LABEL[market]}</span>
        <span className="text-sm font-extrabold text-[#E6007A] tabular-nums">
          ${dp.toLocaleString(undefined, priceFmtOpts)}
        </span>
      </div>

      {/* Chart + Y-axis (flex-1) */}
      <div className="flex-1 min-h-0 relative">
      {/* Price loading overlay — block betting until price is fully loaded into chart */}
      {!priceReady && (
        <div className="absolute inset-0 z-[25] flex flex-col items-center justify-center bg-white/95 pointer-events-auto">
          <div className="flex flex-col items-center gap-4 px-6 py-5 rounded-xl border-2 border-[#E6007A]/30 bg-white shadow-lg">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-4 border-[#E6007A]/30 border-t-[#E6007A] animate-spin" />
              <div className="absolute inset-0 w-12 h-12 rounded-full border-4 border-transparent border-b-[#E6007A]/50 animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
            </div>
            <div className="text-center">
              <p className="text-[#E6007A] font-extrabold text-sm uppercase tracking-wider animate-pulse">
                Loading for you
              </p>
              <p className="text-gray-600 text-[10px] mt-1.5">
                Fetching live price… you can bet once ready
              </p>
              <span className="inline-block mt-2 text-[#E6007A]/80 text-[10px] font-bold animate-pulse" style={{ animationDuration: '1.2s' }}>
                • • •
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Left: Y-axis price labels + baseline */}
      <div
        className="absolute left-0 top-0 bottom-0 z-20 pointer-events-none border-r-2 border-black/40 bg-white"
        style={{ width: scales?.axisWidth ?? 56 }}
      >
        <div className="px-1.5 py-1 border-b border-black/30">
          <span className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Price</span>
        </div>
        <div className="absolute left-0 right-0 top-0 bottom-0 pt-1.5 pb-10">
          {yAxisTicks.map((t) => (
            <div
              key={t.price}
              className="absolute left-1 right-1 flex items-center justify-end gap-1"
              style={{ top: t.y - 10 }}
            >
              {t.isBase && (
                <span className="text-[8px] font-bold text-white bg-[#E6007A] px-1 rounded mr-0.5">MID</span>
              )}
              <span className={`text-[10px] font-bold tabular-nums ${t.isBase ? 'text-[#E6007A]' : 'text-gray-800'}`}>
                ${t.price.toLocaleString(undefined, priceFmtOpts)}
              </span>
            </div>
          ))}
        </div>
        <div className="absolute bottom-0 left-0 right-0 px-1.5 py-1 border-t border-black/30 bg-white">
          <span className="text-[10px] font-extrabold text-[#E6007A]">
            ${dp.toLocaleString(undefined, priceFmtOpts)}
          </span>
        </div>
      </div>

      {/* Chart area (clipped so it doesn’t overlap Y-axis) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 10 }}>
        <defs>
          <clipPath id="boxChartClip">
            <rect x={scales?.axisWidth ?? 56} y={0} width={width - (scales?.axisWidth ?? 56)} height={chartHeight} />
          </clipPath>
        </defs>
        <g clipPath="url(#boxChartClip)">
          {/* Baseline (horizontal line at reference price) */}
          <line
            x1={scales?.axisWidth ?? 56}
            y1={scales?.yScale(baselinePrice) ?? 0}
            x2={width}
            y2={scales?.yScale(baselinePrice) ?? 0}
            stroke="#E6007A"
            strokeWidth="1"
            strokeDasharray="4 4"
            strokeOpacity="0.7"
          />
          {chartPath && (
            <path d={chartPath} fill="none" stroke="#E6007A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {currentPrice > 0 && (
            <>
              <circle cx={tipX} cy={scales.yScale(currentPrice)} r={5} fill="#E6007A" stroke="#000" strokeWidth="2" />
              <line
                x1={scales?.axisWidth ?? 56}
                y1={scales.yScale(currentPrice)}
                x2={tipX}
                y2={scales.yScale(currentPrice)}
                stroke="#E6007A"
                strokeWidth="1.5"
                strokeOpacity="0.8"
              />
            </>
          )}
        </g>
      </svg>

      {/* Chart + cells container (clipped to right of Y-axis) */}
      <div
        className="absolute top-0 bottom-0 right-0 overflow-hidden"
        style={{ left: scales?.axisWidth ?? 56, zIndex: 5 }}
      >
        {/* Win/Loss popups */}
        {betResults.map((r) => (
          <div key={r.id} className="absolute z-30 pointer-events-none animate-bounce"
            style={{ left: r.x - (scales?.axisWidth ?? 56) - 30, top: r.y - 20 }}>
            <div className={`px-2 py-1 border-3 border-black font-bold text-xs shadow-[2px_2px_0px_#000] ${r.won ? 'bg-[#E6007A] text-white' : 'bg-white text-[#E6007A]'}`}>
              {r.won ? `+${r.payout.toFixed(6)}` : 'LOST'}
            </div>
          </div>
        ))}

        {/* Grid cells */}
        {cells.filter((cell) => cell.x >= (scales?.axisWidth ?? 56)).map((cell) => {
        const bet = cellBets.get(cell.id);
        const hasBet = !!bet;
        const marketClosed = !isMarketOpen(market);
        const canTap = cell.status === 'future' && !!userAddress && priceReady && !marketClosed;
        const displayMultiplier = hasBet && bet ? bet.multiplier : cell.multiplier;
        const betAmt = parseFloat(betAmount) || 0;
        const potentialWin = betAmt > 0 ? (hasBet && bet ? bet.amount * bet.multiplier : betAmt * cell.multiplier) : 0;
        let bg: string; let bd: string; let txtColor: string;

        if (cell.status === 'won' && hasBet) {
          bg = '#E6007A'; bd = '3px solid #000'; txtColor = '#fff';
        } else if (cell.status === 'won') {
          bg = 'rgba(230,0,122,0.18)'; bd = '2px solid #E6007A'; txtColor = '#E6007A';
        } else if (cell.status === 'lost') {
          bg = 'rgba(0,0,0,0.04)'; bd = '1px solid rgba(0,0,0,0.2)'; txtColor = 'rgba(0,0,0,0.45)';
        } else if (hasBet) {
          bg = '#E6007A'; bd = '3px solid #000'; txtColor = '#fff';
        } else if (canTap) {
          bg = 'rgba(230,0,122,0.08)'; bd = '1px solid rgba(230,0,122,0.35)'; txtColor = 'rgba(230,0,122,0.8)';
        } else {
          bg = 'rgba(230,0,122,0.03)'; bd = '1px solid rgba(230,0,122,0.14)'; txtColor = 'rgba(230,0,122,0.5)';
        }

        const axisW = scales?.axisWidth ?? 56;
        const priceFmt = (p: number) => p.toLocaleString(undefined, priceFmtOpts);
        return (
          <div
            key={cell.id}
            className="absolute"
            style={{
              left: cell.x - axisW,
              top: cell.y,
              width: cell.width,
              height: cell.height,
              zIndex: hasBet ? 8 : 5,
            }}
          >
            <span
              className="absolute left-0 right-0 top-0 text-[9px] font-bold tabular-nums leading-none truncate text-center text-gray-700 pointer-events-none bg-black/20 px-0.5"
              style={{ lineHeight: 1.2 }}
              title={`$${cell.priceTop.toFixed(priceDecimals)}`}
            >
              ${priceFmt(cell.priceTop)}
            </span>
            <button
              type="button"
              disabled={!canTap}
              onClick={() => handleCellClick(cell)}
              title={marketClosed ? `Market closed. ${getMarketHoursLabel(market)}` : undefined}
              className="absolute inset-0 flex flex-col items-center justify-center font-bold transition-all w-full h-full gap-0"
              style={{
                backgroundColor: bg,
                border: bd,
                fontSize: isMobile ? 10 : 12,
                color: txtColor,
                cursor: canTap ? 'pointer' : marketClosed ? 'not-allowed' : 'default',
              }}
            >
              {hasBet ? (
                <span className="font-extrabold">{displayMultiplier.toFixed(1)}x</span>
              ) : (
                <span>{displayMultiplier.toFixed(1)}x</span>
              )}
              {potentialWin > 0 && (
                <span className="text-[8px] font-extrabold text-[#E6007A] leading-tight mt-0.5">
                  Win: {potentialWin.toFixed(6)} PAS
                </span>
              )}
            </button>
            <span
              className="absolute left-0 right-0 bottom-0 text-[9px] font-bold tabular-nums leading-none truncate text-center text-gray-700 pointer-events-none bg-black/20 px-0.5"
              style={{ lineHeight: 1.2 }}
              title={`$${cell.priceBottom.toFixed(priceDecimals)}`}
            >
              ${priceFmt(cell.priceBottom)}
            </span>
          </div>
        );
      })}
      </div>
      </div>
    </div>
  );
}

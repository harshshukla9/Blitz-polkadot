'use client';

import React, { useMemo, useRef, useEffect, useState } from 'react';
import * as d3Shape from 'd3-shape';
import type { Market } from '@/lib/price';
import type { ActivePrediction } from '@/lib/store/predictionStore';

interface PricePoint {
  timestamp: number;
  price: number;
}

interface PredictionChartProps {
  asset: Market;
  currentPrice: number;
  priceHistory: PricePoint[];
  activePredictions: ActivePrediction[];
  width: number;
  height: number;
}

const PRICE_DECIMALS: Partial<Record<Market, number>> = {
  arb: 4,
};
const getDecimals = (asset: Market) => PRICE_DECIMALS[asset] ?? 2;

const TIME_WINDOW_MS = 60_000; // show last 60 seconds

export function PredictionChart({
  asset,
  currentPrice,
  priceHistory,
  activePredictions,
  width,
  height,
}: PredictionChartProps) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let raf: number;
    let last = 0;
    const tick = (t: number) => {
      if (t - last > 80) {
        setNow(Date.now());
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const decimals = getDecimals(asset);
  const priceFmt = (p: number) =>
    '$' +
    p.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const PADDING = { top: 16, right: 72, bottom: 36, left: 8 };
  const chartW = Math.max(0, width - PADDING.left - PADDING.right);
  const chartH = Math.max(0, height - PADDING.top - PADDING.bottom);

  const scales = useMemo(() => {
    if (chartW <= 0 || chartH <= 0 || currentPrice <= 0) return null;

    const windowStart = now - TIME_WINDOW_MS;
    const windowEnd = now + 2000;

    const relevantPrices = [
      ...priceHistory.filter((p) => p.timestamp >= windowStart).map((p) => p.price),
      currentPrice,
    ];
    if (relevantPrices.length === 0) return null;

    const minP = Math.min(...relevantPrices);
    const maxP = Math.max(...relevantPrices);
    const pad = Math.max((maxP - minP) * 0.25, currentPrice * 0.0015);
    const yMin = minP - pad;
    const yMax = maxP + pad;

    const xScale = (ts: number) =>
      PADDING.left + ((ts - windowStart) / (windowEnd - windowStart)) * chartW;
    const yScale = (price: number) =>
      PADDING.top + (1 - (price - yMin) / (yMax - yMin)) * chartH;

    return { xScale, yScale, yMin, yMax, windowStart, windowEnd };
  }, [chartW, chartH, currentPrice, now, priceHistory]);

  const pathData = useMemo(() => {
    if (!scales) return { d: '', first: null as number | null, last: null as number | null };
    const { xScale, yScale, windowStart } = scales;
    const pts = priceHistory
      .filter((p) => p.timestamp >= windowStart)
      .concat({ timestamp: now, price: currentPrice });
    if (pts.length < 2) return { d: '', first: null, last: null };
    const line = d3Shape
      .line<PricePoint>()
      .x((d) => xScale(d.timestamp))
      .y((d) => yScale(d.price))
      .curve(d3Shape.curveMonotoneX);
    const d = line(pts) || '';
    return { d, first: pts[0].price, last: pts[pts.length - 1].price };
  }, [scales, priceHistory, currentPrice, now]);

  if (!scales || chartW <= 0 || chartH <= 0) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#0000ff] font-bold text-sm bg-white">
        LOADING...
      </div>
    );
  }

  const { xScale, yScale, yMin, yMax, windowStart, windowEnd } = scales;
  const { d, first, last } = pathData;
  const trendUp = first != null && last != null && last >= first;
  const lineColor = trendUp ? '#16a34a' : '#dc2626';
  const fillId = trendUp ? 'priceGradientUp' : 'priceGradientDown';

  return (
    <svg width={width} height={height} className="bg-gradient-to-b from-white to-[#f5f5ff]">
      {/* Price area gradients */}
      <defs>
        <linearGradient id="priceGradientUp" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="priceGradientDown" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#f97373" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f97373" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Y-axis grid + labels */}
      {Array.from({ length: 5 }).map((_, i) => {
        const price = yMin + ((yMax - yMin) * i) / 4;
        const y = yScale(price);
        return (
          <g key={i}>
            <line
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={y}
              y2={y}
              stroke="#e5e7eb"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={width - PADDING.right + 4}
              y={y + 3}
              className="text-[10px] fill-gray-600 font-mono"
            >
              {priceFmt(price)}
            </text>
          </g>
        );
      })}

      {/* Price path + filled area, colored by trend (green up / red down) */}
      {d && (
        <>
          <path d={d} stroke={lineColor} strokeWidth={2} fill="none" />
          <path
            d={
              d +
              ` L ${xScale(windowEnd)} ${height - PADDING.bottom} L ${xScale(
                windowStart
              )} ${height - PADDING.bottom} Z`
            }
            fill={`url(#${fillId})`}
          />
        </>
      )}

      {/* Active predictions markers + entry price labels */}
      {activePredictions
        .filter((p) => !p.settled)
        .map((p) => {
          const xStart = xScale(p.expiresAt - p.timeframe * 1000);
          const xEnd = xScale(p.expiresAt);
          const yEntry = yScale(p.entryPrice);
          const color = p.direction === 'long' ? '#16a34a' : '#dc2626';
          return (
            <g key={p.predictionId}>
              <line
                x1={xStart}
                x2={xEnd}
                y1={yEntry}
                y2={yEntry}
                stroke={color}
                strokeWidth={2}
              />
              <circle cx={xStart} cy={yEntry} r={3} fill={color} />
              <text
                x={xStart + 4}
                y={yEntry - 4}
                className="text-[9px] font-mono"
                fill={color}
              >
                {priceFmt(p.entryPrice)}
              </text>
            </g>
          );
        })}
    </svg>
  );
}


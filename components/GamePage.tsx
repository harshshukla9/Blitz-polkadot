'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useAccount, useDisconnect, useWriteContract, useReadContract, useSwitchChain, useWalletClient } from 'wagmi';
import { parseEther, formatEther, type Address } from 'viem';
import { useAppKit } from '@reown/appkit/react';
import { useGameStore } from '@/lib/store/gameStore';
import type { Market } from '@/lib/store/gameStore';
import { fetchPrice, EQUITY_MARKETS, isMarketOpen, getMarketOpenCountdownForMarket, getMarketHoursLabel } from '@/lib/price';
import { polkadotTestnet } from '@/config/chains';
import { useFrame } from '@/components/farcaster-provider';
import { ShareToFarcaster } from '@/components/ShareToFarcaster';
import { contractAddress, contractABI, BASESCAN_TX_URL, dailySpinContractAddress, dailySpinContractABI } from '@/lib/contract';
import { BUILDER_DATA_SUFFIX } from '@/lib/builderCode';
import { BoxChart } from '@/components/BoxChart';
import type { ShareResult } from '@/components/BoxChart';
import { PredictionArena } from '@/components/PredictionArena';
import { publicClient } from '@/lib/viem';

const MARKET_LABELS: Record<Market, string> = {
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
const CRYPTO_MARKETS: Market[] = ['eth', 'btc', 'sol', 'bnb', 'arb', 'doge', 'xrp', 'avax', 'link', 'dot', 'ada', 'mon'];
const METAL_MARKETS: Market[] = ['silver', 'gold', 'palladium', 'platinum'];
const COMMODITIES_MARKETS: Market[] = ['us-oil-spot', 'uk-oil-spot'];
const BLOCKSCOUT_ADDRESS_URL = (addr: string) => `https://blockscout-testnet.polkadot.io/address/${addr}`;
const SPIN_ZONE_SIZE = 45;
const SPIN_RESULT_OFFSET_DEG = 22.5;
const SPIN_WHEEL_VISUAL_OFFSET_DEG = 0;
const SPIN_SYMBOL_SEGMENTS: Record<number, string> = {
  1: 'Better Luck Next Time',
  2: 'So Close!',
  3: '0.0005 PAS Lucky Win',
  4: 'Spin Again Later',
  5: '0.001 PAS Big Win',
  6: '0.0002 PAS Reward',
  7: '0.0002 PAS Reward',
  8: '0.0001 PAS Small Win',
};
const SEGMENT_PRIZES: Record<number, number> = {
  1: 0,
  2: 0,
  3: 0.0005,
  4: 0,
  5: 0.001,
  6: 0.0002,
  7: 0.0002,
  8: 0.0001,
};

type AssetCategory = 'crypto' | 'metal' | 'commodities' | 'equity';
const MIN_BET = 0.00001;

function roundEth(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

function AnimatedValue({
  value,
  decimals = 0,
  suffix = '',
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValueRef = useRef(value);

  useEffect(() => {
    const start = previousValueRef.current;
    const end = value;

    if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) {
      setDisplayValue(end);
      previousValueRef.current = end;
      return;
    }

    const durationMs = 900;
    const startTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (end - start) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        previousValueRef.current = end;
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(displayValue);

  return <span className={className}>{formatted}{suffix}</span>;
}

type Tab = 'game' | 'arena' | 'ranks' | 'history' | 'profile';

interface Leader {
  rank: number;
  address: string;
  totalWinnings: number;
  wins: number;
  losses: number;
  totalBets: number;
  totalBetted: number;
  biggestWin: number;
  winRate: number;
  totalDeposited: number;
  pfpUrl: string | null;
  displayName: string | null;
  username: string | null;
  prizeEligible?: boolean;
}

interface UserStats {
  totalDeposited: number;
  totalBetted: number;
  totalWithdrawn: number;
  wins: number;
  losses: number;
  totalTrades: number;
  winRate: number;
  pfpUrl: string | null;
  displayName: string | null;
  username: string | null;
  deposits: { txHash: string; amount: number }[];
  withdrawals: { amount: number; nonce: number; txHash: string | null; status: string; createdAt: string }[];
}

/* ─── Chart wrapper with ResizeObserver ─── */
function ChartArea({
  betAmount, userAddress, onToast, onResult,
}: {
  betAmount: string; userAddress: string | null; onToast: (msg: string) => void; onResult?: (r: ShareResult) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 300 });
  useEffect(() => {
    if (!ref.current) return;
    const update = () => {
      if (!ref.current) return;
      const { width, height } = ref.current.getBoundingClientRect();
      setSize({ w: Math.max(100, width), h: Math.max(100, height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="flex-1 min-h-0 w-full">
      <BoxChart width={size.w} height={size.h} betAmount={betAmount} userAddress={userAddress} onToast={onToast} onResult={onResult} />
    </div>
  );
}

/* ─── Bet panel: amount input, ½ / 2x, presets; balance limit and placeholders ─── */
function BetPanel({
  betAmount,
  setBetAmount,
  mainBalance,
  flywheelBalance,
  source,
  isLoadingBalance,
  hasWallet,
  roundEth,
  openDeposit,
}: {
  betAmount: string;
  setBetAmount: (v: string) => void;
  mainBalance: number;
  flywheelBalance: number;
  source: 'main' | 'flywheel';
  isLoadingBalance: boolean;
  hasWallet: boolean;
  roundEth: (n: number) => number;
  openDeposit: () => void;
}) {
  const balance = source === 'flywheel' ? flywheelBalance : mainBalance;
  const num = parseFloat(betAmount) || 0;
  const noBalance = !hasWallet || balance <= 0;
  const maxBalance = roundEth(balance);
  const canHalf = hasWallet && balance >= MIN_BET && num > MIN_BET;
  const canDouble = hasWallet && balance >= MIN_BET && num > 0 && num < balance;
  const placeholder = !hasWallet || noBalance ? '' : isLoadingBalance ? '…' : maxBalance.toFixed(5);

  const onHalf = () => {
    if (!canHalf) return;
    const next = Math.max(MIN_BET, roundEth(Math.min(num / 2, balance)));
    setBetAmount(next.toFixed(5));
  };
  const onDouble = () => {
    if (!canDouble) return;
    const next = roundEth(Math.min(num * 2, balance));
    setBetAmount(next.toFixed(5));
  };

  return (
    <div className="shrink-0 bg-white border-t-4 border-black px-2.5 py-2 sm:px-3">
      <div className="flex flex-col gap-1.5">
        <div className="flex gap-1.5 items-center flex-wrap">
          {/* Amount: no balance → show DEPOSIT; else show full amount input */}
          {noBalance ? (
            <button type="button" onClick={openDeposit}
              className="neo-btn bg-[#E6007A] text-white text-xs font-extrabold px-3 py-1.5 min-w-20">
              DEPOSIT
            </button>
          ) : (
            <input
              type="number"
              min="0"
              step="0.00001"
              value={betAmount}
              placeholder={placeholder}
              title={`Max balance: ${maxBalance.toFixed(5)} PAS`}
              onChange={e => setBetAmount(e.target.value)}
              className="neo-input w-20 sm:w-24 text-xs !py-1.5"
            />
          )}
          {/* ½ and 2x — disabled when no balance or at limits */}
          <button
            type="button"
            onClick={onHalf}
            disabled={!canHalf}
            className="neo-btn px-2.5 py-1.5 text-[11px] font-extrabold border-2 border-black bg-white text-[#E6007A] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ½
          </button>
          <button
            type="button"
            onClick={onDouble}
            disabled={!canDouble}
            className="neo-btn px-2.5 py-1.5 text-[11px] font-extrabold border-2 border-black bg-white text-[#E6007A] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            2×
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {/* Presets */}
          {[0.001, 0.005, 0.01, 0.05].map(a => {
            const allowed = balance >= a;
            return (
              <button
                key={a}
                type="button"
                onClick={() => allowed && setBetAmount(String(a))}
                disabled={!hasWallet || !allowed}
                className={`px-2 py-1.5 text-[10px] font-bold border-2 border-black transition min-w-0
                  ${betAmount === String(a)
                    ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
                    : 'bg-white text-black shadow-[2px_2px_0px_#000]'}
                  disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {a}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-center text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider leading-tight">
        {!hasWallet
          ? 'Connect wallet to play'
          : noBalance
            ? 'Deposit PAS to bet'
            : `Max: ${balance.toFixed(5)} PAS · Tap a box to bet`}
      </p>
    </div>
  );
}

function MarketSelector({
  assetCategory,
  setAssetCategory,
  market,
  setMarket,
  visibleMarkets,
}: {
  assetCategory: AssetCategory;
  setAssetCategory: (category: AssetCategory) => void;
  market: Market;
  setMarket: (market: Market) => void;
  visibleMarkets: Market[];
}) {
  return (
    <div className="shrink-0 border-b-2 border-black/20 bg-white px-2 py-1.5 flex flex-col gap-1">
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => {
            setAssetCategory('crypto');
            if (!CRYPTO_MARKETS.includes(market)) {
              setMarket('eth');
            }
          }}
          className={`flex-1 py-1 text-[10px] font-bold uppercase rounded border-2 transition-all ${
            assetCategory === 'crypto'
              ? 'bg-[#E6007A] text-white border-black shadow-[2px_2px_0px_#000]'
              : 'bg-white text-black border-black/30 hover:border-[#E6007A] hover:text-[#E6007A]'
          }`}
        >
          Crypto
        </button>
        <button
          type="button"
          onClick={() => {
            setAssetCategory('metal');
            if (!METAL_MARKETS.includes(market)) {
              setMarket('silver');
            }
          }}
          className={`flex-1 py-1 text-[10px] font-bold uppercase rounded border-2 transition-all ${
            assetCategory === 'metal'
              ? 'bg-[#E6007A] text-white border-black shadow-[2px_2px_0px_#000]'
              : 'bg-white text-black border-black/30 hover:border-[#E6007A] hover:text-[#E6007A]'
          }`}
        >
          Metals
        </button>
        <button
          type="button"
          onClick={() => {
            setAssetCategory('commodities');
            if (!COMMODITIES_MARKETS.includes(market)) {
              setMarket('us-oil-spot');
            }
          }}
          className={`flex-1 py-1 text-[10px] font-bold uppercase rounded border-2 transition-all ${
            assetCategory === 'commodities'
              ? 'bg-[#E6007A] text-white border-black shadow-[2px_2px_0px_#000]'
              : 'bg-white text-black border-black/30 hover:border-[#E6007A] hover:text-[#E6007A]'
          }`}
        >
          Commodities
        </button>
        <button
          type="button"
          onClick={() => {
            setAssetCategory('equity');
            if (!(EQUITY_MARKETS as readonly Market[]).includes(market)) {
              setMarket('aapl');
            }
          }}
          className={`flex-1 py-1 text-[10px] font-bold uppercase rounded border-2 transition-all ${
            assetCategory === 'equity'
              ? 'bg-[#E6007A] text-white border-black shadow-[2px_2px_0px_#000]'
              : 'bg-white text-black border-black/30 hover:border-[#E6007A] hover:text-[#E6007A]'
          }`}
        >
          Stocks
        </button>
      </div>
      <div className="flex gap-1 flex-wrap">
        {visibleMarkets.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMarket(m)}
            className={`flex-1 basis-[30%] sm:basis-auto min-w-[64px] py-1.5 px-2 text-[11px] font-bold uppercase rounded border-2 transition-all ${
              market === m
                ? 'bg-[#E6007A] text-white border-black shadow-[2px_2px_0px_#000]'
                : 'bg-white text-black border-black/30 hover:border-[#E6007A] hover:text-[#E6007A]'
            }`}
          >
            {MARKET_LABELS[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Main ─── */
export function GamePage() {
  const { address, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const { open } = useAppKit();
  const { switchChainAsync, isPending: isSwitchingChain } = useSwitchChain();
  const connectedAddress = (address ?? null) as Address | null;
  const [tab, setTab] = useState<Tab>('game');
  const [betAmount, setBetAmount] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [showMarketModal, setShowMarketModal] = useState(false);
  const [showBetModal, setShowBetModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [depositPending, setDepositPending] = useState(false);
  const [withdrawPending, setWithdrawPending] = useState(false);
  const [walletBalanceWei, setWalletBalanceWei] = useState<bigint | null>(null);
  const [profileStats, setProfileStats] = useState<{
    deposits: { txHash: string; amount: number }[];
    withdrawals: { amount: number; nonce: number; txHash: string | null; status: string; createdAt: string }[];
    totalWithdrawn: number;
  } | null>(null);
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('crypto');
  const visibleMarkets: Market[] = assetCategory === 'crypto'
    ? CRYPTO_MARKETS
    : assetCategory === 'metal'
      ? METAL_MARKETS
      : assetCategory === 'equity'
        ? EQUITY_MARKETS
        : COMMODITIES_MARKETS;
  const [profileLoading, setProfileLoading] = useState(false);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyList, setHistoryList] = useState<Array<{ betId: string; amount: number; multiplier: number; won: boolean; payout: number; createdAt: number }>>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [tvl, setTvl] = useState<number>(0);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [lastResult, setLastResult] = useState<ShareResult | null>(null);
  const [spinResult, setSpinResult] = useState('-');
  const [isSpinningWheel, setIsSpinningWheel] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinTxPending, setSpinTxPending] = useState(false);
  const [spinTxHash, setSpinTxHash] = useState<string | null>(null);
  const [spinsLeftOverride, setSpinsLeftOverride] = useState<number | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [, setMarketCountdownTick] = useState(0);

  const HISTORY_PAGE_SIZE = 20;
  const { context, actions } = useFrame();

  const balance = useGameStore((s) => s.balance);
  const freeSpinBalance = useGameStore((s) => s.freeSpinBalance);
  const withdrawableBalance = useGameStore((s) => s.withdrawableBalance);
  const isLoadingBalance = useGameStore((s) => s.isLoadingBalance);
  const error = useGameStore((s) => s.error);
  const history = useGameStore((s) => s.history);
  const latestTenHistory = history.slice(0, 10);
  const activeBets = useGameStore((s) => s.activeBets);
  const market = useGameStore((s) => s.market);
  const setMarket = useGameStore((s) => s.setMarket);
  const betSource = useGameStore((s) => s.betSource);
  const setBetSource = useGameStore((s) => s.setBetSource);
  const setPrice = useGameStore((s) => s.setPrice);
  const fetchBalance = useGameStore((s) => s.fetchBalance);
  const fetchHistory = useGameStore((s) => s.fetchHistory);
  const clearError = useGameStore((s) => s.clearError);

  const { writeContractAsync } = useWriteContract();
  const { data: walletClient } = useWalletClient();
  const currentChainId = chainId ?? walletClient?.chain?.id ?? null;
  const isWrongNetwork = !!connectedAddress && currentChainId != null && currentChainId !== 420420417;

  const { data: contractBalanceWei } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: contractABI,
    functionName: 'getEthBalance',
  });

  const { data: spinsLeftRaw, refetch: refetchSpinsLeft } = useReadContract({
    address: dailySpinContractAddress as `0x${string}`,
    abi: dailySpinContractABI,
    functionName: 'spinsLeft',
    args: connectedAddress ? [connectedAddress] : undefined,
    query: { enabled: !!connectedAddress },
  });
  const spinsLeft = spinsLeftOverride !== null
    ? spinsLeftOverride
    : spinsLeftRaw !== undefined ? Number(spinsLeftRaw) : null;
  const contractBalanceEth =
    contractBalanceWei != null ? Number(formatEther(contractBalanceWei as bigint)) : withdrawableBalance;
  // Max withdraw is limited by on-chain contract PAS and withdrawable main balance (excludes flywheel).
  const maxWithdraw = roundEth(Math.min(withdrawableBalance, contractBalanceEth));
  const contractShortfall = contractBalanceEth + 1e-12 < withdrawableBalance;
  const walletBalanceData = walletBalanceWei !== null;
  const walletBalanceEth = walletBalanceWei != null ? Number(formatEther(walletBalanceWei)) : 0;

  /* price feed for selected market */
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const price = await fetchPrice(market);
        if (!cancelled) setPrice(price);
      } catch { /* keep last */ }
    };
    poll();
    const id = setInterval(poll, 1200);
    return () => { cancelled = true; clearInterval(id); };
  }, [market, setPrice]);

  useEffect(() => {
    if (connectedAddress) { fetchBalance(connectedAddress); fetchHistory(connectedAddress); }
  }, [connectedAddress, fetchBalance, fetchHistory]);

  // Show welcome/free-spin popup on very first visit
  useEffect(() => {
    const seen = localStorage.getItem('blitz_welcome_seen');
    if (!seen) {
      const t = setTimeout(() => setShowWelcomeModal(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  // Refresh market countdown every minute when viewing equity, metal, or commodity
  useEffect(() => {
    const hasHours = (EQUITY_MARKETS as readonly Market[]).includes(market) || METAL_MARKETS.includes(market) || COMMODITIES_MARKETS.includes(market);
    if (!hasHours) return;
    const id = setInterval(() => setMarketCountdownTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, [market]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const fetchWalletBalance = async () => {
      if (!connectedAddress) {
        setWalletBalanceWei(null);
        return;
      }
      try {
        const bal = await publicClient.getBalance({ address: connectedAddress });
        setWalletBalanceWei(bal);
      } catch {
        setWalletBalanceWei(null);
      }
    };
    fetchWalletBalance();
    if (connectedAddress) {
      interval = setInterval(fetchWalletBalance, 10000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [connectedAddress]);

  /* Default bet amount to wallet balance so user can quickly bet */
  useEffect(() => {
    if (!isLoadingBalance && balance > 0 && betAmount === '') {
      setBetAmount(roundEth(balance).toFixed(6));
    }
  }, [balance, isLoadingBalance, betAmount]);

  /* Sync Farcaster profile to backend when wallet + frame user available */
  useEffect(() => {
    const user = context?.user;
    if (!connectedAddress || !user?.fid) return;
    fetch('/api/user/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: connectedAddress,
        fid: user.fid,
        pfpUrl: user.pfpUrl ?? undefined,
        displayName: user.displayName ?? undefined,
        username: user.username ?? undefined,
      }),
    }).catch(() => {});
  }, [connectedAddress, context?.user?.fid, context?.user?.pfpUrl, context?.user?.displayName, context?.user?.username]);

  /* Protocol TVL */
  useEffect(() => {
    fetch('/api/stats/tvl')
      .then(r => r.json())
      .then(d => { if (typeof d.tvl === 'number') setTvl(d.tvl); })
      .catch(() => {});
    const id = setInterval(() => {
      fetch('/api/stats/tvl')
        .then(r => r.json())
        .then(d => { if (typeof d.tvl === 'number') setTvl(d.tvl); })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(id);
  }, []);

  /* Refetch stats when opening Profile tab */
  useEffect(() => {
    if (tab === 'profile' && connectedAddress) {
      setProfileLoading(true);
      fetch(`/api/user/${connectedAddress}/stats`)
        .then(r => r.json())
        .then(d => {
          setProfileStats({
            deposits: Array.isArray(d.deposits) ? d.deposits : [],
            withdrawals: Array.isArray(d.withdrawals) ? d.withdrawals : [],
            totalWithdrawn: d.totalWithdrawn ?? 0,
          });
        })
        .catch(() => {})
        .finally(() => setProfileLoading(false));
    }
  }, [tab, connectedAddress]);

  /* User stats (deposited, betted, win rate, trades, profile) */
  useEffect(() => {
    if (!connectedAddress) { setUserStats(null); setProfileStats(null); return; }
    fetch(`/api/user/${connectedAddress}/stats`)
      .then(r => r.json())
      .then(d => {
        if (d.totalTrades !== undefined) {
          setUserStats({
            totalDeposited: d.totalDeposited ?? 0,
            totalBetted: d.totalBetted ?? 0,
            totalWithdrawn: d.totalWithdrawn ?? 0,
            wins: d.wins ?? 0,
            losses: d.losses ?? 0,
            totalTrades: d.totalTrades ?? 0,
            winRate: d.winRate ?? 0,
            pfpUrl: d.pfpUrl ?? null,
            displayName: d.displayName ?? null,
            username: d.username ?? null,
            deposits: Array.isArray(d.deposits) ? d.deposits : [],
            withdrawals: Array.isArray(d.withdrawals) ? d.withdrawals : [],
          });
          setProfileStats({
            deposits: Array.isArray(d.deposits) ? d.deposits : [],
            withdrawals: Array.isArray(d.withdrawals) ? d.withdrawals : [],
            totalWithdrawn: d.totalWithdrawn ?? 0,
          });
        } else {
          setUserStats(null);
          setProfileStats(null);
        }
      })
      .catch(() => { setUserStats(null); setProfileStats(null); });
  }, [connectedAddress, history.length, balance]);

  /* leaderboard fetch */
  useEffect(() => {
    if (tab !== 'ranks') return;
    setLoadingLeaders(true);
    fetch('/api/leaderboard')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.leaderboard)) setLeaders(d.leaderboard); })
      .catch(() => {})
      .finally(() => setLoadingLeaders(false));
  }, [tab]);

  /* history pagination fetch */
  useEffect(() => {
    if (tab !== 'history' || !connectedAddress) return;
    setHistoryLoading(true);
    const skip = historyPage * HISTORY_PAGE_SIZE;
    fetch(`/api/trades/history?address=${encodeURIComponent(connectedAddress)}&limit=${HISTORY_PAGE_SIZE}&skip=${skip}`)
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.trades)) {
          setHistoryList(d.trades.map((t: { betId: string; amount: number; multiplier: number; won: boolean; payout: number; createdAt: string }) => ({
            betId: t.betId,
            amount: t.amount,
            multiplier: t.multiplier,
            won: t.won,
            payout: t.payout,
            createdAt: new Date(t.createdAt).getTime(),
          })));
          setHistoryTotal(typeof d.total === 'number' ? d.total : d.trades.length);
        }
      })
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, [tab, connectedAddress, historyPage]);

  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 3000);
  }, []);

  const handleWithdrawFromModal = async (toAddress: Address, amountWei: bigint) => {
    if (!connectedAddress) throw new Error('Wallet not connected');
    if (toAddress.toLowerCase() !== connectedAddress.toLowerCase()) {
      throw new Error('Withdrawing to a different address is not supported yet');
    }

    const amount = Number(formatEther(amountWei));
    if (!(amount > 0)) throw new Error('Enter valid amount');
    if (amount > maxWithdraw) throw new Error(`Max withdraw is ${maxWithdraw.toFixed(6)} PAS`);

    const res = await fetch('/api/balance/withdraw-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: connectedAddress, amount }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Withdrawal request failed');
    }

    const { amount: amt, nonce, signature } = data;
    const hash = await writeContractAsync({
      address: contractAddress as `0x${string}`,
      abi: contractABI,
      functionName: 'claimWithdrawal',
      args: [parseEther(String(amt)), BigInt(nonce), signature as `0x${string}`],
      dataSuffix: BUILDER_DATA_SUFFIX,
    });

    await new Promise(r => setTimeout(r, 3000));
    const confirmRes = await fetch('/api/balance/withdraw-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: connectedAddress, txHash: hash, amount: amt, nonce }),
    });
    const confirmData = await confirmRes.json();
    if (!(confirmRes.ok && confirmData.status === 'confirmed')) {
      throw new Error(confirmData?.error || 'Withdrawal tx failed');
    }

    fetchBalance(connectedAddress);
    setShowWithdraw(false);
    setProfileStats((prev) => prev ? {
      ...prev,
      withdrawals: [...prev.withdrawals, { amount: amt, nonce, txHash: hash, status: 'confirmed', createdAt: new Date().toISOString() }],
      totalWithdrawn: prev.totalWithdrawn + amt,
    } : null);
  };

  const handleDeposit = async () => {
    if (!connectedAddress) {
      showToast('Connect wallet first');
      return;
    }
    const amount = Number(depositAmount);
    if (!(amount > 0)) {
      showToast('Enter valid amount');
      return;
    }
    if (amount > walletBalanceEth) {
      showToast('Insufficient wallet balance');
      return;
    }

    setDepositPending(true);
    try {
      let txHash: `0x${string}`;
      if (walletClient) {
        // Use the connected wallet client directly when available
        txHash = await walletClient.sendTransaction({
          account: connectedAddress,
          to: contractAddress as `0x${string}`,
          value: parseEther(amount.toString()),
          dataSuffix: BUILDER_DATA_SUFFIX,
        } as any);
      } else {
        // Fallback: use wagmi writeContract to call depositETH on the treasury
        txHash = await writeContractAsync({
          address: contractAddress as `0x${string}`,
          abi: contractABI,
          functionName: 'depositETH',
          value: parseEther(amount.toString()),
          dataSuffix: BUILDER_DATA_SUFFIX,
        });
      }

      await publicClient.waitForTransactionReceipt({ hash: txHash });
      const res = await fetch('/api/balance/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userAddress: connectedAddress, txHash }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Deposit credit failed');

      fetchBalance(connectedAddress);
      setProfileStats((prev) => prev ? {
        ...prev,
        deposits: [{ txHash, amount }, ...prev.deposits],
      } : prev);
      setShowDeposit(false);
      setDepositAmount('');
      showToast(`Deposit credited: ${amount.toFixed(6)} PAS`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Deposit failed');
    } finally {
      setDepositPending(false);
    }
  };

  const handleWithdraw = async () => {
    if (!address) return;
    const amount = Number(withdrawAmount);
    if (!(amount > 0)) { showToast('Enter valid amount'); return; }
    if (balance < amount) { showToast('Insufficient balance'); return; }
    setWithdrawPending(true);
    try {
      const res = await fetch('/api/balance/withdraw-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Withdrawal request failed');
        setWithdrawPending(false);
        return;
      }
      const { amount: amt, nonce, signature } = data;
      const hash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: contractABI,
        functionName: 'claimWithdrawal',
        args: [parseEther(String(amt)), BigInt(nonce), signature as `0x${string}`],
        dataSuffix: BUILDER_DATA_SUFFIX,
      });
      showToast('Withdrawal tx sent');
      await new Promise(r => setTimeout(r, 3000));
      const confirmRes = await fetch('/api/balance/withdraw-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, txHash: hash, amount: amt, nonce }),
      });
      const confirmData = await confirmRes.json();
      if (confirmRes.ok && confirmData.status === 'confirmed') {
        showToast(`Withdrew ${amt} PAS`);
        fetchBalance(address);
        setShowWithdraw(false);
        setWithdrawAmount('');
        setProfileStats((prev) => prev ? {
          ...prev,
          withdrawals: [...prev.withdrawals, { amount: amt, nonce, txHash: hash, status: 'confirmed', createdAt: new Date().toISOString() }],
          totalWithdrawn: prev.totalWithdrawn + amt,
        } : null);
      } else if (confirmData.status === 'failed') {
        showToast('Withdrawal tx failed');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      showToast(msg.includes('rejected') || msg.includes('denied') ? 'Tx rejected' : 'Withdraw failed');
    } finally {
      setWithdrawPending(false);
    }
  };

  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const handleSwitchNetwork = async () => {
    try {
      await switchChainAsync({ chainId: polkadotTestnet.id });
      return;
    } catch {}

    try {
      const provider = (window as Window & {
        ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> }
      }).ethereum;
      if (!provider) throw new Error('No wallet provider');
      try {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: `0x${polkadotTestnet.id.toString(16)}` }],
        });
      } catch (err: unknown) {
        const code = typeof err === 'object' && err && 'code' in err ? (err as { code?: number }).code : undefined;
        if (code === 4902) {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: `0x${polkadotTestnet.id.toString(16)}`,
              chainName: polkadotTestnet.name,
              nativeCurrency: polkadotTestnet.nativeCurrency,
              rpcUrls: polkadotTestnet.rpcUrls.default.http,
              blockExplorerUrls: ['https://blockscout-testnet.polkadot.io'],
            }],
          });
          return;
        }
        throw err;
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Failed to switch network');
    }
  };

  /* ─── Web Audio sound helpers (no external files needed) ─── */
  const playSpinSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const tickCount = 28;
      for (let i = 0; i < tickCount; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        // Ticks start fast and slow down, mimicking wheel deceleration
        const t = ctx.currentTime + (i * i * 0.0065);
        const freq = 220 + (tickCount - i) * 14;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.08);
      }
      // Close context after all ticks are done
      setTimeout(() => ctx.close(), 6000);
    } catch { /* silently ignore if AudioContext unavailable */ }
  }, []);

  const playWinSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + i * 0.13;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      setTimeout(() => ctx.close(), 2000);
    } catch { /* ignore */ }
  }, []);

  const playNoWinSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
      setTimeout(() => ctx.close(), 1000);
    } catch { /* ignore */ }
  }, []);

  const generateBiasedValue = () => {
    const random = Math.floor(Math.random() * 101);
    if (random >= 1 && random <= 90) return 43;
    return 44;
  };

  const handleWheelSpin = async () => {
    if (isSpinningWheel || spinTxPending) return;
    if (!connectedAddress) {
      showToast('Connect your wallet first');
      return;
    }
    if (spinsLeft !== null && spinsLeft <= 0) {
      showToast('No spins left today — come back tomorrow!');
      return;
    }

    setSpinTxPending(true);
    try {
      // Send spin() tx to DailySpin contract
      const txHash = await writeContractAsync({
        address: dailySpinContractAddress as `0x${string}`,
        abi: dailySpinContractABI,
        functionName: 'spin',
        dataSuffix: BUILDER_DATA_SUFFIX,
      });

      showToast('Spin tx sent — waiting for confirmation…');

      // Wait for confirmation
      await publicClient.waitForTransactionReceipt({ hash: txHash });

      setSpinTxHash(txHash);

      // Now spin the visual wheel
      setSpinResult('-');
      setIsSpinningWheel(true);
      playSpinSound();
      const biasedValue = generateBiasedValue();
      const nextRotation = wheelRotation + 500 + 36 * biasedValue;
      setWheelRotation(nextRotation);
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || 'Spin failed';
      showToast(msg.slice(0, 80));
    } finally {
      setSpinTxPending(false);
    }
  };

  const handleWheelTransitionEnd = async () => {
    if (!isSpinningWheel) return;
    const actualDegRaw = ((wheelRotation % 360) + 360) % 360;
    const normalizedVisualDeg = (actualDegRaw + SPIN_WHEEL_VISUAL_OFFSET_DEG + 360) % 360;
    const pointerRelativeDeg = (360 - normalizedVisualDeg + SPIN_RESULT_OFFSET_DEG) % 360;
    const segmentNumber = (Math.floor(pointerRelativeDeg / SPIN_ZONE_SIZE) % 8) + 1;
    const label = SPIN_SYMBOL_SEGMENTS[segmentNumber] ?? '-';
    setSpinResult(label);
    setWheelRotation(actualDegRaw);
    setIsSpinningWheel(false);

    // Play result sound
    const prize = SEGMENT_PRIZES[segmentNumber] ?? 0;
    if (prize > 0) {
      playWinSound();
    } else {
      playNoWinSound();
    }

    // Claim prize via backend if we have a confirmed tx hash
    if (spinTxHash && connectedAddress) {
      try {
        const res = await fetch('/api/spin/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userAddress: connectedAddress,
            txHash: spinTxHash,
            wheelRotation: actualDegRaw,
          }),
        });
        const data = await res.json();
        if (data.success) {
          const prize = data.prizeAmount as number;
          if (prize > 0) {
            showToast(`+${prize.toFixed(4)} PAS added to your balance!`);
          } else {
            showToast('Better luck next time!');
          }
          // Update spins left from server response
          if (data.spinsLeft !== undefined) {
            setSpinsLeftOverride(data.spinsLeft);
          }
          // Refresh balance
          if (connectedAddress) fetchBalance(connectedAddress);
        } else if (!data.alreadyClaimed) {
          showToast(data.error || 'Could not credit prize');
        }
      } catch {
        // silent — prize will be reconciled on next balance refresh
      }
      setSpinTxHash(null);
    }

    // Refresh on-chain spins count
    refetchSpinsLeft();
  };

  useEffect(() => {
    if (!lastResult) return;
    const t = setTimeout(() => setLastResult(null), 8000);
    return () => clearTimeout(t);
  }, [lastResult]);

  useEffect(() => {
    if (!lastResult || !context?.user?.fid) return;
    const title = lastResult.won ? 'You won!' : 'Trade closed';
    const body = lastResult.won
      ? `+${lastResult.payout.toFixed(4)} PAS (${lastResult.multiplier.toFixed(1)}x)`
      : `Lost ${lastResult.amount.toFixed(4)} PAS`;
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fid: context.user.fid, title, body }),
    }).catch(() => {});
  }, [lastResult, context?.user?.fid]);

  return (
    <div className="w-full min-h-[100svh] h-[100svh] md:min-h-[100dvh] md:h-[100dvh] bg-[#ffffff] flex flex-col overflow-x-hidden overflow-y-hidden select-none">
      {/* ─── HEADER ─── */}
      <header className="shrink-0 bg-[#E6007A] border-b-4 border-black px-3 py-2 sm:px-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-extrabold text-white text-sm sm:text-base tracking-tight uppercase">Blitz</h1>
        <div className="w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 sm:shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-1 border-2 border-black text-[9px] font-extrabold uppercase ${
              !connectedAddress
                ? 'bg-white text-[#991b1b]'
                : isWrongNetwork
                  ? 'bg-white text-black'
                  : 'bg-[#dcfce7] text-[#166534]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                !connectedAddress ? 'bg-[#dc2626]' : isWrongNetwork ? 'bg-black' : 'bg-[#16a34a]'
              }`}
            />
            {!connectedAddress
              ? 'Wallet Disconnected'
              : isWrongNetwork
                ? 'Wrong Network'
                : 'Connected: Polkadot'}
          </span>
          {actions && (
            <>
              <ShareToFarcaster type="app" data={{}} variant="icon" size="sm" className="sm:hidden !p-1.5 bg-white" />
              <ShareToFarcaster type="app" data={{}} variant="text" size="sm" className="hidden sm:flex neo-btn !py-1 !px-2.5 bg-white text-black border-2 border-black text-[10px]" />
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSpinModal(true)}
            className="neo-btn bg-white text-[#E6007A] text-[10px] font-bold px-2.5 py-1 relative"
          >
            SPIN
            {spinsLeft !== null && spinsLeft > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-[#E6007A] text-white text-[8px] font-extrabold w-3.5 h-3.5 rounded-full flex items-center justify-center leading-none">
                {spinsLeft}
              </span>
            )}
          </button>
          {connectedAddress ? (
            <button type="button" onClick={() => setShowDisconnectModal(true)}
              className="neo-btn bg-white text-black text-[10px] font-bold px-2.5 py-1">
              {short(connectedAddress)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => open({ view: 'Connect' })}
              className="neo-btn bg-[#E6007A] text-white text-[11px] font-bold px-4 py-1.5"
            >
              CONNECT
            </button>
          )}
          {isWrongNetwork && (
            <button
              type="button"
              onClick={handleSwitchNetwork}
              disabled={isSwitchingChain}
              className="neo-btn bg-white text-[#E6007A] text-[10px] font-bold px-2.5 py-1 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSwitchingChain ? 'SWITCHING...' : 'SWITCH TO POLKADOT'}
            </button>
          )}
        </div>
      </header>

      {/* ─── BALANCE + DEPOSIT/WITHDRAW ─── */}
      {connectedAddress && (
        <div className="shrink-0 bg-white border-b-4 border-black px-3 py-2 sm:px-4 flex flex-wrap items-center justify-between gap-y-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-bold text-black text-xs uppercase tracking-wide">Main Balance</span>
                <span className="font-extrabold text-[#E6007A] text-sm">
                  {isLoadingBalance ? '···' : withdrawableBalance.toFixed(6)}
                </span>
                <span className="neo-badge bg-[#E6007A] text-white text-[8px] font-bold px-1.5 py-0.5">PAS</span>
              </div>
              <span className="text-[10px] font-bold text-gray-500">
                Flywheel: {isLoadingBalance ? '···' : freeSpinBalance.toFixed(6)} PAS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <a
              href={BLOCKSCOUT_ADDRESS_URL(contractAddress)}
              target="_blank"
              rel="noopener noreferrer"
              className="neo-btn bg-white text-[#E6007A] text-[10px] font-bold px-3 py-1 flex-1 sm:flex-none text-center"
            >
              CONTRACT
            </a>
            <button type="button" onClick={() => setShowDeposit(true)}
              className="neo-btn bg-[#E6007A] text-white text-[10px] font-bold px-3 py-1 flex-1 sm:flex-none">
              DEPOSIT
            </button>
            <button type="button" onClick={() => setShowWithdraw(true)}
              className="neo-btn bg-[#E6007A] text-white text-[10px] font-bold px-3 py-1 flex-1 sm:flex-none">
              WITHDRAW
            </button>
          </div>
        </div>
      )}

      {/* ─── ACTIVE BETS (Hylo-style compact bar) ─── */}
      {tab === 'game' && activeBets.length > 0 && (
        <div className="shrink-0 bg-[#B9E3F9] border-b-4 border-black px-4 py-1 flex items-center justify-center">
          <span className="font-bold text-black text-[11px] uppercase tracking-wide animate-pulse">
            {activeBets.length} ACTIVE BET{activeBets.length > 1 ? 'S' : ''} — WAITING
          </span>
        </div>
      )}

      {/* ─── ERROR (Hylo-style with dismiss) ─── */}
      {error && (
        <div className="shrink-0 bg-[#FF8EE4] border-b-4 border-black px-4 py-1.5 flex items-center justify-between">
          <span className="text-black text-[11px] font-bold">{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-black font-extrabold text-sm flex items-center justify-center p-1 w-6 h-6"
            title="Close error"
            aria-label="Close error"
          >
            ✕
          </button>
        </div>
      )}

      {/* ─── TOAST (short notification, Hylo-style) ─── */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-3 w-full max-w-[420px]">
          <div className="neo-btn bg-[#0E091C] text-white text-xs font-bold px-4 py-2 text-center truncate shadow-[2px_2px_0px_#000] border-2 border-black">
            {toast}
          </div>
        </div>
      )}

      {/* ─── WELCOME / FREE SPIN POPUP (first visit only) ─── */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
          <div className="neo-card border-2 border-black w-full max-w-sm overflow-hidden">
            {/* Header */}
            <div className="bg-[#E6007A] text-white px-5 py-4 text-center">
              <div className="text-3xl mb-1">🎰</div>
              <h2 className="font-extrabold text-base uppercase tracking-wide">Welcome to Blitz!</h2>
              <p className="text-[11px] font-semibold text-pink-200 mt-0.5">Box trading on Polkadot EVM</p>
            </div>

            {/* Body */}
            <div className="bg-white px-5 py-5 space-y-4">
              {/* Free spin callout */}
              <div className="bg-[#f0f0ff] border-2 border-[#E6007A] rounded-none p-3 text-center">
                <p className="text-[11px] font-extrabold text-[#E6007A] uppercase tracking-wide">
                  🎁 You get 4 FREE spins every day!
                </p>
                <p className="text-[10px] text-gray-600 mt-1 font-medium">
                  Spin the wheel to win free PAS — credited directly to your Blitz balance so you can start trading instantly.
                </p>
              </div>

              {/* How it works */}
              <div className="space-y-2">
                {[
                  { icon: '🎡', text: 'Spin the wheel — up to 4 times daily' },
                  { icon: '💰', text: 'Win up to 0.001 PAS per spin' },
                  { icon: '📈', text: 'Use winnings to bet on price movements' },
                  { icon: '🏆', text: 'Withdraw your profits anytime' },
                ].map(({ icon, text }) => (
                  <div key={text} className="flex items-start gap-2">
                    <span className="text-base leading-none mt-0.5">{icon}</span>
                    <p className="text-[11px] font-semibold text-gray-700">{text}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="bg-white border-t-2 border-black px-5 py-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('blitz_welcome_seen', '1');
                  setShowWelcomeModal(false);
                  setShowSpinModal(true);
                }}
                className="neo-btn bg-[#E6007A] text-white text-xs font-extrabold px-4 py-2.5 w-full"
              >
                🎰 SPIN NOW — GET FREE PAS
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('blitz_welcome_seen', '1');
                  setShowWelcomeModal(false);
                }}
                className="neo-btn bg-white text-black border-2 border-black text-[10px] font-bold px-4 py-2 w-full"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}

      {showSpinModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => !isSpinningWheel && !spinTxPending && setShowSpinModal(false)}
        >
          <div
            className="neo-card border-2 border-black w-full sm:w-3/4 max-w-4xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#E6007A] text-white border-b-2 border-black px-4 py-3 flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-sm uppercase">Spin Wheel</h2>
                {spinsLeft !== null && (
                  <p className="text-[10px] font-bold mt-0.5 text-blue-200">
                    {spinsLeft} spin{spinsLeft !== 1 ? 's' : ''} left today
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => !isSpinningWheel && !spinTxPending && setShowSpinModal(false)}
                className="neo-btn bg-white text-black text-[10px] font-extrabold px-2 py-1"
                disabled={isSpinningWheel || spinTxPending}
              >
                CLOSE
              </button>
            </div>

            {/* Tx pending overlay */}
            {spinTxPending && (
              <div className="bg-yellow-100 border-b-2 border-black px-4 py-2 text-center text-[11px] font-bold text-yellow-900 animate-pulse">
                Waiting for wallet confirmation…
              </div>
            )}

            <div className="bg-white border-b-2 border-black px-4 py-5">
              <div className="relative w-[420px] h-[420px] max-w-[88vw] max-h-[70vh] mx-auto">
                <img
                  src="https://i.postimg.cc/vT2rLMdL/marker.png"
                  alt="Wheel marker"
                  className="absolute w-[56px] left-1/2 -translate-x-1/2 -top-5 z-[2] pointer-events-none"
                />
                <button
                  type="button"
                  onClick={handleWheelSpin}
                  disabled={isSpinningWheel || spinTxPending || (spinsLeft !== null && spinsLeft <= 0)}
                  className="w-full h-full rounded-full disabled:cursor-not-allowed"
                >
                  <img
                    src="/spinning.png"
                    alt="Spin wheel"
                    onTransitionEnd={handleWheelTransitionEnd}
                    className={`w-full h-full ${isSpinningWheel ? 'spin-wheel-blur' : ''}`}
                    style={{
                      transform: `rotate(${wheelRotation + SPIN_WHEEL_VISUAL_OFFSET_DEG}deg)`,
                      transition: isSpinningWheel ? 'transform 5s ease-out' : 'none',
                    }}
                  />
                </button>
              </div>
            </div>

            {/* Flywheel balance + explanation */}
            <div className="bg-white border-b-2 border-black px-4 py-3 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex flex-wrap gap-2">
                  <span className="neo-badge bg-[#E6007A] text-white text-[10px] font-bold px-2 py-0.5">
                    Main: {withdrawableBalance.toFixed(6)} PAS
                  </span>
                  <span className="neo-badge bg-white text-[#E6007A] border border-[#E6007A] text-[10px] font-bold px-2 py-0.5">
                    Flywheel: {freeSpinBalance.toFixed(6)} PAS
                  </span>
                </div>
                {/* Mobile bet source toggle */}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBetSource('main');
                      if (withdrawableBalance > 0) {
                        setBetAmount(roundEth(withdrawableBalance).toFixed(5));
                      }
                    }}
                    className={`neo-btn px-2 py-1 text-[9px] font-extrabold border-2 border-black ${
                      betSource === 'main'
                        ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
                        : 'bg-white text-black'
                    }`}
                  >
                    Play Main
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBetSource('flywheel');
                      if (freeSpinBalance > 0) {
                        setBetAmount(roundEth(freeSpinBalance).toFixed(5));
                      }
                    }}
                    className={`neo-btn px-2 py-1 text-[9px] font-extrabold border-2 border-black ${
                      betSource === 'flywheel'
                        ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
                        : 'bg-white text-black'
                    }`}
                  >
                    Play Flywheel
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-gray-700 font-semibold leading-snug">
                Flywheel balance is free PAS from spins. You can bet with it, but only the <span className="font-extrabold text-[#E6007A]">profit</span> you make
                becomes withdrawable. Example: main 2 PAS + flywheel 1 PAS → win 1.5× with flywheel = main 2.5 PAS, flywheel stays 1 PAS; lose and your flywheel
                drops to 0 PAS.
              </p>
            </div>

            <div className="bg-[#E6007A] text-white border-b-2 border-black text-center text-[11px] font-bold min-h-[48px] flex items-center justify-center px-4 py-3">
              {spinsLeft !== null && spinsLeft <= 0
                ? 'No spins left today — come back tomorrow!'
                : spinResult}
            </div>

            <div className="bg-white px-4 py-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleWheelSpin}
                disabled={isSpinningWheel || spinTxPending || (spinsLeft !== null && spinsLeft <= 0)}
                className="neo-btn bg-[#E6007A] text-white text-xs font-extrabold px-4 py-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {spinTxPending ? 'CONFIRMING TX…' : isSpinningWheel ? 'SPINNING...' : 'SPIN NOW'}
              </button>
              {spinsLeft !== null && spinsLeft > 0 && !isSpinningWheel && !spinTxPending && (
                <span className="text-[10px] font-bold text-gray-500">
                  {spinsLeft} spin{spinsLeft !== 1 ? 's' : ''} remaining
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {showMarketModal && tab === 'game' && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowMarketModal(false)}
        >
          <div className="neo-card bg-white border-2 border-black w-full max-w-sm p-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-[#E6007A] text-sm uppercase">Select Market</h2>
              <button
                type="button"
                onClick={() => setShowMarketModal(false)}
                className="neo-btn bg-white text-black text-[10px] font-extrabold px-2 py-1"
              >
                CLOSE
              </button>
            </div>
            <MarketSelector
              assetCategory={assetCategory}
              setAssetCategory={setAssetCategory}
              market={market}
              setMarket={setMarket}
              visibleMarkets={visibleMarkets}
            />
          </div>
        </div>
      )}

      {showBetModal && tab === 'game' && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowBetModal(false)}
        >
          <div className="neo-card bg-white border-2 border-black w-full max-w-sm p-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-[#E6007A] text-sm uppercase">Bet Amount</h2>
              <button
                type="button"
                onClick={() => setShowBetModal(false)}
                className="neo-btn bg-white text-black text-[10px] font-extrabold px-2 py-1"
              >
                CLOSE
              </button>
            </div>
            <BetPanel
              betAmount={betAmount}
              setBetAmount={setBetAmount}
              mainBalance={withdrawableBalance}
              flywheelBalance={freeSpinBalance}
              source={betSource}
              isLoadingBalance={isLoadingBalance}
              hasWallet={!!connectedAddress}
              roundEth={roundEth}
              openDeposit={() => setShowDeposit(true)}
            />
          </div>
        </div>
      )}

      {/* ─── Share result (win/loss) to feed ─── */}
      {lastResult && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3 w-full max-w-[420px]">
          <ShareToFarcaster
            type={lastResult.won ? 'win' : 'loss'}
            data={{
              displayName: context?.user?.displayName ?? context?.user?.username,
              pfpUrl: context?.user?.pfpUrl,
              amount: lastResult.amount,
              payout: lastResult.payout,
              multiplier: lastResult.multiplier,
              lossAmount: lastResult.amount,
            }}
            variant="text"
            size="sm"
            onClose={() => setLastResult(null)}
          />
          <button type="button" onClick={() => setLastResult(null)}
            className="neo-btn bg-[#E6007A] text-white text-xs font-bold px-2 py-1.5">
            ✕
          </button>
        </div>
      )}

      {showDeposit && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4"
          onClick={() => !depositPending && setShowDeposit(false)}
        >
          <div className="neo-card bg-white border-2 border-black w-full max-w-xs p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <h2 className="font-extrabold text-[#E6007A] text-sm uppercase">Deposit PAS</h2>
            <p className="text-[10px] text-gray-600 font-bold">Sends WND to treasury on Polkadot EVM Testnet. Balance credited after confirmation.</p>
            <p className="text-[10px] font-bold text-black">
              Wallet: <span className="text-[#E6007A] font-extrabold">{walletBalanceData ? walletBalanceEth.toFixed(6) : '···'} PAS</span>
            </p>
            <div className="flex gap-1.5">
              {([0.2, 0.5, 0.75, 1] as const).map((pct) => {
                const amt = roundEth(walletBalanceEth * pct);
                const isSelected = parseFloat(depositAmount) > 0 && Math.abs(parseFloat(depositAmount) - amt) < 0.00001;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDepositAmount(amt.toFixed(6))}
                    className={`flex-1 py-1.5 text-[10px] font-bold border-2 border-black transition
                      ${isSelected ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]' : 'bg-white text-black shadow-[2px_2px_0px_#000]'}`}
                  >
                    {pct === 1 ? 'Max' : `${pct * 100}%`}
                  </button>
                );
              })}
            </div>
            <input
              type="number"
              min="0"
              step="0.00001"
              placeholder="0"
              value={depositAmount}
              onChange={e => setDepositAmount(e.target.value)}
              className="neo-input w-full"
            />
            <button
              type="button"
              disabled={depositPending || !(parseFloat(depositAmount) > 0) || parseFloat(depositAmount) > walletBalanceEth}
              onClick={handleDeposit}
              className="neo-btn w-full bg-[#E6007A] text-white text-sm font-extrabold py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {depositPending ? 'CONFIRMING...' : `DEPOSIT ${depositAmount || '0'} PAS`}
            </button>
          </div>
        </div>
      )}

      {showWithdraw && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4"
          onClick={() => !withdrawPending && setShowWithdraw(false)}
        >
          <div className="neo-card bg-white border-2 border-black w-full max-w-xs p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <h2 className="font-extrabold text-[#E6007A] text-sm uppercase">Withdraw PAS</h2>
            <p className="text-[10px] text-gray-600 font-bold">
              Request is signed by server; you claim on-chain.
              Main withdrawable: {withdrawableBalance.toFixed(6)} PAS · Flywheel: {freeSpinBalance.toFixed(6)} PAS · Contract: {contractBalanceEth.toFixed(6)} PAS
            </p>
            {contractShortfall && (
              <div className="bg-[#E6007A]/10 border-2 border-black shadow-[2px_2px_0px_#000] px-3 py-2 text-[10px] font-bold text-black">
                We&apos;re growing - we&apos;re on it. Right now you can withdraw up to {maxWithdraw.toFixed(6)} PAS until the next cleanup. Thanks for your patience.
              </div>
            )}
            <div className="flex gap-1.5">
              {([0.25, 0.5, 0.75, 1] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setWithdrawAmount(roundEth(maxWithdraw * pct).toFixed(6))}
                  className="flex-1 neo-btn py-1.5 text-[10px] font-bold border-2 border-black bg-white text-black"
                >
                  {pct === 1 ? 'Max' : `${pct * 100}%`}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="0"
              step="0.00001"
              placeholder={maxWithdraw.toFixed(6)}
              value={withdrawAmount}
              onChange={e => setWithdrawAmount(e.target.value)}
              className="neo-input w-full"
            />
            <button
              type="button"
              disabled={withdrawPending || !(parseFloat(withdrawAmount) > 0) || parseFloat(withdrawAmount) > maxWithdraw}
              onClick={handleWithdraw}
              className="neo-btn w-full bg-[#E6007A] text-white text-sm font-extrabold py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {withdrawPending ? 'CONFIRMING...' : `WITHDRAW ${withdrawAmount || '0'} PAS`}
            </button>
          </div>
        </div>
      )}

      {showDisconnectModal && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowDisconnectModal(false)}
        >
          <div className="neo-card bg-white border-2 border-black w-full max-w-xs p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <h2 className="font-extrabold text-[#E6007A] text-sm uppercase">Disconnect Wallet</h2>
            <p className="text-[11px] text-gray-700 font-bold">
              Connected as <span className="text-black">{connectedAddress ? short(connectedAddress) : ''}</span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                className="neo-btn flex-1 bg-white text-black text-[11px] font-extrabold py-2"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  disconnect();
                  setShowDisconnectModal(false);
                }}
                className="neo-btn flex-1 bg-[#E6007A] text-white text-[11px] font-extrabold py-2"
              >
                DISCONNECT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB CONTENT ═══════════════ */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden pb-20 sm:pb-24">

        {/* ── ARENA TAB (Quick Prediction) ── */}
        {tab === 'arena' && (
          <div className="flex-1 min-h-0 relative">
            <PredictionArena userAddress={connectedAddress} />
          </div>
        )}

        {/* ── GAME TAB ── */}
        {tab === 'game' && (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Market closed countdown (equity / metals / commodities) */}
            {!isMarketOpen(market) && (
              <div className="shrink-0 bg-amber-100 border-b-2 border-amber-400 px-3 py-2 text-center">
                <p className="text-[11px] font-bold text-amber-900">
                  Market closed · {getMarketOpenCountdownForMarket(market)}
                </p>
                <p className="text-[10px] text-amber-800 mt-0.5">
                  {getMarketHoursLabel(market)}
                </p>
              </div>
            )}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
            <div className="flex-1 min-h-0 flex flex-col md:basis-2/3 md:max-w-[66.6667%]">
              <ChartArea
                betAmount={betAmount}
                userAddress={connectedAddress}
                onToast={showToast}
                onResult={(r: ShareResult) => setLastResult(r)}
              />
            </div>
            <aside className="hidden md:flex md:basis-1/3 md:max-w-[33.3333%] md:min-w-[280px] flex-col border-l-4 border-black bg-white p-2 gap-2">
              <MarketSelector
                assetCategory={assetCategory}
                setAssetCategory={setAssetCategory}
                market={market}
                setMarket={setMarket}
                visibleMarkets={visibleMarkets}
              />
              {/* Bet source selector (Main vs Flywheel) */}
              <div className="shrink-0 px-1 pb-1">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wide">
                    Play from
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBetSource('main');
                        if (withdrawableBalance > 0) {
                          setBetAmount(roundEth(withdrawableBalance).toFixed(5));
                        }
                      }}
                      className={`neo-btn px-2 py-1 text-[10px] font-extrabold border-2 border-black ${
                        betSource === 'main'
                          ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
                          : 'bg-white text-black'
                      }`}
                    >
                      Main ({withdrawableBalance.toFixed(3)} PAS)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBetSource('flywheel');
                        if (freeSpinBalance > 0) {
                          setBetAmount(roundEth(freeSpinBalance).toFixed(5));
                        }
                      }}
                      className={`neo-btn px-2 py-1 text-[10px] font-extrabold border-2 border-black ${
                        betSource === 'flywheel'
                          ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
                          : 'bg-white text-black'
                      }`}
                    >
                      Flywheel ({freeSpinBalance.toFixed(3)} PAS)
                    </button>
                  </div>
                </div>
              </div>
              <div className="shrink-0">
                <BetPanel
                  betAmount={betAmount}
                  setBetAmount={setBetAmount}
                  mainBalance={withdrawableBalance}
                  flywheelBalance={freeSpinBalance}
                  source={betSource}
                  isLoadingBalance={isLoadingBalance}
                  hasWallet={!!connectedAddress}
                  roundEth={roundEth}
                  openDeposit={() => setShowDeposit(true)}
                />
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-1">
                <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000]">
                  <div className="px-2.5 py-2 border-b-2 border-black bg-[#E6007A]">
                    <h3 className="text-[13px] font-extrabold text-white uppercase tracking-wider">
                      Latest 10 History
                    </h3>
                  </div>
                  <div className="p-2">
                    {latestTenHistory.length === 0 ? (
                      <p className="text-[14px] text-gray-500 font-bold uppercase text-center py-3">No trades yet</p>
                    ) : (
                      <table className="w-full border-2 border-black text-[13px]">
                        <thead>
                          <tr className="bg-[#E6007A]/10 border-b-2 border-black">
                            <th className="text-left font-extrabold uppercase text-black px-2 py-2">Result</th>
                            <th className="text-right font-extrabold uppercase text-black px-2 py-2">Amount</th>
                            <th className="text-right font-extrabold uppercase text-black px-2 py-2">P/L</th>
                          </tr>
                        </thead>
                        <tbody>
                          {latestTenHistory.map((h) => (
                            <tr key={h.betId} className="border-b border-black/20 last:border-b-0">
                              <td className={`px-2 py-2.5 font-extrabold uppercase ${h.won ? 'text-[#E6007A]' : 'text-black'}`}>
                                {h.won ? 'Win' : 'Loss'}
                              </td>
                              <td className="px-2 py-2.5 text-right font-bold text-black">{h.amount.toFixed(4)} PAS</td>
                              <td className={`px-2 py-2.5 text-right font-extrabold ${h.won ? 'text-[#E6007A]' : 'text-black'}`}>
                                {h.won ? `+${h.payout.toFixed(4)}` : `-${h.amount.toFixed(4)}`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            </aside>
            </div>
          </div>
        )}

        {/* ── RANKS TAB ── */}
        {tab === 'ranks' && (
          <div className="flex-1 overflow-y-auto bg-white px-3 py-3">
            <div className="w-full md:w-1/2 md:min-w-[520px] md:max-w-[720px] mx-auto">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-extrabold text-[#E6007A] text-base uppercase">Global Leaderboard</h2>
                <span className="neo-badge bg-white text-[#E6007A] text-[11px] font-bold px-2 py-0.5">
                  TOP VOLUME PLAYERS
                </span>
              </div>
              <p className="text-[11px] text-gray-600 font-bold mb-2">
                Ranked by total amount bet. <span className="text-[#E6007A] font-extrabold">Top 10 players</span> share a $50 prize pot based on total volume bet.
              </p>

              {loadingLeaders ? (
                <div className="flex items-center justify-center py-10">
                  <span className="neo-btn bg-[#E6007A] text-white text-xs font-bold px-4 py-2 animate-pulse pointer-events-none">
                    LOADING...
                  </span>
                </div>
              ) : leaders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2">
                  <span className="text-3xl">🏆</span>
                  <span className="text-gray-500 font-bold text-xs uppercase">No winners yet. Be the first!</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {leaders.map((l) => {
                    const isMe = connectedAddress && l.address.toLowerCase() === connectedAddress.toLowerCase();
                    let rankBg = 'bg-[#E6007A]';
                    let rankColor = 'text-white';
                    if (l.rank === 1) { rankBg = 'bg-[#E6007A]'; rankColor = 'text-white'; }
                    else if (l.rank === 2) { rankBg = 'bg-[#C0C0C0]'; rankColor = 'text-black'; }
                    else if (l.rank === 3) { rankBg = 'bg-[#CD7F32]'; rankColor = 'text-black'; }
                    const name = l.displayName || l.username || short(l.address);
                    const wlLabel = `${l.wins}/${l.losses} W/L`;

                    return (
                      <div key={l.address}
                        className={`border-3 border-black shadow-[3px_3px_0px_#000] px-3 py-2.5 ${isMe ? 'bg-white ring-2 ring-[#E6007A]' : 'bg-white'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                          <div className={`neo-badge ${rankBg} ${rankColor} text-xs font-extrabold w-8 h-8 flex items-center justify-center flex-shrink-0`}>
                            {l.rank <= 3 ? ['🥇', '🥈', '🥉'][l.rank - 1] : `#${l.rank}`}
                          </div>
                          {l.pfpUrl && (
                            <img src={l.pfpUrl} alt="" className="w-9 h-9 rounded-full border-2 border-black flex-shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-black text-[13px] font-extrabold truncate">{name}</span>
                              {isMe && <span className="neo-badge bg-[#E6007A] text-white text-[10px] font-bold px-1 py-0">YOU</span>}
                              {l.prizeEligible && (
                                <span className="neo-badge bg-[#E6007A] text-white text-[10px] font-bold px-1 py-0">
                                  TOP 10 PRIZE
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-gray-500 text-[11px] font-bold">Dep: {l.totalDeposited.toFixed(4)}</span>
                              <span className="text-gray-500 text-[11px] font-bold">Bet: {l.totalBetted.toFixed(4)}</span>
                              <span className="text-gray-500 text-[11px] font-bold">Trades: {l.totalBets}</span>
                              <span className="text-[#E6007A] text-[11px] font-bold">{l.winRate.toFixed(0)}% win</span>
                              <span className="text-[#E6007A] text-[11px] font-bold">{wlLabel}</span>
                              <span className="text-[#E6007A] text-[11px] font-bold">Best: {l.biggestWin.toFixed(4)}</span>
                            </div>
                          </div>
                          <div className="text-left sm:text-right flex-shrink-0">
                            <span className="text-[#E6007A] text-sm font-extrabold">{l.totalWinnings.toFixed(6)}</span>
                            <div className="text-[11px] text-gray-500 font-bold">PAS WON</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── HISTORY TAB ── */}
        {tab === 'history' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="w-full md:w-1/2 md:min-w-[520px] md:max-w-[720px] mx-auto flex flex-col min-h-0 flex-1">
              <div className="shrink-0 px-3 py-2 flex items-center justify-between border-b-2 border-black/20">
                <h2 className="font-extrabold text-[#E6007A] text-base uppercase">Trade History</h2>
                {historyTotal > 0 && (
                  <span className="text-[12px] font-bold text-gray-500">
                    <AnimatedValue value={historyTotal} decimals={0} /> total
                  </span>
                )}
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-3">
                {!connectedAddress ? (
                  <div className="flex flex-col items-center justify-center py-10 gap-2">
                    <span className="text-gray-500 font-bold text-xs uppercase">Connect wallet to see history</span>
                  </div>
                ) : historyLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <span className="neo-btn bg-[#E6007A] text-white text-xs font-bold px-4 py-2 animate-pulse pointer-events-none">
                      LOADING...
                    </span>
                  </div>
              ) : historyList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2">
                  <span className="text-3xl">📜</span>
                  <span className="text-gray-500 font-bold text-xs uppercase">No trades yet</span>
                </div>
              ) : (
                <div className="border-2 border-black shadow-[3px_3px_0px_#000] overflow-x-auto">
                  <table className="w-full min-w-[360px] text-[12px]">
                    <thead>
                      <tr className="bg-[#f0fdf4] border-b-2 border-black">
                        <th className="text-left font-extrabold uppercase text-black px-3 py-2">Result</th>
                        <th className="text-right font-extrabold uppercase text-black px-3 py-2">Bet</th>
                        <th className="text-right font-extrabold uppercase text-black px-3 py-2">P/L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyList.map((h) => (
                        <tr
                          key={h.betId}
                          className={`border-b border-black/20 last:border-b-0 ${h.won ? 'bg-[#f0fdf4]' : 'bg-[#fef2f2]'}`}
                        >
                          <td className="px-3 py-2">
                            <span
                              className={`neo-badge text-[11px] font-extrabold px-2 py-0.5 ${
                                h.won ? 'bg-[#22c55e] text-white border border-[#14532d]' : 'bg-[#ef4444] text-white border border-[#7f1d1d]'
                              }`}
                            >
                              {h.won ? 'WIN' : 'LOSS'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-black">
                            <AnimatedValue value={h.amount} decimals={6} /> × {h.multiplier.toFixed(1)}x
                          </td>
                          <td className={`px-3 py-2 text-right font-extrabold ${h.won ? 'text-[#16a34a]' : 'text-[#dc2626]'}`}>
                            {h.won ? '+' : '-'}
                            <AnimatedValue value={h.won ? h.payout : h.amount} decimals={6} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
              {/* Pagination */}
              {connectedAddress && historyTotal > 0 && !historyLoading && (
                <div className="shrink-0 border-t-4 border-black bg-white px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setHistoryPage(p => Math.max(0, p - 1))}
                    disabled={historyPage === 0}
                    className="neo-btn bg-white text-[#E6007A] text-[12px] font-bold px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    ← PREV
                  </button>
                  <span className="text-[12px] font-bold text-[#E6007A] shrink-0 order-first w-full text-center sm:order-none sm:w-auto">
                    Page {historyPage + 1} of {Math.max(1, Math.ceil(historyTotal / HISTORY_PAGE_SIZE))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHistoryPage(p => p + 1)}
                    disabled={(historyPage + 1) * HISTORY_PAGE_SIZE >= historyTotal}
                    className="neo-btn bg-white text-[#E6007A] text-[12px] font-bold px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    NEXT →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── PROFILE TAB (deposits & withdrawals with tx links) ── */}
        {tab === 'profile' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="w-full md:w-1/2 md:min-w-[520px] md:max-w-[720px] mx-auto flex flex-col min-h-0 flex-1">
              <div className="shrink-0 px-3 py-2">
                <h2 className="font-extrabold text-[#E6007A] text-base uppercase">Profile</h2>
                <p className="text-[11px] text-gray-500 font-bold mt-0.5">Deposits & withdrawals · click tx for Blockscout</p>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
                {!connectedAddress ? (
                  <div className="flex flex-col items-center justify-center py-10 gap-2">
                    <span className="text-gray-500 font-bold text-xs uppercase">Connect wallet to see profile</span>
                  </div>
                ) : profileLoading ? (
                  <div className="flex justify-center py-10">
                    <span className="neo-btn bg-[#E6007A] text-white text-xs font-bold px-4 py-2 animate-pulse pointer-events-none">LOADING PULSE...</span>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3 className="text-[12px] font-bold text-gray-500 uppercase tracking-wide mb-2">Deposits ({profileStats?.deposits?.length ?? 0})</h3>
                      {!profileStats?.deposits?.length ? (
                        <p className="text-gray-500 text-[12px] font-bold">No deposits yet</p>
                      ) : (
                        <div className="space-y-1.5">
                          {profileStats.deposits.map((d) => (
                            <div key={d.txHash} className="flex items-center justify-between gap-2 bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                              <span className="text-[#E6007A] text-[12px] font-bold">+{d.amount.toFixed(6)} PAS</span>
                              <a href={BASESCAN_TX_URL(d.txHash)} target="_blank" rel="noopener noreferrer" className="text-[12px] font-bold text-[#E6007A] underline truncate max-w-[110px] sm:max-w-[140px]">
                                {d.txHash.slice(0, 10)}…{d.txHash.slice(-8)}
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-[12px] font-bold text-gray-500 uppercase tracking-wide mb-2">Withdrawals ({profileStats?.withdrawals?.length ?? 0}) · Total: {profileStats?.totalWithdrawn?.toFixed(6) ?? '0'} PAS</h3>
                      {!profileStats?.withdrawals?.length ? (
                        <p className="text-gray-500 text-[12px] font-bold">No withdrawals yet</p>
                      ) : (
                        <div className="space-y-1.5">
                          {profileStats.withdrawals.map((w, i) => (
                            <div key={`${w.nonce}-${i}`} className="flex items-center justify-between gap-2 bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                              <span className="text-[#E6007A] text-[12px] font-bold">−{w.amount.toFixed(6)} PAS</span>
                              <span className={`text-[11px] font-bold px-2 py-0.5 ${w.status === 'confirmed' ? 'bg-[#E6007A] text-white' : w.status === 'failed' ? 'bg-black text-white' : 'bg-white text-[#E6007A]'}`}>
                                {w.status === 'pending' ? 'PENDING' : w.status === 'failed' ? 'FAILED' : 'CONFIRMED'}
                              </span>
                              {w.txHash ? (
                                <a href={BASESCAN_TX_URL(w.txHash)} target="_blank" rel="noopener noreferrer" className="text-[12px] font-bold text-[#E6007A] underline truncate max-w-[96px] sm:max-w-[120px]">
                                  {w.txHash.slice(0, 8)}…{w.txHash.slice(-6)}
                                </a>
                              ) : (
                                <span className="text-[11px] text-gray-500">—</span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="pt-2">
                      <h3 className="text-[12px] font-bold text-gray-500 uppercase tracking-wide mb-2">Protocol & Stats</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Protocol TVL</p>
                          <p className="text-[18px] leading-tight font-extrabold text-[#E6007A] mt-0.5">
                            <AnimatedValue value={tvl} decimals={6} suffix=" PAS" />
                          </p>
                        </div>
                        {connectedAddress && userStats && (
                          <>
                            <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Deposited</p>
                              <p className="text-[16px] leading-tight font-extrabold text-black mt-0.5">
                                <AnimatedValue value={userStats.totalDeposited} decimals={4} suffix=" PAS" />
                              </p>
                            </div>
                            <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Win Rate</p>
                              <p className="text-[16px] leading-tight font-extrabold text-[#E6007A] mt-0.5">
                                <AnimatedValue value={userStats.winRate} decimals={1} suffix="%" />
                              </p>
                            </div>
                            <div className="bg-white border-2 border-black shadow-[3px_3px_0px_#000] px-3 py-2">
                              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Total Trades</p>
                              <p className="text-[16px] leading-tight font-extrabold text-black mt-0.5">
                                <AnimatedValue value={userStats.totalTrades} decimals={0} />
                              </p>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════ FLOATING TABS ═══════════════ */}
      <nav className="fixed left-1/2 -translate-x-1/2 bottom-4 z-40 max-w-[calc(100vw-16px)]">
        <div className="flex items-center gap-1.5 sm:gap-2 bg-white/95 border-2 border-black rounded-full px-2 py-2 shadow-[4px_4px_0px_#000] backdrop-blur">
          {tab === 'game' && (
            <>
              <QuickActionBtn
                active={showMarketModal}
                label="MARKETS"
                className="md:hidden"
                onClick={() => {
                  setShowBetModal(false);
                  setShowMarketModal((prev) => !prev);
                }}
              />
              <QuickActionBtn
                active={showBetModal}
                label="BET"
                className="md:hidden"
                onClick={() => {
                  setShowMarketModal(false);
                  setShowBetModal((prev) => !prev);
                }}
              />
            </>
          )}
          <TabBtn active={tab === 'game'} icon="🎮" onClick={() => setTab('game')} />
          <TabBtn active={tab === 'arena'} icon="🎯" onClick={() => setTab('arena')} />
          <TabBtn active={tab === 'ranks'} icon="🏆" onClick={() => setTab('ranks')} />
          <TabBtn active={tab === 'history'} icon="📜" onClick={() => setTab('history')} />
          <TabBtn active={tab === 'profile'} icon="👤" onClick={() => setTab('profile')} />
        </div>
      </nav>

      <style jsx global>{`
        .spin-wheel-blur {
          animation: spin-wheel-blur 5s;
        }
        @keyframes spin-wheel-blur {
          0% {
            filter: blur(1.2px);
          }
          80% {
            filter: blur(1.2px);
          }
          100% {
            filter: blur(0);
          }
        }
      `}</style>

    </div>
  );
}

function QuickActionBtn({
  active,
  label,
  onClick,
  className = '',
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 px-3 rounded-full flex items-center justify-center border-2 border-black transition-all text-[10px] font-extrabold tracking-wide ${className}
        ${active
          ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
          : 'bg-white text-[#E6007A] hover:bg-[#E6007A]/10 active:bg-[#E6007A]/20'}`}
    >
      {label}
    </button>
  );
}

function TabBtn({ active, icon, onClick }: { active: boolean; icon: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`w-11 h-11 rounded-full flex items-center justify-center border-2 border-black transition-all
        ${active
          ? 'bg-[#E6007A] text-white shadow-[2px_2px_0px_#000]'
          : 'bg-white text-[#E6007A] hover:bg-[#E6007A]/10 active:bg-[#E6007A]/20'}`}>
      <span className="text-lg leading-none">{icon}</span>
    </button>
  );
}

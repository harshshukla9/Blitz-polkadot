'use client';

import { useState } from 'react';
import { useFrame } from '@/components/farcaster-provider';
import { appPageUrl, shareProfilePayload, shareWinPayload, shareLossPayload } from '@/lib/share';

export type ShareType = 'app' | 'profile' | 'win' | 'loss';

export interface ShareData {
  // Common
  displayName?: string | null;
  pfpUrl?: string | null;

  // app – no extra fields

  // profile
  totalDeposited?: number;
  totalBetted?: number;
  wins?: number;
  losses?: number;
  totalTrades?: number;
  winRate?: number;

  // win
  amount?: number;
  multiplier?: number;
  payout?: number;

  // loss
  lossAmount?: number;
}

interface ShareToFarcasterProps {
  type: ShareType;
  data: ShareData;
  className?: string;
  variant?: 'button' | 'icon' | 'text';
  size?: 'sm' | 'md' | 'lg';
  onClose?: () => void;
}

function getBaseUrl(): string {
  return typeof window !== 'undefined' ? window.location.origin : '';
}

function generateCastText(type: ShareType, data: ShareData): string {
  switch (type) {
    case 'app':
      return `Box trading on Base Sepolia — tap boxes, win ETH. Try TradeBlitz! 🚀

#TradeBlitz #BaseSepolia #Farcaster`;

    case 'profile':
      return `My TradeBlitz stats: ${(data.winRate ?? 0).toFixed(0)}% win rate, ${data.totalTrades ?? 0} trades. Box trading on Base Sepolia.

#TradeBlitz #BaseSepolia #Farcaster`;

    case 'win':
      return `I won ${(data.payout ?? data.amount ?? 0).toFixed(4)} ETH on TradeBlitz! Box trading on Base Sepolia. 🏆

#TradeBlitz #BaseSepolia #Farcaster`;

    case 'loss':
      return `Took an L on TradeBlitz — back for more. Box trading on Base Sepolia. 📉

#TradeBlitz #BaseSepolia #Farcaster`;

    default:
      return `Box trading on Base Sepolia. Try TradeBlitz!

#TradeBlitz #BaseSepolia`;
  }
}

function getCastPayload(type: ShareType, data: ShareData): { text: string; embeds: string[] } {
  const base = getBaseUrl();
  const appLink = appPageUrl(base);

  switch (type) {
    case 'app':
      return {
        text: generateCastText(type, data),
        embeds: [appLink],
      };
    case 'profile': {
      const payload = shareProfilePayload(base, {
        name: data.displayName,
        img: data.pfpUrl,
        totalDeposited: data.totalDeposited ?? 0,
        totalBetted: data.totalBetted ?? 0,
        wins: data.wins ?? 0,
        losses: data.losses ?? 0,
        winRate: data.winRate ?? 0,
        totalTrades: data.totalTrades ?? 0,
      });
      return { text: payload.text, embeds: payload.embeds };
    }
    case 'win': {
      const payload = shareWinPayload(base, {
        amount: data.payout ?? data.amount ?? 0,
        multiplier: data.multiplier,
        name: data.displayName,
        img: data.pfpUrl,
      });
      return { text: payload.text, embeds: payload.embeds };
    }
    case 'loss': {
      const payload = shareLossPayload(base, {
        amount: data.lossAmount ?? data.amount ?? 0,
        name: data.displayName,
        img: data.pfpUrl,
      });
      return { text: payload.text, embeds: payload.embeds };
    }
    default:
      return { text: generateCastText('app', data), embeds: [appLink] };
  }
}

export function ShareToFarcaster({
  type,
  data,
  className = '',
  variant = 'button',
  size = 'md',
  onClose,
}: ShareToFarcasterProps) {
  const { actions } = useFrame();
  const [isSharing, setIsSharing] = useState(false);
  const [showCopied, setShowCopied] = useState(false);

  const handleShare = async () => {
    const payload = getCastPayload(type, data);

    if (!actions?.composeCast) {
      const encodedText = encodeURIComponent(payload.text);
      const embedsParam = payload.embeds.map((e) => `embeds[]=${encodeURIComponent(e)}`).join('&');
      const warpcastUrl = `https://warpcast.com/~/compose?text=${encodedText}&${embedsParam}`;
      window.open(warpcastUrl, '_blank', 'noopener,noreferrer');
      onClose?.();
      return;
    }

    setIsSharing(true);
    try {
      await actions.composeCast({
        text: payload.text,
        embeds: payload.embeds.length > 0 ? ([payload.embeds[0]] as [string]) : undefined,
      });
      onClose?.();
    } catch (error) {
      console.error('Failed to share cast:', error);
      const encodedText = encodeURIComponent(payload.text);
      const embedsParam = payload.embeds.map((e) => `embeds[]=${encodeURIComponent(e)}`).join('&');
      window.open(`https://warpcast.com/~/compose?text=${encodedText}&${embedsParam}`, '_blank', 'noopener,noreferrer');
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(generateCastText(type, data));
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2.5 text-sm gap-2',
    lg: 'px-5 py-3 text-base gap-2.5',
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const FarcasterIcon = ({ className }: { className: string }) => (
    <svg className={className} viewBox="0 0 1000 1000" fill="currentColor">
      <path d="M257.778 155.556H742.222V844.444H671.111V528.889H670.414C662.554 441.677 589.258 373.333 500 373.333C410.742 373.333 337.446 441.677 329.586 528.889H328.889V844.444H257.778V155.556Z" />
      <path d="M128.889 253.333L157.778 351.111H182.222V746.667C169.949 746.667 160 756.616 160 768.889V795.556H155.556C143.283 795.556 133.333 805.505 133.333 817.778V844.444H382.222V817.778C382.222 805.505 372.273 795.556 360 795.556H355.556V768.889C355.556 756.616 345.606 746.667 333.333 746.667H306.667V253.333H128.889Z" />
      <path d="M675.556 746.667C663.283 746.667 653.333 756.616 653.333 768.889V795.556H648.889C636.616 795.556 626.667 805.505 626.667 817.778V844.444H875.556V817.778C875.556 805.505 865.606 795.556 853.333 795.556H848.889V768.889C848.889 756.616 838.94 746.667 826.667 746.667V351.111H851.111L880 253.333H702.222V746.667H675.556Z" />
    </svg>
  );

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleShare}
        disabled={isSharing}
        className={`p-2 rounded-lg hover:bg-[#0000ff]/10 transition-colors disabled:opacity-50 border-2 border-black ${className}`}
        title="Share to Farcaster"
      >
        {isSharing ? (
          <svg className={`animate-spin ${iconSizes[size]} text-[#0000ff]`} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        ) : (
          <FarcasterIcon className={`${iconSizes[size]} text-[#0000ff]`} />
        )}
      </button>
    );
  }

  if (variant === 'text') {
    return (
      <button
        type="button"
        onClick={handleShare}
        disabled={isSharing}
        className={`text-[#0000ff] hover:text-[#0000ff]/80 font-bold transition-colors flex items-center disabled:opacity-50 ${sizeClasses[size]} ${className}`}
      >
        <FarcasterIcon className={iconSizes[size]} />
        <span>{isSharing ? 'Sharing...' : 'Share'}</span>
      </button>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleShare}
        disabled={isSharing}
        className={`flex-1 flex items-center justify-center rounded-none font-bold transition-all border-2 border-black shadow-[3px_3px_0px_#000] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] bg-[#0000ff] hover:bg-[#0000ff]/90 text-white disabled:opacity-70 ${sizeClasses[size]} ${className}`}
      >
        {isSharing ? (
          <>
            <svg className={`animate-spin ${iconSizes[size]}`} viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>Sharing...</span>
          </>
        ) : (
          <>
            <FarcasterIcon className={iconSizes[size]} />
            <span>Share to Farcaster</span>
          </>
        )}
      </button>
      <button
        type="button"
        onClick={handleCopyText}
        className={`px-3 rounded-none border-2 border-black bg-white hover:bg-gray-100 transition-colors ${showCopied ? 'border-[#0000ff] text-[#0000ff]' : 'text-gray-600'}`}
        title="Copy share text"
      >
        {showCopied ? (
          <svg className={iconSizes[size]} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className={iconSizes[size]} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        )}
      </button>
    </div>
  );
}

export function QuickShareButton({
  type,
  data,
  className = '',
}: {
  type: ShareType;
  data: ShareData;
  className?: string;
}) {
  return (
    <ShareToFarcaster
      type={type}
      data={data}
      variant="icon"
      size="sm"
      className={className}
    />
  );
}

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: ShareType;
  data: ShareData;
}

export function ShareModal({ isOpen, onClose, type, data }: ShareModalProps) {
  const { actions } = useFrame();
  const [isSharing, setIsSharing] = useState(false);

  if (!isOpen) return null;

  const castText = generateCastText(type, data);
  const payload = getCastPayload(type, data);

  const handleShare = async () => {
    if (!actions?.composeCast) {
      const encodedText = encodeURIComponent(payload.text);
      const embedsParam = payload.embeds.map((e) => `embeds[]=${encodeURIComponent(e)}`).join('&');
      window.open(`https://warpcast.com/~/compose?text=${encodedText}&${embedsParam}`, '_blank', 'noopener,noreferrer');
      onClose();
      return;
    }
    setIsSharing(true);
    try {
      await actions.composeCast({
        text: payload.text,
        embeds: payload.embeds.length > 0 ? ([payload.embeds[0]] as [string]) : undefined,
      });
      onClose();
    } catch (error) {
      console.error('Failed to share cast:', error);
    } finally {
      setIsSharing(false);
    }
  };

  const getTypeEmoji = () => {
    switch (type) {
      case 'app': return '🚀';
      case 'profile': return '📊';
      case 'win': return '🏆';
      case 'loss': return '📉';
      default: return '📢';
    }
  };

  const getTypeTitle = () => {
    switch (type) {
      case 'app': return 'Share TradeBlitz';
      case 'profile': return 'Share your stats';
      case 'win': return 'Share your win!';
      case 'loss': return 'Share';
      default: return 'Share';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#ffffff] rounded-none border-4 border-black shadow-[8px_8px_0px_#000] p-6 max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-extrabold text-black flex items-center gap-2">
            <span>{getTypeEmoji()}</span>
            {getTypeTitle()}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-none border-2 border-black bg-white hover:bg-gray-100"
          >
            <span className="text-black font-bold">✕</span>
          </button>
        </div>

        <div className="bg-white rounded-none border-2 border-black p-4 mb-5">
          <div className="flex items-center gap-3 mb-3">
            {data.pfpUrl && (
              <img src={data.pfpUrl} alt="" className="w-10 h-10 rounded-full border-2 border-[#0000ff]" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[#0000ff] font-bold text-sm">
                {type === 'profile' && `${data.winRate?.toFixed(0)}% win · ${data.totalTrades ?? 0} trades`}
                {type === 'win' && `+${(data.payout ?? data.amount ?? 0).toFixed(4)} ETH`}
                {type === 'loss' && `-${(data.lossAmount ?? data.amount ?? 0).toFixed(4)} ETH`}
                {type === 'app' && 'Box trading on Base Sepolia'}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-5">
          <label className="block text-gray-700 font-bold text-sm mb-2">Cast preview:</label>
          <div className="bg-gray-100 rounded-none border-2 border-black p-4 max-h-32 overflow-y-auto">
            <p className="text-gray-800 text-sm whitespace-pre-wrap leading-relaxed">{castText}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-white border-2 border-black text-black px-4 py-3 rounded-none font-bold shadow-[3px_3px_0px_#000] hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={isSharing}
            className="flex-1 bg-[#0000ff] border-2 border-black text-white px-4 py-3 rounded-none font-bold shadow-[3px_3px_0px_#000] flex items-center justify-center gap-2 disabled:opacity-70 active:shadow-none active:translate-x-[1px] active:translate-y-[1px]"
          >
            {isSharing ? (
              <>
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Sharing...
              </>
            ) : (
              <>Share cast</>
            )}
          </button>
        </div>

        <p className="text-center text-gray-500 text-xs mt-4">
          Share with the Farcaster community. App link included in cast.
        </p>
      </div>
    </div>
  );
}

export function ShareCard({
  type,
  data,
  title,
  subtitle,
}: {
  type: ShareType;
  data: ShareData;
  title?: string;
  subtitle?: string;
}) {
  const defaultTitles: Record<ShareType, string> = {
    app: 'Share TradeBlitz',
    profile: 'Share your stats',
    win: 'Share your win!',
    loss: 'Share',
  };

  const defaultSubtitles: Record<ShareType, string> = {
    app: 'Invite others to play',
    profile: 'Show your win rate and trades',
    win: 'Celebrate your win',
    loss: 'Share your result',
  };

  return (
    <div className="bg-white rounded-none border-2 border-black p-4 shadow-[4px_4px_0px_#000]">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-[#0000ff] text-white flex items-center justify-center flex-shrink-0 border-2 border-black text-lg">
          {type === 'app' ? '🚀' : type === 'profile' ? '📊' : type === 'win' ? '🏆' : '📉'}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-[#0000ff]">{title ?? defaultTitles[type]}</h4>
          <p className="text-sm text-gray-400">{subtitle ?? defaultSubtitles[type]}</p>
        </div>
      </div>
      <ShareToFarcaster type={type} data={data} />
    </div>
  );
}

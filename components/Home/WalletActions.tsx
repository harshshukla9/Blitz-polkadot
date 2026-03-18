'use client'

import { useAccount, useDisconnect, useSwitchChain } from 'wagmi'
import { useAppKit } from '@reown/appkit/react'
import { useState, useEffect } from 'react'
import { polkadotTestnet } from '@/config/chains'

export function WalletActions() {
  const { address, chainId } = useAccount()
  const { disconnect } = useDisconnect()
  const { open } = useAppKit()
  const { switchChainAsync, isPending: isSwitchingChain } = useSwitchChain()
  const connectedAddress = address ?? null
  const [showDisconnectModal, setShowDisconnectModal] = useState(false)
  const isWrongNetwork = !!connectedAddress && chainId != null && chainId !== polkadotTestnet.id

  const shortenAddress = (addr?: string) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSwitchNetwork = async () => {
    try {
      await switchChainAsync({ chainId: polkadotTestnet.id })
      return
    } catch {}

    const provider = (window as Window & {
      ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> }
    }).ethereum

    if (!provider) return

    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${polkadotTestnet.id.toString(16)}` }],
      })
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? (err as { code?: number }).code : undefined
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
            })
      }
    }
  }

  if (!mounted) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-center text-white">Quizmania</h1>
        <button
          type="button"
          className="bg-white text-black w-full rounded-lg p-2 text-sm font-medium"
          disabled
        >
          Loading...
        </button>
      </div>
    )
  }

  if (connectedAddress) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-center text-white">Quizmania</h1>
        <div
          className={`w-full flex items-center justify-center gap-2 border-2 border-black rounded-md px-2 py-1 text-xs font-bold uppercase ${
            isWrongNetwork ? 'bg-white text-black' : 'bg-[#dcfce7] text-[#166534]'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${isWrongNetwork ? 'bg-black' : 'bg-[#16a34a]'}`} />
          {isWrongNetwork ? 'Wrong Network' : 'Live on Polkadot'}
        </div>
        <div className="border border-[#333] rounded-xl p-3 space-y-2">
          <p className="text-xs text-gray-300 text-center">
            <span className="bg-white text-black font-mono rounded-md px-2 py-1.5">
              {shortenAddress(connectedAddress)}
            </span>
          </p>
          <button
            type="button"
            className="bg-red-500 hover:bg-red-600 text-white w-full rounded-lg p-2 text-sm font-medium active:scale-95 transition"
            onClick={() => setShowDisconnectModal(true)}
          >
            Disconnect Wallet
          </button>
          {isWrongNetwork && (
            <button
              type="button"
              className="bg-white text-[#E6007A] border-2 border-black w-full rounded-lg p-2 text-sm font-bold active:scale-95 transition disabled:opacity-60"
              onClick={handleSwitchNetwork}
              disabled={isSwitchingChain}
            >
              {isSwitchingChain ? 'Switching...' : 'Switch to Polkadot'}
            </button>
          )}
        </div>
        {showDisconnectModal && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setShowDisconnectModal(false)}>
            <div className="w-full max-w-xs bg-white border-2 border-black rounded-lg shadow-[4px_4px_0px_#000] p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-extrabold text-[#E6007A] uppercase">Disconnect Wallet</h3>
              <p className="text-xs text-black font-semibold">Do you want to disconnect this wallet?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 bg-white border-2 border-black text-black rounded-lg p-2 text-sm font-bold"
                  onClick={() => setShowDisconnectModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="flex-1 bg-[#E6007A] border-2 border-black text-white rounded-lg p-2 text-sm font-bold"
                  onClick={() => {
                    disconnect()
                    setShowDisconnectModal(false)
                  }}
                >
                  Disconnect
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold text-center text-white">Quizmania</h1>
      <div className="w-full flex items-center justify-center gap-2 border-2 border-black rounded-md px-2 py-1 text-xs font-bold uppercase bg-white text-[#991b1b]">
        <span className="w-2 h-2 rounded-full bg-[#dc2626]" />
        Wallet Disconnected
      </div>
      <button
        type="button"
        className="bg-white text-black w-full rounded-lg p-2 text-sm font-medium active:scale-95 transition"
        onClick={() => open({ view: 'Connect' })}
      >
        Connect Wallet
      </button>
    </div>
  )
}

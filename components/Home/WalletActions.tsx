'use client'

import { useAccount, useDisconnect, useSwitchChain } from 'wagmi'
import { usePrivy, useWallets } from '@privy-io/react-auth'
import { useState, useEffect } from 'react'
import { baseSepolia } from '@/config/chains'

export function WalletActions() {
  const { address, chainId } = useAccount()
  const { disconnect } = useDisconnect()
  const { switchChain, isPending: isSwitchingChain } = useSwitchChain()
  const { login, logout, ready: privyReady, authenticated } = usePrivy()
  const { wallets } = useWallets()
  const externalWallet = wallets.find((w) => w.walletClientType !== 'privy')
  const connectedAddress = address ?? externalWallet?.address ?? null
  const [providerChainId, setProviderChainId] = useState<number | null>(null)
  const [showDisconnectModal, setShowDisconnectModal] = useState(false)
  const currentChainId = chainId ?? providerChainId ?? null
  const isWrongNetwork = !!connectedAddress && currentChainId != null && currentChainId !== baseSepolia.id

  const shortenAddress = (addr?: string) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    let cleanup: (() => void) | undefined
    const syncProviderChain = async () => {
      try {
        const provider = await externalWallet?.getEthereumProvider?.()
        if (!provider) {
          setProviderChainId(null)
          return
        }
        const chainHex = await provider.request({ method: 'eth_chainId' }) as string
        setProviderChainId(parseInt(chainHex, 16))
        const onChainChanged = (...args: unknown[]) => {
          const next = args[0]
          if (typeof next === 'string') setProviderChainId(parseInt(next, 16))
        }
        provider.on?.('chainChanged', onChainChanged as (...args: unknown[]) => void)
        cleanup = () => provider.removeListener?.('chainChanged', onChainChanged as (...args: unknown[]) => void)
      } catch {
        setProviderChainId(null)
      }
    }
    syncProviderChain()
    return () => {
      if (cleanup) cleanup()
    }
  }, [externalWallet, connectedAddress])

  const handleSwitchNetwork = async () => {
    try {
      if (switchChain) {
        await switchChain({ chainId: baseSepolia.id })
        setProviderChainId(baseSepolia.id)
        return
      }
    } catch {}

    try {
      const provider = await externalWallet?.getEthereumProvider?.()
      if (!provider) return
      try {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: `0x${baseSepolia.id.toString(16)}` }],
        })
        setProviderChainId(baseSepolia.id)
      } catch (err: unknown) {
        const code = typeof err === 'object' && err && 'code' in err ? (err as { code?: number }).code : undefined
        if (code === 4902) {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: `0x${baseSepolia.id.toString(16)}`,
              chainName: 'Base Sepolia',
              nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['https://sepolia.base.org'],
              blockExplorerUrls: ['https://sepolia-explorer.base.org'],
            }],
          })
          setProviderChainId(baseSepolia.id)
        }
      }
    } catch {}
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
          {isWrongNetwork ? 'Wrong Network' : 'Live on Base Sepolia'}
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
              className="bg-white text-[#0000ff] border-2 border-black w-full rounded-lg p-2 text-sm font-bold active:scale-95 transition disabled:opacity-60"
              onClick={handleSwitchNetwork}
              disabled={isSwitchingChain}
            >
              {isSwitchingChain ? 'Switching...' : 'Switch to Base Sepolia'}
            </button>
          )}
        </div>
        {showDisconnectModal && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setShowDisconnectModal(false)}>
            <div className="w-full max-w-xs bg-white border-2 border-black rounded-lg shadow-[4px_4px_0px_#000] p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-extrabold text-[#0000ff] uppercase">Disconnect Wallet</h3>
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
                  className="flex-1 bg-[#0000ff] border-2 border-black text-white rounded-lg p-2 text-sm font-bold"
                  onClick={() => {
                    disconnect()
                    logout()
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
        disabled={!privyReady || authenticated}
        onClick={() => login()}
      >
        {!privyReady ? 'Loading...' : authenticated ? 'Restoring...' : 'Connect Wallet'}
      </button>
    </div>
  )
}

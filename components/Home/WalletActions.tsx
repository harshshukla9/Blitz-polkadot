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
  const isWrongNetwork = !!connectedAddress && chainId !== baseSepolia.id

  const shortenAddress = (addr?: string) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSwitchNetwork = async () => {
    try {
      if (switchChain) {
        await switchChain({ chainId: baseSepolia.id })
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
            onClick={() => {
              disconnect()
              logout()
            }}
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
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold text-center text-white">Quizmania</h1>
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

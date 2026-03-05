import { defineChain } from 'viem'
import { http, createConfig } from 'wagmi'

export const baseMainnet = defineChain({
  id: 8453,
  name: 'Base',
  network: 'base',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['https://mainnet.base.org'],
    },
    public: {
      http: ['https://mainnet.base.org'],
    },
  },
  blockExplorers: {
    default: {
      name: 'BaseScan',
      url: 'https://basescan.org',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 1059647,
    },
  },
  testnet: false,
})

// Backward-compatible alias for existing imports.
export const baseSepolia = baseMainnet
export const monadTestnet = baseMainnet

export const wagmiConfig = createConfig({
  chains: [baseMainnet],
  transports: {
    [baseMainnet.id]: http('https://mainnet.base.org', {
      retryCount: 3,
      retryDelay: 1000,
      timeout: 30000,
    }),
  },
})

export const CONTRACT_ADDRESSES = {
  // Set NEXT_PUBLIC_COUNTER_ADDRESS to override the deployed counter address.
  counter:
    (process.env.NEXT_PUBLIC_COUNTER_ADDRESS as `0x${string}` | undefined) ??
    '0x99196a83C4a4f9A53E3301f5b4dEE7833De2140b',
} as const

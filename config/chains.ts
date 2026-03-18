import { defineChain } from 'viem'
import { http, createConfig } from 'wagmi'

export const polkadotTestnet = defineChain({
  id: 420420417,
  name: 'Polkadot EVM Testnet',
  network: 'polkadot-evm-testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Westend',
    symbol: 'WND',
  },
  rpcUrls: {
    default: {
      http: [
        (process.env.NEXT_PUBLIC_EVM_RPC_URL as string | undefined) ??
          'https://eth-rpc-testnet.polkadot.io',
      ],
    },
    public: {
      http: [
        (process.env.NEXT_PUBLIC_EVM_RPC_URL as string | undefined) ??
          'https://eth-rpc-testnet.polkadot.io',
      ],
    },
  },
  blockExplorers: {
    default: {
      name: 'Subscan',
      url: 'https://evm-testnet.subscan.io',
    },
  },
  testnet: true,
})

// Backward-compatible aliases for existing imports.
export const baseMainnet = polkadotTestnet
export const baseSepolia = polkadotTestnet
export const monadTestnet = polkadotTestnet

export const wagmiConfig = createConfig({
  chains: [polkadotTestnet],
  transports: {
    [polkadotTestnet.id]: http(
      (process.env.NEXT_PUBLIC_EVM_RPC_URL as string | undefined) ??
        'https://eth-rpc-testnet.polkadot.io',
      {
      retryCount: 3,
      retryDelay: 1000,
      timeout: 30000,
      }
    ),
  },
})

export const CONTRACT_ADDRESSES = {
  // Set NEXT_PUBLIC_COUNTER_ADDRESS to override the deployed counter address.
  counter:
    (process.env.NEXT_PUBLIC_COUNTER_ADDRESS as `0x${string}` | undefined) ??
    '0x99196a83C4a4f9A53E3301f5b4dEE7833De2140b',
} as const

"use client";

import { createAppKit } from "@reown/appkit/react";
import { defineChain, type AppKitNetwork } from "@reown/appkit/networks";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { type ReactNode, useState } from "react";

interface ProvidersProps {
  children: ReactNode;
}

const projectId =
  process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;

if (!projectId) {
  throw new Error("NEXT_PUBLIC_REOWN_PROJECT_ID is not set");
}

const metadata = {
  name: "Blitz on Polkadot",
  description: "Blitz — the fastest trading mini-app on Polkadot EVM",
  url: "https://example.com",
  icons: ["https://avatars.githubusercontent.com/u/179229932"],
};

// Polkadot EVM Testnet (Westend EVM) — not in @reown/appkit/networks yet, define manually
const polkadotEVMTestnet = defineChain({
  id: 420420417,
  caipNetworkId: "eip155:420420417",
  chainNamespace: "eip155",
  name: "Polkadot EVM Testnet",
  nativeCurrency: { decimals: 18, name: "Westend", symbol: "WND" },
  rpcUrls: {
    default: {
      http: [
        process.env.NEXT_PUBLIC_EVM_RPC_URL ??
          "https://eth-rpc-testnet.polkadot.io",
      ],
    },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: "https://blockscout-testnet.polkadot.io" },
  },
  testnet: true,
}) as unknown as AppKitNetwork;

const networks: [AppKitNetwork] = [polkadotEVMTestnet];

const wagmiAdapter = new WagmiAdapter({
  networks,
  projectId,
  ssr: true,
});

const appKitGlobal = globalThis as typeof globalThis & {
  __BLITZ_APPKIT_INITIALIZED__?: boolean;
};

if (!appKitGlobal.__BLITZ_APPKIT_INITIALIZED__) {
  createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId,
    metadata,
    features: {
      analytics: true,
    },
  });
  appKitGlobal.__BLITZ_APPKIT_INITIALIZED__ = true;
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      })
  );

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}

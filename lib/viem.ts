import { createPublicClient, http } from "viem";
import { polkadotTestnet } from "@/config/chains";

const RPC_URL =
  process.env.NEXT_PUBLIC_EVM_RPC_URL ??
  process.env.EVM_RPC_URL ??
  "https://eth-rpc-testnet.polkadot.io";

export const publicTransport = http(RPC_URL, {
  retryCount: 3,
  retryDelay: 1000,
  timeout: 30_000,
});

export const publicClient = createPublicClient({
  chain: polkadotTestnet,
  transport: publicTransport,
});

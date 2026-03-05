import { createPublicClient, http } from "viem";
import { baseMainnet } from "@/config/chains";

export const publicTransport = http("https://mainnet.base.org", {
  retryCount: 3,
  retryDelay: 1000,
  timeout: 30_000,
});

export const publicClient = createPublicClient({
  chain: baseMainnet,
  transport: publicTransport,
});

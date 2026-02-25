import { createPublicClient, http } from "viem";
import { baseSepolia } from "@/config/chains";

export const publicTransport = http("https://sepolia.base.org", {
  retryCount: 3,
  retryDelay: 1000,
  timeout: 30_000,
});

export const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: publicTransport,
});

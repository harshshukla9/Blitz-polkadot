# TradeBlitz (Base Sepolia)

TradeBlitz is a mobile-first trading game and Farcaster mini app on **Base Sepolia**.
Users connect a wallet with **Privy**, fund an in-app balance, place box bets on live asset movement, and track outcomes through profile and history dashboards.

## What this app is

TradeBlitz combines:
- A real-time price chart game UI (crypto + metals markets)
- Wallet-based login and network control
- Deposit / withdraw flows connected to a treasury smart contract
- Backend balance + trade history persistence
- Leaderboard and profile analytics

## Why this app is beneficial

- Fast onboarding: users connect wallet and start playing in seconds.
- Low-risk testing: runs on Base Sepolia testnet.
- Clear financial UX: deposits, withdrawals, balance, and trade history are visible in one place.
- Retention-focused design: profile stats, animated metrics, leaderboards, and history tables keep users engaged.
- Production-ready foundation: includes auth, persistence, webhook handling, and contract integrations.

## Core features

- Privy wallet auth (external wallet flow)
- Network guard + switch to Base Sepolia
- Deposit ETH to treasury contract and credit in-app balance
- Withdraw flow with server-signed claims
- Live chart betting UI with result resolution
- Right-side latest history panel on web
- Full history table with win/loss visual states
- Profile tab with deposits, withdrawals, protocol stats, and animated numbers
- Leaderboard tab with ranking and user highlights
- Farcaster mini app integration and share actions

## Network and contract

- Network: **Base Sepolia**
- Chain ID: **84532**
- RPC: `https://sepolia.base.org`
- Explorer: `https://sepolia-explorer.base.org`
- Treasury contract: `0x99196a83C4a4f9A53E3301f5b4dEE7833De2140b`

## Tech stack

- Next.js 14 (App Router)
- React + TypeScript
- Tailwind CSS
- Zustand
- wagmi + viem
- Privy (`@privy-io/react-auth`, `@privy-io/wagmi`)
- MongoDB (user balances, trades, profile data)
- Upstash Redis (notification details)
- Farcaster miniapp SDK + webhook parsing

## Project structure

- `app/` - routes, pages, API handlers
- `components/` - game UI, tabs, modals, providers
- `lib/` - contract config, db, state, helpers
- `models/` - Mongo models (User, Trade)
- `config/chains.ts` - Base Sepolia + wagmi config

## How the money flow works

1. User connects wallet and switches to Base Sepolia.
2. User deposits ETH to treasury contract.
3. Backend verifies tx (`/api/balance/deposit`) and credits in-app balance.
4. Bets debit in-app balance (`/api/balance/bet`).
5. Wins credit balance (`/api/balance/win`), and trades are saved.
6. Withdraw requests are server-signed (`/api/balance/withdraw-request`), claimed on-chain, then confirmed (`/api/balance/withdraw-confirm`).

## Environment variables

Create `.env.local` with:

```bash
# App URLs
NEXT_PUBLIC_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Privy
NEXT_PUBLIC_PRIVY_APP_ID=your_privy_app_id

# MongoDB
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/tradeblitz?retryWrites=true&w=majority

# Withdrawal signer (server wallet private key, 0x...)
WITHDRAWAL_SIGNER_PRIVATE_KEY=0xyour_private_key

# Optional / integrations
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
NEYNAR_API_KEY=

# Optional override
NEXT_PUBLIC_COUNTER_ADDRESS=0x99196a83C4a4f9A53E3301f5b4dEE7833De2140b
```

## Local development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build and run

```bash
pnpm build
pnpm start
```

## Notes

- This app is configured for **testnet** (Base Sepolia), not mainnet.
- If wallet network switch fails in one connector path, the UI includes EIP-1193 fallback (`wallet_switchEthereumChain` / `wallet_addEthereumChain`).
- Webhook and notification routes require proper Farcaster + Neynar setup for production behavior.

## License

MIT

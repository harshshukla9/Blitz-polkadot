# BlinkMarkets

**BlinkMarkets** is a fast, on-chain **price prediction / “box trading”** game built as a **Farcaster Mini App**. Users connect a wallet, deposit **PAS** (Pokadot test token), tap a future price box, and the game settles shortly after with transparent on-chain deposits/withdrawals and a server-signed withdrawal flow.

This repo is a production Next.js app (App Router) with:
- A real-time chart UI with clickable “boxes”
- Farcaster Mini App integration (share + embeds)
- MongoDB-backed balance/trade history
- Polkadot EVM Testnet chain configuration
- Reown AppKit wallet connect (Wagmi/Viem)

## What you’re looking at

- **Currency used in the app UI**: **PAS**
- **Network**: **Polkadot EVM Testnet** (Chain ID `420420417`)
- **Native gas token**: `WND` (used to pay gas on the network)
- **Treasury (Blitz) contract**: holds deposited funds and executes withdrawals
- **Daily spin contract**: provides a daily “spin” UX and credits rewards to in-app balance

## How the game works (high level)

- **Deposit**: User sends an on-chain deposit tx to the treasury contract. Backend verifies the tx and credits the user’s **in-app balance**.
- **Bet**: User taps a future box (a price range + time window). Bets settle as the window expires.
- **Withdraw**: User requests a withdrawal → backend signs a claim → user submits an on-chain `claimWithdrawal` transaction.

> Bets and histories are stored in MongoDB for fast UX. **Deposits and withdrawals are on-chain and verifiable.**

## Tech stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Wallet / chain**: Reown AppKit + Wagmi + Viem
- **Data**: MongoDB (Mongoose)
- **Cache / notifications (optional)**: Upstash Redis + Neynar
- **OG images**: `@vercel/og`

## Project structure (key paths)

```
app/
  api/                # Next.js route handlers (deposit/withdraw/history/etc.)
components/
  GamePage.tsx        # Main gameplay UI
  BoxChart.tsx        # Live chart + clickable boxes
  PredictionArena.tsx # Quick prediction mode
  ShareToFarcaster.tsx
config/
  chains.ts           # Polkadot EVM Testnet chain + wagmi config
lib/
  contract.ts         # Contract addresses + ABIs
  price.ts            # Price fetching logic
models/
  *.ts                # MongoDB models
```

## Contracts & network

- **Chain**: Polkadot EVM Testnet
  - **Chain ID**: `420420417`
  - **Default RPC**: `https://eth-rpc-testnet.polkadot.io`
  - **Explorer tx URL**: `https://blockscout-testnet.polkadot.io/tx/<hash>`

- **Treasury (Blitz) contract**: `0xD91F640F1f87acf318DF0C00426e3a6bdaBB4354`
- **Daily spin contract**: `0xddd570b25d5b2c6344eddacceea3dadbca731d78`

> Contract addresses/ABIs are defined in `lib/contract.ts`.

## Environment variables

Copy `.env.example` → `.env.local` and fill in values:

```bash
# Next.js
NEXT_PUBLIC_URL="http://localhost:3000"

# MongoDB (required)
MONGODB_URI="mongodb+srv://user:pass@cluster.mongodb.net/tradeblitz?retryWrites=true&w=majority"

# Polkadot EVM RPC (optional override)
NEXT_PUBLIC_EVM_RPC_URL="https://eth-rpc-testnet.polkadot.io"

# Reown AppKit (wallet connect) — required for wallet modal/connect
NEXT_PUBLIC_REOWN_PROJECT_ID=

# Optional integrations (used by some Farcaster features / notifications)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
NEYNAR_API_KEY=
```

## Local development

**Prereqs**: Node.js 18+ and `pnpm`

```bash
pnpm install
pnpm dev
```

App will run at `http://localhost:3000`.

## Production build

```bash
pnpm build
pnpm start
```

## Deployment notes

- **Platform**: Works well on Vercel or any Node hosting that supports Next.js 14.
- **MongoDB**: Required in production (balances, trades, profiles).
- **Secrets**: Never commit `.env.local`. Use your host’s secret manager for env vars.

## Security / ops

- **Do not treat the app as a bank**: always assume the UI and database can be inconsistent; deposits/withdrawals should be reconciled from chain state.
- **Protect signing keys** (if your withdrawal flow uses a server signer): keep private keys in a secure secret store/HSM, restrict access, rotate regularly.
- **Rate limit** sensitive endpoints (`/api/balance/*`, `/api/spin/*`) and log suspicious activity.

## License

MIT

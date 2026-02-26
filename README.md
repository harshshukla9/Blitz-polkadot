# 🟦 BlinkMarkets

> **Predict. Click. Win.** — The fastest on-chain price prediction game, live on **Base Sepolia**.

BlinkMarkets is a **Web3 trading mini-game** that lets anyone bet on live price movements of crypto assets and precious metals — no trading experience needed. You pick a price box on a live chart, click it, and in seconds you know if you won. Everything is powered by real-time price feeds and a transparent smart contract that holds your funds.

---

## 🌐 What is "Web3" and Why Does It Matter Here?

If you're new to Web3, here's a quick primer:

- **Web3** = the internet where *you* own your money and data, not a company or a bank.
- **Wallet** = your personal key to the internet, like a bank account you fully control (e.g. MetaMask, Coinbase Wallet). No email or password needed.
- **Smart Contract** = a self-executing program living on the blockchain. BlinkMarkets uses one to hold your deposited funds — it's public, auditable, and no one can run away with your money.
- **Blockchain (Base)** = a transparent public ledger where every deposit and withdrawal is permanently recorded. Anyone can verify any transaction.
- **ETH** = the currency of the Base network. You deposit ETH to play, and you win (or lose) ETH.
- **Testnet** = a practice blockchain that works exactly like the real one, but uses "play money" (free test ETH). BlinkMarkets currently runs on **Base Sepolia testnet** — you can try everything with zero real financial risk.

---

## 🎮 How BlinkMarkets Works — Step by Step

Think of it like this: a live price chart is scrolling across your screen. The chart is divided into a grid of **clickable boxes**, each representing a price range and a time window (30 seconds). You bet that the price will land **inside your chosen box** when the timer hits.

```
┌─────────────────────────────────────────────────────┐
│  NOW ──────────────────────────────► FUTURE          │
│                                                      │
│  $2,720  ┌──────┐  ┌──────┐  ← tap any future box  │
│           │ 1.3x │  │ 2.4x │                         │
│  $2,710  └──────┘  └──────┘                          │
│  ●◉──── price line ────────►                         │
│  $2,700  ┌──────┐  ┌──────┐                          │
│           │ 1.1x │  │ 1.8x │                         │
│  $2,690  └──────┘  └──────┘                          │
└─────────────────────────────────────────────────────┘
```

- **Boxes closer to the current price** have lower multipliers (~1.02×–1.5×) because they're easier to hit.
- **Boxes farther from the current price** have higher multipliers (up to **10×**) because they're harder to hit.
- **Boxes further in the future** pay a **time bonus** on top.
- When the 30-second clock expires, the price oracle is checked. If the live price lands in your box → **you win the multiplier × your bet**. Otherwise, you lose your bet amount.

### 🏆 Win Example

You bet **0.005 ETH** on a box at `$2,680–$2,690` with a **3.5× multiplier**.
If ETH closes in that range → you receive **0.0175 ETH** back. That's a **+0.0125 ETH profit** in 30 seconds.

---

## ✨ Features

### 🔴 Live Multi-Market Trading
Trade **9 assets** across two categories available right now:

| Category | Assets |
|----------|--------|
| **Crypto** | ETH, BTC, SOL, BNB, ARB |
| **Precious Metals** | Gold, Silver, Palladium, Platinum |

Switch between markets instantly — the chart reloads with live prices in under 2 seconds.

### 📡 Real-Time Price Feeds (Dual Oracle)
Prices are fetched every **1.2 seconds** from two independent sources for maximum reliability:

1. **Pyth Network** (primary) — decentralized, on-chain price oracle trusted by top DeFi protocols. Used for all 9 markets.
2. **CoinGecko** (fallback) — battle-tested REST endpoint as a backup for crypto markets.

If Pyth goes down, BlinkMarkets automatically switches to CoinGecko. You never trade on stale prices.

### 🧠 Smart Multiplier System
Multipliers are calculated dynamically:

- **Distance from current price** → further away = higher reward (up to 10×)
- **Time bonus** → boxes further in the future add a small bonus multiplier
- **Current price row** → always priced at ~1.02× (the "almost-guaranteed" zone)

This creates a skill-based risk/reward system rather than a flat odds game.

### 🔐 Non-Custodial Smart Contract Treasury
Your funds are held by a **Solidity smart contract** deployed on Base Sepolia — not by us.

- **`depositETH()`** — you send ETH directly to the contract on-chain.
- **`claimWithdrawal()`** — withdrawals require a server-issued ECDSA signature (prevents double-spending) and are executed on-chain by *your* wallet.
- **Reentrancy protection** — the contract uses OpenZeppelin's `ReentrancyGuard` to prevent exploit attacks.
- **Signature replay protection** — each withdrawal signature is single-use and tied to a nonce.
- Contract address: [`0x1cD6A3Ef386Cf89aaA82717BddEE1652Eaa76f4c`](https://sepolia-explorer.base.org/address/0x1cD6A3Ef386Cf89aaA82717BddEE1652Eaa76f4c)

### 👛 Seamless Wallet Onboarding
Powered by **Privy** — the simplest Web3 auth layer:

- Connect any external wallet (MetaMask, Coinbase Wallet, WalletConnect, etc.)
- Automatic network detection — if you're on the wrong network, a one-click prompt switches you to Base Sepolia.
- EIP-1193 fallback: uses `wallet_switchEthereumChain` + `wallet_addEthereumChain` so even wallets that don't natively support wagmi can switch networks.

### 📊 Live Leaderboard
A global ranking of all players by total winnings:

- Real-time win rate, total bets, largest single win
- Farcaster profile pictures and display names shown alongside wallet addresses
- "Prize Eligible" flag for future reward programs

### 📜 Full Trade History
Every bet you ever placed is saved:

- Paginated history table (20 trades per page) 
- Win / loss visual states with color coding
- Bet amount, multiplier used, final payout, timestamp
- The last 10 trades always visible in a side panel while you play

### 👤 Profile Dashboard
Your personal stats dashboard:

- Total deposited / withdrawn / betted volume (in ETH)
- Win rate percentage
- Total wins and losses
- Deposit and withdrawal receipt history with on-chain tx hash links
- Animated number transitions for a polished feel

### 📣 Farcaster Mini-App Integration
BlinkMarkets is built as a **Farcaster Frame Mini-App** — it runs natively embedded inside Warpcast and other Farcaster clients:

- Your Farcaster profile picture and username appear on the leaderboard automatically
- Share trade results directly to your Farcaster feed with one tap
- Push notifications for important game events (via Neynar + Upstash Redis)
- OG image and frame metadata for beautiful link previews

### 🔊 Sound & Animations
- Win sound effect on successful bet resolution
- Lose sound effect on failed bets
- Animated number counters throughout the app
- Bouncing win/loss popup overlays on the chart
- Smooth price line drawn with D3 monotone curve

### 📱 Mobile-First Responsive Design
- Fully functional on mobile (Farcaster) and desktop
- Adaptive chart grid — 6 rows on mobile, 8 on desktop
- Touch-friendly tap targets for all bet boxes

---

## 🚀 What's Coming Next

We are actively building and will be launching these markets soon:

| Asset | Description |
|-------|-------------|
| 🇺🇸 **US Stocks** | Trade price prediction on top US equities (think Apple, Tesla, NVIDIA) |
| 🛢️ **US Oil (WTI/Brent)** | Crude oil futures price prediction |
| 📈 **US Indexes** | S&P 500, NASDAQ, Dow Jones — the most-watched indexes in the world |

> **Why does this matter?**
> No other on-chain prediction game is bridging traditional finance (TradFi) assets — stocks, oil, indexes — into a Web3 mini-app. BlinkMarkets will be the first place where you can bet on Apple earnings or an OPEC meeting outcome **entirely on-chain**, with your own wallet, in 30 seconds.

---

## ⚡ What Makes BlinkMarkets Different

| Feature | BlinkMarkets | Typical Prediction Market |
|---------|-------------|--------------------------|
| **Resolution Time** | 30 seconds | Hours / days |
| **Markets Available** | Crypto + Metals + (Stocks/Oil/Indexes soon) | Usually just crypto |
| **Price Feeds** | Dual oracle (Pyth + CoinGecko) | Single oracle |
| **Multiplier System** | Dynamic (distance + time bonus) | Fixed odds |
| **Wallet Auth** | Privy (any wallet, 1 click) | Often complex setup |
| **Social Layer** | Farcaster native mini-app | None |
| **Custody** | Non-custodial smart contract | Often custodial |
| **Transparency** | All trades on-chain verifiable | Black box |

---

## 💰 How Money Flows

> A simple, transparent 6-step cycle:

```
1. You connect wallet
        │
        ▼
2. You deposit ETH → smart contract (on-chain tx)
        │
        ▼
3. Backend verifies tx → credits your in-app balance
        │
        ▼
4. You place bets → balance debited instantly
        │
        ▼
5. 30s later → win? balance credited. Lose? gone.
        │
        ▼
6. Withdraw → server signs a claim → you execute on-chain → ETH lands in your wallet
```

All steps involving real money (deposit and withdrawal) happen **on the blockchain**. Bets are tracked off-chain in MongoDB for speed, but every deposit and withdrawal is verifiable on [Base Sepolia Explorer](https://sepolia-explorer.base.org).

---

## 🛠  Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 14 (App Router), React, TypeScript, Tailwind CSS |
| **State Management** | Zustand |
| **Blockchain** | wagmi v2, viem, Base Sepolia (Chain ID: 84532) |
| **Wallet Auth** | Privy (`@privy-io/react-auth`, `@privy-io/wagmi`) |
| **Price Feeds** | Pyth Network (Hermes API), CoinGecko |
| **Chart** | Custom SVG + D3-shape (monotone curve) |
| **Database** | MongoDB (users, trades, balances) |
| **Cache / Notifications** | Upstash Redis |
| **Social** | Farcaster Mini-App SDK, Neynar API |
| **Smart Contract** | Solidity (OpenZeppelin: Ownable, ReentrancyGuard, ECDSA) |

---

## 🗂  Project Structure

```
BlinkMarkets/
├── app/
│   ├── api/
│   │   ├── balance/       # deposit, withdraw-request, withdraw-confirm, bet, win
│   │   ├── leaderboard/   # global rankings
│   │   ├── stats/         # protocol TVL
│   │   ├── trades/        # save trades, paginated history
│   │   ├── user/          # profile sync, per-user stats
│   │   └── webhook/       # Farcaster notification webhooks
│   └── page.tsx           # Root entry point
│
├── components/
│   ├── GamePage.tsx        # Main game UI (tabs: game, ranks, history, profile)
│   ├── BoxChart.tsx        # Live price chart + clickable bet boxes
│   ├── ShareToFarcaster.tsx # Post result to Farcaster feed
│   └── modals/            # Deposit and withdraw modals
│
├── lib/
│   ├── price.ts           # Pyth + CoinGecko price fetching with fallback
│   ├── contract.ts        # ABI + addresses for the treasury smart contract
│   ├── store/gameStore.ts # Zustand global state (balance, bets, history)
│   └── sounds.ts          # Win/lose audio effects
│
├── models/
│   ├── User.ts            # MongoDB: wallet, balance, Farcaster profile, trades
│   └── Trade.ts           # MongoDB: bet records
│
└── config/
    └── chains.ts          # Base Sepolia chain config + wagmi setup
```

---

## ⚙️ Environment Variables

Create a `.env.local` file:

```bash
# App
NEXT_PUBLIC_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Privy — get from https://privy.io
NEXT_PUBLIC_PRIVY_APP_ID=your_privy_app_id

# MongoDB — get from https://mongodb.com/atlas
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/blinkmarkets?retryWrites=true&w=majority

# Withdrawal signer — a server-side private key used to sign withdrawal claims
# NEVER expose this publicly. This is a hot wallet that authorizes on-chain withdrawals.
WITHDRAWAL_SIGNER_PRIVATE_KEY=0xyour_private_key

# Optional integrations
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
NEYNAR_API_KEY=

# Optional: override contract address
NEXT_PUBLIC_COUNTER_ADDRESS=0x1cD6A3Ef386Cf89aaA82717BddEE1652Eaa76f4c
```

> ⚠️ **Security note:** `WITHDRAWAL_SIGNER_PRIVATE_KEY` is a server-side secret. Never commit it to git or expose it to the frontend.

---

## 🔧 Local Development

**Prerequisites:** Node.js 18+, pnpm

```bash
# Install dependencies
pnpm install

# Start the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

To get test ETH for Base Sepolia:
1. Visit [https://faucet.base.org](https://faucet.base.org)
2. Paste your wallet address and claim free test ETH
3. Come back and deposit to start playing

---

## 🚀 Production Build

```bash
pnpm build
pnpm start
```

---

## 🔗 Network Details

| Parameter | Value |
|-----------|-------|
| Network | Base Sepolia (Testnet) |
| Chain ID | `84532` |
| RPC URL | `https://sepolia.base.org` |
| Explorer | [sepolia-explorer.base.org](https://sepolia-explorer.base.org) |
| Treasury Contract | [`0x1cD6A3Ef386Cf89aaA82717BddEE1652Eaa76f4c`](https://sepolia-explorer.base.org/address/0x1cD6A3Ef386Cf89aaA82717BddEE1652Eaa76f4c) |

---

## 📝 Notes

- This app runs on **Base Sepolia testnet** — no real money is at risk. Mainnet launch is planned after audit and testing.
- The `WITHDRAWAL_SIGNER_PRIVATE_KEY` wallet must hold enough on-chain ETH to pay gas for signature verification if needed, though typically the *user's* wallet pays gas for `claimWithdrawal`.
- Webhook and push notification routes require a properly configured Neynar API key and Upstash Redis for production Farcaster behavior.

---

## 📄 License

MIT — feel free to fork, extend, and build on top of BlinkMarkets.

# Tarkka — Know Your True Exit

> **24/7 Real-Liquidity Valuation, Exit Radar, and Partial Sales for Solana Seeker**

## The Problem

Mainstream mobile portfolio trackers calculate your net worth as `token balance × spot price`. On Solana’s long tail, that number is often an illusion:

- **50–70% of active Pump.fun wallets lose money every month**, and broader Solana DEX studies show **74–94% of retail wallets** finish down once slippage and thin pools are factored in.
- A tracker can show **$2,000** in paper value on a token whose pool only holds **$11,600** in total liquidity—meaning your real cash-out is hundreds of dollars lower.
- Traders also get caught by **silent Android alerts**, **0-SOL gas traps** (swapping 100% of SOL and getting stuck unable to sign an exit), and **revenge-trading** profits back to zero.

## The Solution: Tarkka

Tarkka is a native Android / Solana Seeker app built around one question: **what can you actually cash out right now?**

1. **TrueExit Portfolio (`Exit` tab):** Compares **Paper Value** vs. **True Exit (USDC)** across every holding and surfaces your **Illusion Gap**, grading each position `HEALTHY`, `CAUTION`, `TRAPPED`, or `NO_EXIT`.
2. **Reality Check (`Scan` orb):** Scan any token QR code or paste a DexScreener, Birdeye, Jupiter, Pump.fun, or Solscan link to see *"Put in $100 → get back ~$X"*, an exit ladder (`$100 / $500 / $1k / $5k`), and plain-English risk warnings (mint/freeze authority, top-10 holder %, pool age, thin liquidity, 1h sell pressure).
3. **Exit Radar (`Radar` tab):** Wallet-signed, persistent push alerts for **Real exit falls below $X**, **Real exit rises above $X**, and **Pool liquidity drops by X%**—deep-linking directly into the 1-tap Sell sheet.
4. **Partial Sales + Gas Reserve + Optional TiltGuard:** Preview selling 25% or 50% of a holding, automatically reserve **0.015 SOL** for fees, and optionally enable **TiltGuard** (30-min rebuy lock, 3-buys/hr cooldown, daily loss limit, or manual lockout—never blocking sells).
5. **Park (`Park` tab):** Put sale proceeds to work in tokenized equities (e.g. NVDAx, AAPLx, TSLAx, SPYx) with Fair-Price spread checks.

## Architecture

```mermaid
flowchart LR
  Mobile["Tarkka Expo Mobile (Seeker / MWA / Camera / FCM)"] -->|REST| API["NestJS API + Prisma (SQLite)"]
  API -->|Onchain Multi, Info, Pools, Wallet, RWA| CG["CoinGecko Analyst API"]
  API -->|Swap v1 Quote & Build / Price v3| JUP["Jupiter API"]
  API -->|Sponsored Memo Fallback| DEV["Solana Devnet"]
  API -->|60s Cron Batched Alerts| EXPO["Expo / FCM Push"]
```

## CoinGecko API Endpoints Used

- `GET /onchain/networks/solana/tokens/multi/{mints}?include=top_pools` — batched token pricing, decimals, and top DEX pool reserves (portfolio valuation + 60s alert cron)
- `GET /onchain/networks/solana/tokens/{mint}/info` — mint/freeze authority, top-10 holder concentration, and `gt_score`
- `GET /onchain/networks/solana/pools/{address}` — pool age, reserve in USD, and 1h/24h buy/sell transaction counts
- `GET /onchain/networks/solana/addresses/{address}/tokens` & `/pnl` — live connected wallet balances and realized/unrealized PnL
- `GET /rwas/markets`, `/onchain/networks/solana/tokens/{mint}/pools`, `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` — tokenized equity markets on the **Park** tab

## Solana Integrations

- **Mobile Wallet Adapter (MWA):** Non-custodial signing with Phantom, Solflare, or Seeker Seed Vault
- **Jupiter Swap v1 & Price v3:** Live mainnet quotes, round-trip Reality Check verification, and atomic swap transaction building
- **Sponsored Devnet Relayer:** Zero-gas Devnet memo orders for instant judge testing without mainnet funds
- **Seeker Genesis Token (SGT):** Unlocks unlimited Exit Radar alerts (3 free alerts for standard wallets)

## Running Locally

### Prerequisites

- **Node.js 24+** (required for `node scripts/verify-coingecko.ts` native TypeScript execution and `@types/node` v24)
- **Android SDK / `adb`** (Android emulator or a Solana Seeker / Android device with USB debugging enabled)
- Verify your mobile environment with `npx -y solana-mobile@latest doctor`

### 1. Backend (`api/`)

```bash
cd api
cp .env.example .env
# Add your CoinGecko Analyst API key in api/.env:
# COINGECKO_API_KEY="your-key"
# COINGECKO_MOCK_MODE="false"
npm install
npx prisma db push
npm run start:dev
```

Verify live CoinGecko connectivity:

```bash
cd api && node scripts/verify-coingecko.ts
```

### 2. Mobile (`mobile/`)

```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 (Android emulator) or your LAN IP in mobile/.env
npm install
npm run android
```

## Testing

```bash
# Backend unit tests, E2E tests, and linter
cd api
npm test
npm run test:e2e
npm run lint

# Mobile unit tests and full CI check (typecheck, lint, format, android prebuild)
cd mobile
npm test
npm run ci
```

## Judge Demo Mode (Zero Setup)

1. Open **Wallet Controls** (top-right pill on any tab).
2. Toggle **Sample Mainnet Portfolio** **On**.
3. The **Exit** tab loads sample holdings in deep tokens (`BONK`, `JUP`, `SOL`, `USDC`) alongside sample long-tail positions (`NIKU`, `LDR`, `FUNNY`) so you immediately see **Paper Value vs. True Exit** and the **Illusion Gap**, test **Sell 25%/50% of a holding**, and trigger **Test Exit Alert Push**.

# Tarkka

Real-liquidity portfolio valuation, exit alerts, and partial-sale execution for Solana Seeker and Android.

Standard portfolio trackers value tokens using `balance * spot price`, which overstates cash-out value on thin DEX pools. Tarkka prices holdings against live pool depth and swap quotes so you see your actual USDC exit value before trading.

## Core Features

| Surface | Function |
| --- | --- |
| **Exit** | Compares spot value against real USDC exit value per holding (`HEALTHY`, `CAUTION`, `TRAPPED`, `NO_EXIT`). |
| **Scan** | Parses token QR codes or DexScreener, Birdeye, Jupiter, Pump.fun, and Solscan URLs to show a $100 / $500 / $1k / $5k exit ladder and risk checks (mint/freeze authority, top-10 holder %, pool age, liquidity, 1h sell pressure). |
| **Radar** | Wallet-signed push alerts for exit-value thresholds and pool liquidity drops, deep-linking into the sell sheet. |
| **Sell & TiltGuard** | 25% / 50% partial-sale previews with an automatic `0.015 SOL` fee reserve. Optional TiltGuard enforces rebuy cooldowns, hourly buy caps, daily loss limits, or manual lockouts without blocking sells. |
| **Park** | Tokenized equity markets (e.g. `NVDAx`, `AAPLx`, `TSLAx`, `SPYx`) with fair-price spread checks. |

## Architecture

```mermaid
flowchart LR
  Mobile["Mobile (Expo / MWA / Camera / FCM)"] -->|REST| API["API (NestJS / Prisma / SQLite)"]
  API -->|Onchain & RWA data| CG["CoinGecko Analyst API"]
  API -->|Quotes & swap tx| JUP["Jupiter API"]
  API -->|Sponsored memo fallback| DEV["Solana Devnet"]
  API -->|60s alert cron| EXPO["Expo / FCM Push"]
```

## Integrations

- **CoinGecko Analyst API**
  - `GET /onchain/networks/solana/tokens/multi/{mints}?include=top_pools` (batched pricing, decimals, top pool reserves)
  - `GET /onchain/networks/solana/tokens/{mint}/info` (mint/freeze authority, top-10 concentration, `gt_score`)
  - `GET /onchain/networks/solana/pools/{address}` (pool age, USD reserve, 1h/24h buy/sell counts)
  - `GET /onchain/networks/solana/addresses/{address}/tokens` and `/pnl` (wallet balances and PnL)
  - `GET /rwas/markets`, `/onchain/networks/solana/tokens/{mint}/pools`, `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` (tokenized equities)
- **Solana**
  - **Mobile Wallet Adapter (MWA):** Non-custodial signing via Phantom, Solflare, or Seeker Seed Vault.
  - **Jupiter Swap v1 & Price v3:** Live mainnet quotes, round-trip checks, and atomic swap transaction building.
  - **Sponsored Devnet Relayer:** Zero-gas Devnet memo orders for testing without mainnet funds.
  - **Seeker Genesis Token (SGT):** Unlocks unlimited Exit Radar alerts (standard wallets include 3 alerts).

## Local Setup

### Prerequisites

- Node.js 24+
- Android SDK / `adb` (emulator or physical Android / Seeker device)
- Verify Android environment: `npx -y solana-mobile@latest doctor`

### Backend (`api/`)

```bash
cd api
cp .env.example .env
# Set COINGECKO_API_KEY and COINGECKO_MOCK_MODE="false" in api/.env
npm install
npx prisma db push
npm run start:dev
```

Verify CoinGecko connectivity:

```bash
cd api && node scripts/verify-coingecko.ts
```

### Mobile (`mobile/`)

```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 (emulator) or your LAN IP
npm install
npm run android
```

## Testing

```bash
# Backend
cd api
npm test
npm run test:e2e
npm run lint

# Mobile
cd mobile
npm test
npm run ci
```

## Demo Mode

To test without a funded mainnet wallet:

1. Open **Wallet Controls** from the top-right pill on any tab.
2. Enable **Sample Mainnet Portfolio**.
3. The **Exit** tab populates deep tokens (`BONK`, `JUP`, `SOL`, `USDC`) alongside illiquid positions (`NIKU`, `LDR`, `FUNNY`) for testing partial-sale previews and test push alerts.

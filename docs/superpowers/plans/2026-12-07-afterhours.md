# AfterHours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and ship **AfterHours**, a native Solana Mobile Android app (Expo React Native + NestJS backend) for 24/7 tokenized stock fair-price protection, Camera Scan-to-Own, Firebase/EAS remote deal push alerts, 1-tap Mobile Wallet Adapter Buy & Sell trading (free Sponsored Devnet default + Mainnet Jupiter toggle), and CoinGecko Wallet PnL portfolio tracking before December 15, 2026.

**Architecture:** A two-package monorepo at `/home/abuaslam/afterhours` containing `api/` (NestJS TypeScript backend deployed to public HTTPS, holding all private keys, CoinGecko TTL cache, spread engine, scanner resolver, Jupiter swap builder, Devnet fee-payer relayer, and 60s alert cron) and `mobile/` (Expo Android app scaffolded via `npx solana-mobile@latest create`, structured in strict 5-layer separation with NativeWind token styling, Mobile Wallet Adapter, Expo Camera, and Firebase FCM push notifications).

**Tech Stack:** Node v22, TypeScript, NestJS, Prisma (SQLite/PostgreSQL), `@nestjs/schedule`, `@nestjs/throttler`, `@solana/web3.js`, Jupiter Swap API v6, CoinGecko Analyst API, Expo (Solana Mobile official template), React Native, NativeWind v4, Zustand, TanStack Query, `@solana-mobile/mobile-wallet-adapter-protocol-web3js`, `expo-camera`, `expo-notifications`, `expo-haptics`, `react-native-svg`, Firebase FCM + EAS.

**Spec:** `docs/superpowers/specs/2026-12-07-afterhours-design.md`

---

## Global Constraints

- **Mandatory Scaffold:** `mobile/` MUST be scaffolded from `npx solana-mobile@latest create` (Expo template with Mobile Wallet Adapter pre-wired); no PWA/WebView wrappers.
- **Zero Private Secrets in APK/Git:** `COINGECKO_API_KEY`, `DEVNET_SPONSOR_PRIVATE_KEY`, `VISION_API_KEY`, and FCM v1 service accounts live strictly in `api/.env` or EAS secrets—never bundled in `mobile/` or committed to Git. (`google-services.json` is standard public Android FCM client config, explicitly documented in README.)
- **Strict $0 Cost:** Default execution mode is `devnet` using 100% free Solana Devnet faucet SOL sponsored by `api/`; all hosting/Firebase/EAS/CoinGecko hackathon access uses free tiers.
- **Mandatory CoinGecko Attribution:** Every screen displaying CoinGecko market, RWA, chart, or Wallet PnL data MUST render visible `"Powered by CoinGecko"` attribution with logo.
- **React Native Craft Rules (`mobile/`):** Strict 5-layer separation (`screens/` or `app/`, `hooks/`, `store/`, `services/`, `storage/`); NativeWind tokens only (zero `StyleSheet.create`, zero arbitrary `bg-[#...]` brackets; non-Tailwind colors from `@/constants/colors`); no `React.FC`; no barrel `index.ts` re-exports (direct `@/` imports); no `Alert.alert` (custom modal component); top-level `SafeAreaView`; skeleton loaders for reads, blocking `GlobalLoader` strictly for signing/trade mutations with `finally` cleanup; never pass `className` to `@expo/vector-icons`.
- **Android Build Environment:** Node `v22.23.1`, OpenJDK `17.0.11`, Android SDK at `/home/abuaslam/Android/Sdk`; physical Android phone via USB (primary) + emulator compatibility.
- **Jurisdiction Notice:** Informational non-custodial disclosure only—no IP geo-blocking on any endpoint.
- **One Project, One Track:** Submitted strictly to *Long Tail: Seeker Mobile Apps*.

---

## Review Focus

1. **Sponsored Devnet relayer abuse (`POST /trade/submit-devnet-test`):** A malicious caller sends a user-signed transaction attempting to debit SOL from the NestJS Devnet fee-payer; the relayer MUST inspect all instructions before co-signing and reject anything other than a single Solana Memo program instruction (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) with zero sponsor-account writes. *(Pinned in Task 3)*
2. **CoinGecko 429 rate-limit / missing reference price:** Upstream CoinGecko fails or omits a reference price; `MarketsService` MUST serve last-known cached data with `stale: true` (or clean fallback quote) and never return `NaN`/`Infinity` spreads or HTTP 500. *(Pinned in Task 1 & Task 2)*
3. **Wallet signing cancellation mid-flow:** User cancels Phantom/Solflare/Fake Wallet during MWA `signTransactions`, `signAndSendTransactions`, or `signMessage`; mobile MUST dismiss `GlobalLoader` in `finally`, keep screen inputs intact, and show a clean non-blocking error banner/modal. *(Pinned in Task 7)*
4. **Cold-start push notification deep-link:** User taps an Android deal alert while AfterHours is completely killed; app launch MUST read `Notifications.getLastNotificationResponseAsync()` and route directly into `TradeSheetModal` with `symbol` and `side` pre-populated. *(Pinned in Task 8)*
5. **Zero-balance Sell & unrecognized barcode scan:** Selling with `0` balance MUST disable submit cleanly without division-by-zero/NaN, and scanning an unknown/private product barcode MUST return HTTP 200 `{ tier: 'UNLISTED' }` rather than failing. *(Pinned in Task 4 & Task 7)*

---

## File Structure

### Backend (`api/`)
- `api/prisma/schema.prisma` — SQLite/PostgreSQL schema for `Alert`, `PushDevice`, `AuthNonce`.
- `api/src/main.ts` — NestJS bootstrap (Helmet, CORS, global `ValidationPipe`, port config).
- `api/src/app.module.ts` — Root module (`ConfigModule`, `ThrottlerModule`, `ScheduleModule`, `PrismaModule`, feature modules).
- `api/src/modules/coingecko/coingecko.service.ts` — Typed CoinGecko Analyst API client with TTL cache + stale-on-error fallback + rate-limit backoff.
- `api/src/modules/coingecko/coingecko.types.ts` — Shared response types for RWA, Solana pools, OHLCV, Wallet Balances, Wallet PnL.
- `api/src/modules/markets/stock-catalog.ts` — Curated Solana tokenized stock definitions (symbol, name, issuers, Solana SPL mints, brand aliases, ETF proxy mapping).
- `api/src/modules/markets/spread-calculator.ts` — Pure functions for `calculateSpread()`, `classifyBuyStatus()`, `classifySellStatus()`, `classifyLiquidity()`, `getUsMarketSession()`.
- `api/src/modules/markets/markets.service.ts` & `markets.controller.ts` — `GET /markets/stocks`, `GET /markets/stocks/:symbol`, `GET /markets/stocks/:symbol/chart`.
- `api/src/modules/trade/jupiter.service.ts` — Jupiter v6 quote & unsigned swap transaction builder (Buy & Sell).
- `api/src/modules/trade/devnet-relayer.service.ts` — Builds Memo-only Devnet tx, validates instructions strictly against sponsor drain, co-signs & broadcasts via Devnet RPC.
- `api/src/modules/trade/trade.service.ts` & `trade.controller.ts` — `POST /trade/quote`, `POST /trade/build-swap`, `POST /trade/build-devnet-test`, `POST /trade/submit-devnet-test`.
- `api/src/modules/scanner/brand-map.ts` — Curated 40+ consumer brand/barcode-prefix → Direct Stock or ETF Proxy (`SPYx`/`QQQx`) map.
- `api/src/modules/scanner/scanner.service.ts` & `scanner.controller.ts` — `POST /scanner/identify` (barcode/QR/image vision fallback + 3-tier resolution).
- `api/src/modules/alerts/wallet-auth.service.ts` — Ed25519 Solana `signMessage` nonce challenge + signature verification (`tweetnacl`).
- `api/src/modules/alerts/alerts.service.ts` & `alerts.controller.ts` — Alert CRUD, `POST /alerts/auth-challenge`, `POST /alerts/test-push`, 60s `@Cron` evaluator + Expo Push sender.
- `api/src/modules/portfolio/seeker-sgt.service.ts` — Seeker Genesis Token (SGT) on-chain check.
- `api/src/modules/portfolio/portfolio.service.ts` & `portfolio.controller.ts` — `GET /portfolio/:address` (connected wallet or allowlisted public Mainnet demo wallet).

### Mobile (`mobile/`)
- `mobile/tailwind.config.js` & `mobile/src/constants/colors.ts` — Obsidian fintech design tokens (dual-channel color governance).
- `mobile/src/types/api.ts` — Shared TypeScript contracts matching `api/` DTOs.
- `mobile/src/services/apiClient.ts` — Base fetch client pointed at `EXPO_PUBLIC_API_URL` (zero private keys).
- `mobile/src/services/marketsService.ts`, `tradeService.ts`, `scannerService.ts`, `alertsService.ts`, `portfolioService.ts` — Pure transport functions.
- `mobile/src/storage/localStorage.ts` — AsyncStorage persistence for wallet auth token, network mode (`devnet` default), and local `Devnet Test` positions.
- `mobile/src/store/useWalletStore.ts`, `useTradeSheetStore.ts`, `useLoaderStore.ts` — Zustand state stores (state storage only).
- `mobile/src/hooks/useMobileWalletSession.ts` — MWA connect, disconnect, `signMessage`, `signTransactions` (Devnet), `signAndSendTransactions` (Mainnet) with `finally` cleanup.
- `mobile/src/hooks/useMarkets.ts`, `useTrade.ts`, `useScanner.ts`, `useAlerts.ts`, `usePortfolio.ts`, `usePushNotifications.ts` — TanStack Query & mutation business logic.
- `mobile/src/components/CoinGeckoAttribution.tsx`, `FairPriceBadge.tsx`, `MarketSessionPill.tsx`, `SparklineChart.tsx`, `GlobalLoaderModal.tsx`, `AppModal.tsx`, `TradeSheetModal.tsx`, `CreateAlertModal.tsx`, `SkeletonCard.tsx` — Reusable UI components + `mobile/src/assets/icons/` for custom SVGs.
- `mobile/src/screens/MarketsScreen.tsx`, `StockDetailScreen.tsx`, `ScanScreen.tsx`, `AlertsScreen.tsx`, `PortfolioScreen.tsx` — Pure UI screens inside top-level `SafeAreaView`.

---

### Task 1: Monorepo Init, NestJS Core & CoinGecko Analyst Client

**Files:**
- Create: `/home/abuaslam/afterhours/.gitignore`
- Create: `/home/abuaslam/afterhours/api/.env.example`
- Create: `/home/abuaslam/afterhours/api/prisma/schema.prisma`
- Create: `/home/abuaslam/afterhours/api/src/main.ts`
- Create: `/home/abuaslam/afterhours/api/src/app.module.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/coingecko/coingecko.types.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/coingecko/coingecko.service.ts`
- Create: `/home/abuaslam/afterhours/api/scripts/verify-coingecko.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/coingecko/coingecko.service.spec.ts`

**Interfaces:**
- Consumes: `process.env.COINGECKO_API_KEY`, `process.env.COINGECKO_BASE_URL` (default `https://pro-api.coingecko.com/api/v3`).
- Produces:
  - `CoingeckoService.getRwaMarkets(): Promise<CachedResult<RwaMarketItem[]>>`
  - `CoingeckoService.getSolanaTokenPools(mint: string): Promise<CachedResult<SolanaPoolItem[]>>`
  - `CoingeckoService.getSolanaTokenOhlcv(poolAddress: string, timeframe: 'hour' | 'day'): Promise<CachedResult<OhlcvPoint[]>>`
  - `CoingeckoService.getWalletBalances(address: string): Promise<CachedResult<WalletBalanceItem[]>>`
  - `CoingeckoService.getWalletPnl(address: string): Promise<CachedResult<WalletPnlSummary>>`
  - `GET /health` returning `{ status: 'ok', timestamp: string }`.

- [ ] **Step 1: Initialize git monorepo and scaffold NestJS `api/`**
  - Run `git init` in `/home/abuaslam/afterhours`, scaffold `api/` with `@nestjs/cli` (strict TypeScript), install `helmet`, `class-validator`, `class-transformer`, `@nestjs/config`, `@nestjs/throttler`, `@nestjs/schedule`, `prisma`, `@prisma/client`, `@solana/web3.js`, `tweetnacl`, `bs58`, `expo-server-sdk`.
  - Add root `.gitignore` excluding `.env`, `.env.*` (except `.env.example`), `node_modules`, `dist`, `*.jks`, `*.keystore`, `*.apk`.
  - Create `api/.env.example` listing `PORT`, `DATABASE_URL`, `COINGECKO_API_KEY`, `COINGECKO_BASE_URL`, `SOLANA_MAINNET_RPC_URL`, `SOLANA_DEVNET_RPC_URL`, `DEVNET_SPONSOR_PRIVATE_KEY`, `VISION_API_KEY`, `DEMO_WALLET_ADDRESS`, `REF_STOCK_API_KEY`.

- [ ] **Step 2: Define Prisma schema (`api/prisma/schema.prisma`)**
  - Models: `PushDevice` (`walletAddress` unique, `expoPushToken`, `updatedAt`), `Alert` (`id`, `walletAddress`, `symbol`, `side` `'BUY' | 'SELL'`, `triggerType` `'SPREAD_PCT' | 'TARGET_PRICE'`, `thresholdValue`, `isActive`, `lastTriggeredAt`, `createdAt`), `AuthNonce` (`walletAddress` unique, `nonce`, `expiresAt`).
  - Run `npx prisma generate && npx prisma db push`. Expected: SQLite dev DB created cleanly.

- [ ] **Step 3: Write failing unit tests for `CoingeckoService` (`coingecko.service.spec.ts`)**
  ```ts
  describe('CoingeckoService', () => {
    it('caches successful RWA market responses within TTL and sends x-cg-pro-api-key header', async () => { /* asserts 1 fetch across 2 calls and header match */ });
    it('serves stale cached data with stale=true when CoinGecko returns 429', async () => { /* seeds cache, advances past TTL, mocks 429, asserts stale: true and preserved payload */ });
    it('never leaks COINGECKO_API_KEY in thrown error messages', async () => { /* mocks 500, asserts error message does not contain key */ });
  });
  ```

- [ ] **Step 4: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- coingecko.service.spec.ts`
  - Expected: FAIL (`CoingeckoService` not implemented).

- [ ] **Step 5: Implement `CoingeckoService`, `main.ts`, `app.module.ts`, and `verify-coingecko.ts`**
  - Implement typed `CoingeckoService` with `Map<string, { data, expiresAt }>` TTL cache (`45_000`ms markets/pools, `120_000`ms portfolio/PnL), stale-on-429/5xx fallback, and sanitized errors.
  - Wire Helmet, CORS, global `ValidationPipe({ whitelist: true, transform: true })`, `ThrottlerModule` (`60` req/min default), and `/health` endpoint.
  - Create `api/scripts/verify-coingecko.ts` to inspect live CoinGecko Analyst RWA + Solana pool responses once the key arrives (verifying exact Solana mints and whether a reference price field is present).

- [ ] **Step 6: Run tests and verify pass**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- coingecko.service.spec.ts`
  - Expected: PASS (all 3 specs green).

- [ ] **Step 7: Commit**
  - `git add .gitignore api/ && git commit -m "feat(api): initialize NestJS core, Prisma schema, and cached CoinGecko service"`

---

### Task 2: NestJS Markets, Fair-Price Spread Engine & Issuer Comparison

**Files:**
- Create: `/home/abuaslam/afterhours/api/src/modules/markets/stock-catalog.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/markets/spread-calculator.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/markets/markets.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/markets/markets.controller.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/markets/markets.module.ts`
- Modify: `/home/abuaslam/afterhours/api/src/app.module.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/markets/spread-calculator.spec.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/markets/markets.service.spec.ts`

**Interfaces:**
- Consumes: `CoingeckoService.getRwaMarkets()`, `getSolanaTokenPools()`, `getSolanaTokenOhlcv()`.
- Produces:
  - `MarketsService.getAllStocks(): Promise<StocksFeedResponse>` (`marketSession`, `updatedAt`, `stale`, `attribution`, `stocks: StockSummary[]`)
  - `MarketsService.getStockDetail(symbol: string): Promise<StockDetailResponse>` (includes `issuers: IssuerQuote[]`, `recommendedIssuer`, `buyStatus`, `sellStatus`, `liquidityGrade`)
  - `MarketsService.getStockChart(symbol: string, range: '24H' | '7D'): Promise<ChartResponse>`
  - `GET /markets/stocks`, `GET /markets/stocks/:symbol`, `GET /markets/stocks/:symbol/chart?range=24H|7D`.

- [ ] **Step 1: Write failing tests for spread math, US session clock, and fallback safety**
  ```ts
  describe('spread-calculator', () => {
    it('classifies Buy ON_SALE at <= -0.75%, FAIR_PRICE between -0.75% and +1.25%, OVERPRICED at >= +1.25%', () => { /* exact boundary assertions */ });
    it('classifies Sell SELL_PREMIUM at >= +1.00%, FAIR_PRICE between -1.00% and +1.00%, DISCOUNT_WARNING at <= -1.00%', () => { /* exact boundary assertions */ });
    it('grades liquidity DEEP >= 500_000, MODERATE 100_000..499_999, THIN < 100_000', () => { /* assertions */ });
    it('returns null spreadPct safely (never NaN/Infinity) when referencePrice is 0 or missing', () => { /* assertions */ });
    it('detects US Market OPEN (Mon-Fri 09:30-16:00 ET), AFTER_HOURS, and WEEKEND', () => { /* fixed Date assertions */ });
  });
  ```
  - Also write `markets.service.spec.ts` testing issuer auto-selection (picks lowest spread among `DEEP`/`MODERATE` pools) and graceful handling when one issuer's pool lookup fails.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- markets`
  - Expected: FAIL.

- [ ] **Step 3: Implement `stock-catalog.ts`, `spread-calculator.ts`, `markets.service.ts`, and `markets.controller.ts`**
  - Define launch catalog (`NVDA`, `TSLA`, `AAPL`, `SPY`, `QQQ`, `AMZN`, `MSFT`, `GOOGL`, `META`, `COIN`, `GLD`, plus verified Solana consumer stocks from the Day 1 CoinGecko spike) with Solana SPL mint addresses per issuer (xStocks / Ondo).
  - Include optional reference-price fallback helper (only invoked if CoinGecko RWA payload lacks a separate underlying equity price; never crashes if unavailable).
  - Attach `attribution: { text: 'Powered by CoinGecko', url: 'https://www.coingecko.com' }` on every markets response.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- markets`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add api/src/modules/markets api/src/app.module.ts && git commit -m "feat(api): add Markets module, Fair-Price spread engine, and issuer comparison"`

---

### Task 3: NestJS Trade Quote, Jupiter v6 Swap Builder & Sponsored Devnet Relayer

**Files:**
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/dto/trade.dto.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/jupiter.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/devnet-relayer.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/trade.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/trade.controller.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/trade/trade.module.ts`
- Modify: `/home/abuaslam/afterhours/api/src/app.module.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/trade/devnet-relayer.service.spec.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/trade/trade.service.spec.ts`

**Interfaces:**
- Consumes: `MarketsService.getStockDetail(symbol)` for mint resolution + spread snapshot; `process.env.DEVNET_SPONSOR_PRIVATE_KEY`, `SOLANA_DEVNET_RPC_URL`.
- Produces:
  - `POST /trade/quote` (`{ symbol, side: 'BUY'|'SELL', amount, payAsset: 'USDC'|'SOL', network: 'devnet'|'mainnet', issuerId? }`) → `TradeQuoteResponse` (`inAmount`, `outAmount`, `priceImpactPct`, `spreadPct`, `fairPriceStatus`, `minReceived`, `rawJupiterQuote?`)
  - `POST /trade/build-swap` (`{ userPublicKey, rawJupiterQuote }`) → `{ serializedTransactionBase64: string, lastValidBlockHeight: number }`
  - `POST /trade/build-devnet-test` (`{ userPublicKey, symbol, side, amount, payAsset, spreadPct }`) → `{ serializedTransactionBase64: string, memoText: string, sponsorPublicKey: string }`
  - `POST /trade/submit-devnet-test` (`{ signedTransactionBase64: string, userPublicKey: string }`) → `{ signature: string, explorerUrl: string, memoText: string }`.

- [ ] **Step 1: Write failing security & unit tests (`devnet-relayer.service.spec.ts`, `trade.service.spec.ts`)**
  ```ts
  describe('DevnetRelayerService (Security Gate)', () => {
    it('builds a Devnet Memo transaction with sponsor as feePayer and user as required signer', async () => { /* asserts feePayer === sponsor, 1 instruction === MEMO_PROGRAM_ID */ });
    it('REJECTS any transaction containing a SystemProgram transfer or non-Memo instruction attempting to drain sponsor SOL', async () => { /* crafts tx with SystemProgram.transfer from sponsor, asserts BadRequestException */ });
    it('REJECTS any transaction where sponsor is writable on an instruction other than feePayer', async () => { /* asserts BadRequestException */ });
    it('co-signs a valid user-signed Memo tx and returns signature + devnet explorerUrl', async () => { /* mocks connection.sendRawTransaction, asserts ?cluster=devnet URL */ });
  });
  ```
  - In `trade.service.spec.ts`: test both `BUY` (`USDC`/`SOL` → stock mint) and `SELL` (stock mint → `USDC`/`SOL`) quote construction and validation rejecting `amount <= 0`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- trade`
  - Expected: FAIL.

- [ ] **Step 3: Implement `JupiterService`, `DevnetRelayerService`, `TradeService`, and `TradeController`**
  - `DevnetRelayerService.verifySafeMemoTransaction(tx, userPubkey)` MUST verify: `tx.feePayer.equals(sponsor.publicKey)`, `tx.instructions.length === 1`, `tx.instructions[0].programId.equals(MEMO_PROGRAM_ID)`, memo starts with `AfterHours|`, and user signature is valid before `tx.partialSign(sponsor)` + broadcast.
  - Apply strict `@Throttle({ default: { limit: 10, ttl: 60_000 } })` on `/trade/build-devnet-test` and `/trade/submit-devnet-test`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- trade`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add api/src/modules/trade api/src/app.module.ts && git commit -m "feat(api): add Buy/Sell Jupiter trade builder and security-hardened Devnet sponsor relayer"`

---

### Task 4: NestJS Camera Scanner, Wallet-Signed Push Alerts & Portfolio/SGT Modules

**Files:**
- Create: `/home/abuaslam/afterhours/api/src/modules/scanner/brand-map.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/scanner/scanner.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/scanner/scanner.controller.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/scanner/scanner.module.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/alerts/wallet-auth.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/alerts/alerts.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/alerts/alerts.controller.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/alerts/alerts.module.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/portfolio/seeker-sgt.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/portfolio/portfolio.service.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/portfolio/portfolio.controller.ts`
- Create: `/home/abuaslam/afterhours/api/src/modules/portfolio/portfolio.module.ts`
- Modify: `/home/abuaslam/afterhours/api/src/app.module.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/scanner/scanner.service.spec.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/alerts/alerts.service.spec.ts`
- Test: `/home/abuaslam/afterhours/api/src/modules/portfolio/portfolio.service.spec.ts`

**Interfaces:**
- Consumes: `CoingeckoService`, `MarketsService`, `PrismaService`, `expo-server-sdk`.
- Produces:
  - `POST /scanner/identify` (`{ barcode?, qrText?, imageBase64?, sampleBrand? }`) → `ScanIdentifyResponse` (`{ tier: 'DIRECT' | 'ETF_PROXY' | 'UNLISTED', detectedBrand, matchedSymbol?, proxyReason?, stockDetail? }`)
  - `POST /alerts/auth-challenge` (`{ walletAddress }`) → `{ nonce, message }`
  - `POST /alerts` (`{ walletAddress, signatureBase58, nonce, expoPushToken, symbol, side, triggerType, thresholdValue }`) → `AlertDto`
  - `GET /alerts?walletAddress=...` → `{ alerts: AlertDto[], limit: number | null, isSeekerVerified: boolean }`
  - `DELETE /alerts/:id` (wallet-signature verified)
  - `POST /alerts/test-push` (`{ walletAddress, expoPushToken, symbol? }`) → `{ delivered: boolean }`
  - `GET /portfolio/:address?mode=connected|demo` → `PortfolioResponse` (`tokenizedStocks`, `crypto`, `totalUsd`, `realizedPnlUsd`, `unrealizedPnlUsd`, `isDemoPreview`, `isSeekerVerified`, `attribution`).

- [ ] **Step 1: Write failing tests for Scanner 3-tier resolution, Alerts Ed25519 auth + cron trigger, and Portfolio demo preview**
  ```ts
  describe('ScannerService', () => {
    it('resolves Nvidia / Apple to tier DIRECT with live StockDetailResponse', async () => {});
    it('resolves Nike / Starbucks / Coca-Cola (if not directly tokenized) to tier ETF_PROXY with SPYx', async () => {});
    it('returns HTTP-200 tier UNLISTED cleanly for unrecognized barcode "000000000000"', async () => {});
  });
  describe('AlertsService', () => {
    it('verifies Ed25519 Solana signature and enforces 3-alert cap for non-Seeker wallets (unlimited for SGT holders)', async () => {});
    it('triggers Expo Push payload containing deep-link { symbol, side } when Buy spread crosses <= threshold or Sell spread >= threshold', async () => {});
  });
  describe('PortfolioService', () => {
    it('returns live CoinGecko Wallet PnL for allowlisted public demo wallet when mode=demo', async () => {});
  });
  ```

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test -- scanner alerts portfolio`
  - Expected: FAIL.

- [ ] **Step 3: Implement `ScannerModule`, `AlertsModule`, and `PortfolioModule`**
  - `brand-map.ts`: 40+ top consumer brands + UPC prefixes + receipt keywords mapped cleanly to Direct Stock or `SPYx`/`QQQx` ETF proxy; optional server-side vision API fallback (`VISION_API_KEY`) for raw camera photos + OpenFoodFacts UPC lookup for barcodes.
  - `wallet-auth.service.ts`: Verifies Ed25519 signature via `tweetnacl.sign.detached.verify` against stored unexpired nonce in Prisma.
  - `alerts.service.ts`: `@Cron('*/60 * * * * *')` checks active alerts against `MarketsService.getAllStocks()`, sends Expo Push notification with `{ data: { symbol, side } }` and respects a 15-minute per-alert cooldown; `test-push` sends an immediate real Expo Push notification for judges.
  - `seeker-sgt.service.ts`: Checks connected Solana address for verified Seeker Genesis Token (Token-2022 mint / official SDK) with safe `false` fallback on RPC error.

- [ ] **Step 4: Run full backend test suite**
  - Run: `npm --prefix /home/abuaslam/afterhours/api test`
  - Expected: ALL backend tests PASS.

- [ ] **Step 5: Commit**
  - `git add api/src/modules/scanner api/src/modules/alerts api/src/modules/portfolio api/src/app.module.ts && git commit -m "feat(api): add 3-tier Camera Scanner, wallet-signed Push Alerts, and Portfolio/SGT modules"`

---

### Task 5: Official Solana Mobile Expo Scaffold, Design Tokens, Firebase/EAS & MWA Shell

**Files:**
- Create: `/home/abuaslam/afterhours/mobile/` (scaffolded via `npx solana-mobile@latest create`)
- Modify: `/home/abuaslam/afterhours/mobile/app.json` (Android package `com.afterhours.solana`, EAS `projectId`, `googleServicesFile: "./google-services.json"`, camera + notification permissions, URL scheme `afterhours://`)
- Create: `/home/abuaslam/afterhours/mobile/tailwind.config.js`
- Create: `/home/abuaslam/afterhours/mobile/src/constants/colors.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/types/api.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/services/apiClient.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/storage/localStorage.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/store/useWalletStore.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/store/useLoaderStore.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/store/useTradeSheetStore.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/useMobileWalletSession.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/components/AppModal.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/components/GlobalLoaderModal.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/components/CoinGeckoAttribution.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/assets/icons/` (CoinGecko mark + tab/status SVG icons)
- Test: `/home/abuaslam/afterhours/mobile/src/hooks/useMobileWalletSession.spec.ts`

**Interfaces:**
- Consumes: `EXPO_PUBLIC_API_URL` (public HTTPS backend URL; zero private keys).
- Produces:
  - `useWalletStore`: `{ publicKey, authToken, networkMode: 'devnet' | 'mainnet', connectState, setSession, setNetworkMode, clearSession }` (defaults `networkMode` to `'devnet'`).
  - `useMobileWalletSession()`: `{ connect(), disconnect(), signMessage(msg), signDevnetTransaction(txBase64), signAndSendMainnetTransaction(txBase64) }`.
  - `useLoaderStore`: `{ visible, message, show(msg), hide() }`.
  - `AppModal`, `GlobalLoaderModal`, `CoinGeckoAttribution`.

- [ ] **Step 1: Scaffold `mobile/` using official Solana Mobile CLI**
  - Run `npx solana-mobile@latest create` inside `/home/abuaslam/afterhours` targeting `mobile/` (Expo React Native template with MWA + crypto polyfills).
  - Install `nativewind`, `tailwindcss`, `zustand`, `@tanstack/react-query`, `expo-camera`, `expo-notifications`, `expo-haptics`, `react-native-svg`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context`, `lucide-react-native`, `bs58`.

- [ ] **Step 2: Configure NativeWind tokens, `@/constants/colors.ts`, `@/` tsconfig aliases, and Firebase/EAS**
  - Define obsidian fintech tokens in `tailwind.config.js` (`bg-canvas`, `bg-surface`, `bg-surface-elevated`, `border-hairline`, `text-primary`, `text-secondary`, `brand-emerald`, `brand-amber`, `brand-crimson`, `brand-accent`) and mirror hex values in `src/constants/colors.ts`.
  - Place Firebase `google-services.json` in `mobile/` and configure `app.json` (`expo-notifications`, `expo-camera`, `android.googleServicesFile`, EAS `extra.eas.projectId`).

- [ ] **Step 3: Write failing test for `useMobileWalletSession` cancellation & `finally` loader cleanup**
  ```ts
  describe('useMobileWalletSession', () => {
    it('always hides GlobalLoader in finally when MWA signTransactions throws cancellation error', async () => { /* mocks MWA rejection, asserts loader.hide() called and friendly error returned */ });
    it('defaults networkMode to devnet for $0 testing', () => { /* asserts initial store state */ });
  });
  ```

- [ ] **Step 4: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- useMobileWalletSession`
  - Expected: FAIL.

- [ ] **Step 5: Implement 5-layer foundation, MWA hook, bottom tab shell (`Markets`, `Scan`, `Alerts`, `Portfolio`), and reusable modals**
  - Zero `React.FC`, zero `StyleSheet.create`, zero `Alert.alert`, zero barrel `index.ts`.
  - Verify `npx expo run:android` builds and connects to wallet on user's physical Android phone via USB!

- [ ] **Step 6: Run tests and TypeScript check**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- useMobileWalletSession && npx --prefix /home/abuaslam/afterhours/mobile tsc --noEmit`
  - Expected: PASS, zero TS errors.

- [ ] **Step 7: Commit**
  - `git add mobile/ && git commit -m "feat(mobile): scaffold Solana Mobile Expo app with NativeWind tokens, MWA session, and FCM config"`

---

### Task 6: Mobile Markets Feed, Stock Detail, Issuer Comparison & Charts

**Files:**
- Create: `/home/abuaslam/afterhours/mobile/src/services/marketsService.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/useMarkets.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/components/FairPriceBadge.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/components/MarketSessionPill.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/components/SparklineChart.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/components/SkeletonCard.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/screens/MarketsScreen.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/screens/StockDetailScreen.tsx`
- Test: `/home/abuaslam/afterhours/mobile/src/components/FairPriceBadge.spec.tsx`

**Interfaces:**
- Consumes: `GET /markets/stocks`, `GET /markets/stocks/:symbol`, `GET /markets/stocks/:symbol/chart`; `useTradeSheetStore.open({ symbol, side, issuerId })`.
- Produces:
  - `useMarketsFeed()`, `useStockDetail(symbol)`, `useStockChart(symbol, range)`
  - `MarketsScreen` (live US session pill, search/filter tabs: `All` / `On Sale` / `ETFs`, skeleton cards, Fair-Price badge, liquidity dot, CoinGecko attribution)
  - `StockDetailScreen` (reference vs. Solana live price comparison, `react-native-svg` 24H/7D chart, side-by-side Issuer Picker, Buy & Sell CTAs, Set Deal Alert CTA, CoinGecko attribution).

- [ ] **Step 1: Write failing test for `FairPriceBadge` across Buy & Sell statuses and null spread**
  ```tsx
  describe('FairPriceBadge', () => {
    it('renders "ON SALE" with emerald token for Buy discount and "SELL PREMIUM" for Sell premium', () => {});
    it('renders "LIVE QUOTE" gracefully without NaN when spreadPct is null', () => {});
  });
  ```

- [ ] **Step 2: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- FairPriceBadge`
  - Expected: FAIL.

- [ ] **Step 3: Implement `marketsService.ts`, `useMarkets.ts`, UI components, `MarketsScreen`, and `StockDetailScreen`**
  - Strictly skeleton loaders while fetching (no blocking `GlobalLoader` on reads); tabular numerals for prices; tactile press compression on cards/buttons; visible `CoinGeckoAttribution` on both screens.

- [ ] **Step 4: Run tests and TypeScript check**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- FairPriceBadge && npx --prefix /home/abuaslam/afterhours/mobile tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add mobile/src && git commit -m "feat(mobile): add Markets feed, Fair-Price Guard badges, charts, and Stock Detail screen"`

---

### Task 7: Mobile 1-Tap Buy & Sell Trade Sheet (Sponsored Devnet + Mainnet Jupiter)

**Files:**
- Create: `/home/abuaslam/afterhours/mobile/src/services/tradeService.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/useTrade.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/components/TradeSheetModal.tsx`
- Test: `/home/abuaslam/afterhours/mobile/src/hooks/useTrade.spec.ts`

**Interfaces:**
- Consumes: `useWalletStore`, `useMobileWalletSession`, `useLoaderStore`, `POST /trade/quote`, `POST /trade/build-swap`, `POST /trade/build-devnet-test`, `POST /trade/submit-devnet-test`, `localStorage.saveDevnetTrade()`.
- Produces:
  - `useTradeQuote(params)`
  - `useExecuteTrade()` — orchestrates `GlobalLoader.show()` → Devnet `signTransactions` + relay OR Mainnet `signAndSendTransactions` → saves local Devnet test record → `GlobalLoader.hide()` in `finally`.
  - `TradeSheetModal` — Buy/Sell segmented toggle, Devnet/Mainnet mode badge + switcher, amount chips (`$5/$10/$25/$50` Buy; `25%/50%/75%/MAX` Sell), Fair-Price Guard warning banner, informational jurisdiction footer, confirmation receipt with clickable Solana Explorer link.

- [ ] **Step 1: Write failing tests for `useTrade` (zero-balance Sell guard, Devnet relay flow, MWA cancel cleanup)**
  ```ts
  describe('useTrade', () => {
    it('disables Sell submission and prevents NaN when user stock balance is 0', () => {});
    it('executes Sponsored Devnet Buy flow: build-devnet-test -> MWA signTransactions -> submit-devnet-test -> saves Devnet position -> hides loader', async () => {});
    it('clears GlobalLoader in finally and preserves input state if user cancels MWA signature', async () => {});
  });
  ```

- [ ] **Step 2: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- useTrade`
  - Expected: FAIL.

- [ ] **Step 3: Implement `tradeService.ts`, `useTrade.ts`, and `TradeSheetModal.tsx`**
  - Ensure Sell percentage chips compute cleanly from actual held stock balance (combining Mainnet balance or local Devnet Test balance when in Devnet mode so judges can Buy a Devnet test position and immediately Sell 50%/MAX back!).

- [ ] **Step 4: Run tests and verify on physical Android phone**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- useTrade && npx --prefix /home/abuaslam/afterhours/mobile tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add mobile/src && git commit -m "feat(mobile): add 1-tap Buy & Sell Trade Sheet with Sponsored Devnet and Mainnet Jupiter modes"`

---

### Task 8: Mobile Camera "Scan-to-Own" & Firebase Remote Push Alerts

**Files:**
- Create: `/home/abuaslam/afterhours/mobile/src/services/scannerService.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/services/alertsService.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/useScanner.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/useAlerts.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/usePushNotifications.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/components/CreateAlertModal.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/screens/ScanScreen.tsx`
- Create: `/home/abuaslam/afterhours/mobile/src/screens/AlertsScreen.tsx`
- Test: `/home/abuaslam/afterhours/mobile/src/hooks/usePushNotifications.spec.ts`

**Interfaces:**
- Consumes: `POST /scanner/identify`, `/alerts/*`, `useMobileWalletSession.signMessage`, `useTradeSheetStore.open`.
- Produces:
  - `ScanScreen` — `expo-camera` live barcode/QR scanner + capture brand photo button + haptic feedback + 3 emulator/demo sample scan cards (*Nvidia Box*, *Apple Receipt*, *Coca-Cola Can*) + 3-tier Result Card (`DIRECT`, `ETF_PROXY` explaining S&P 500 `SPYx`, `UNLISTED`).
  - `AlertsScreen` & `CreateAlertModal` — Buy Discount & Sell Premium alert creation signed via MWA, active alert management, `"Send Test Deal Alert"` button triggering real Firebase FCM push.
  - `usePushNotifications()` — registers Android notification channel (`deal-alerts`, max importance), obtains Expo Push Token, handles **both** foreground/background tap AND cold-start `getLastNotificationResponseAsync()` to open `TradeSheetModal` with `{ symbol, side }`.

- [ ] **Step 1: Write failing test for cold-start push deep-link routing**
  ```ts
  describe('usePushNotifications', () => {
    it('routes cold-start notification response with { symbol: "NVDA", side: "BUY" } directly into TradeSheetStore.open()', async () => {});
    it('ignores malformed notification payloads without throwing', async () => {});
  });
  ```

- [ ] **Step 2: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- usePushNotifications`
  - Expected: FAIL.

- [ ] **Step 3: Implement scanner & alerts services, hooks, `CreateAlertModal`, `ScanScreen`, and `AlertsScreen`**
  - Request Android Camera & Post Notifications permissions cleanly with custom explanatory UI if denied.

- [ ] **Step 4: Run tests and TypeScript check**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- usePushNotifications && npx --prefix /home/abuaslam/afterhours/mobile tsc --noEmit`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add mobile/src && git commit -m "feat(mobile): add Camera Scan-to-Own and Firebase FCM remote deal push alerts with cold-start deep-linking"`

---

### Task 9: Mobile Unified Portfolio, Live Demo Wallet Preview & Seeker Genesis Pro Badge

**Files:**
- Create: `/home/abuaslam/afterhours/mobile/src/services/portfolioService.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/hooks/usePortfolio.ts`
- Create: `/home/abuaslam/afterhours/mobile/src/screens/PortfolioScreen.tsx`
- Test: `/home/abuaslam/afterhours/mobile/src/hooks/usePortfolio.spec.ts`

**Interfaces:**
- Consumes: `GET /portfolio/:address?mode=connected|demo`, `localStorage.getDevnetTrades()`, `useTradeSheetStore.open`.
- Produces:
  - `PortfolioScreen` — Total portfolio value, realized/unrealized PnL header, **Seeker Genesis Pro** verification badge (with graceful preview for non-Seeker devices), **"Preview Live Mainnet Wallet"** toggle (shows real CoinGecko Wallet Balances & PnL for judges with `$0` wallets), separated **Tokenized Stocks** (each with direct Buy/Sell buttons), **Crypto**, and **Devnet Test Orders** sections, plus CoinGecko attribution.

- [ ] **Step 1: Write failing test for `usePortfolio` demo-preview toggle and Devnet position merging**
  ```ts
  describe('usePortfolio', () => {
    it('queries mode=demo when preview toggle is active even if connected wallet has $0 balance', async () => {});
    it('merges local Devnet Test positions when in devnet mode without polluting Mainnet PnL totals', async () => {});
  });
  ```

- [ ] **Step 2: Run test to verify failure**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test -- usePortfolio`
  - Expected: FAIL.

- [ ] **Step 3: Implement `portfolioService.ts`, `usePortfolio.ts`, and `PortfolioScreen.tsx`**

- [ ] **Step 4: Run full mobile test suite**
  - Run: `npm --prefix /home/abuaslam/afterhours/mobile test && npx --prefix /home/abuaslam/afterhours/mobile tsc --noEmit`
  - Expected: ALL mobile tests PASS, zero TS errors.

- [ ] **Step 5: Commit**
  - `git add mobile/src && git commit -m "feat(mobile): add Unified Portfolio, Live Demo Wallet PnL preview, and Seeker Genesis Pro badge"`

---

### Task 10: Public HTTPS Deployment, Release APK Build, Secret-Leak Audit & Submission Pack

**Files:**
- Create: `/home/abuaslam/afterhours/README.md`
- Create: `/home/abuaslam/afterhours/api/Dockerfile` (or `render.yaml` for 1-click free HTTPS deploy)
- Create: `/home/abuaslam/afterhours/scripts/audit-apk-secrets.sh`
- Create: `/home/abuaslam/afterhours/docs/demo-video-script.md`

**Interfaces:**
- Consumes: Deployed public HTTPS backend URL, signed release `.apk`, real CoinGecko Analyst key on backend, funded free Devnet sponsor wallet.
- Produces: Verified cold-installed release `.apk`, passing secret-leak audit, submission-ready README (setup steps, `.env.example`, *"How Coingecko API is used"*, *"How Solana Mobile is used"*, screenshots/GIFs, GitHub Release APK link), and ≤3-minute demo script.

- [ ] **Step 1: Deploy `api/` to public HTTPS free tier & fund free Devnet sponsor wallet**
  - Generate Devnet-only keypair (`solana-keygen`), fund via free Devnet faucet, set backend env vars on Render/Railway/Fly.io (`COINGECKO_API_KEY`, `DEVNET_SPONSOR_PRIVATE_KEY`, `DEMO_WALLET_ADDRESS`, `DATABASE_URL`).
  - Verify `curl https://<your-api-url>/health` and `curl https://<your-api-url>/markets/stocks` return HTTP 200 with live CoinGecko data.

- [ ] **Step 2: Build release Android `.apk` pointed at public HTTPS backend**
  - Set `EXPO_PUBLIC_API_URL=https://<your-api-url>` in release build env.
  - Run `cd /home/abuaslam/afterhours/mobile/android && ./gradlew assembleRelease` (or EAS Android APK preview profile).
  - Verify `app-release.apk` is produced cleanly.

- [ ] **Step 3: Run automated APK & Git secret-leak audit (`scripts/audit-apk-secrets.sh`)**
  - Decompress/strings-scan `app-release.apk` and `git log -p` verifying **zero** matches for `COINGECKO_API_KEY` value (`CG-...`), `DEVNET_SPONSOR_PRIVATE_KEY`, `VISION_API_KEY`, or private PEM blocks.
  - Expected: EXIT 0 (`CLEAN: zero private secrets found in APK or git history`).

- [ ] **Step 4: Cold-install QA on physical Android phone via USB**
  - Install `app-release.apk` via `adb install -r`, turn off local dev server, and verify end-to-end:
    1. Markets feed loads live CoinGecko RWA prices + US Market clock + CoinGecko attribution.
    2. Camera scans a physical brand/barcode and resolves Direct Stock / ETF Proxy (`SPYx`).
    3. Test Deal Alert sends real Firebase push notification while app is closed; tapping notification deep-links into Trade Sheet.
    4. Wallet connects via MWA, signs Sponsored Devnet Buy & Sell with `$0` balance, and returns clickable Solana Devnet Explorer tx links.
    5. Portfolio shows live CoinGecko Wallet PnL via connected wallet & Demo Preview toggle.

- [ ] **Step 5: Write submission README, capture screenshots & 3-minute demo script, publish GitHub Release**
  - Ensure README explicitly includes: installable APK GitHub Release link, setup steps, `.env.example` note, *"How Coingecko API is used"*, *"How Solana Mobile is used"*, `google-services.json` public-config note, and 2–4 screenshots/GIFs.

- [ ] **Step 6: Final commit & push**
  - `git add README.md api/Dockerfile scripts/audit-apk-secrets.sh docs/demo-video-script.md && git commit -m "chore: add deployment config, APK secret audit, README, and demo script"`

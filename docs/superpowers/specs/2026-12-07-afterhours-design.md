# AfterHours — Product & Technical Design Document

**Target Event:** Superteam Earn × CoinGecko API — *Long Tail: Seeker Mobile Apps*  
**Submission Deadline:** December 15, 2026  
**Winner Announcement:** December 22, 2026  
**Selected Approach:** Approach A — *Focused Flagship* (with native Android Home-Screen Widget kept strictly as a Day 7 stretch goal only if all core features pass QA)

---

## 1. Intent & The Why

Global retail investors trade billions of dollars per week in 24/7 tokenized US stocks on Solana (`NVDAx`, `TSLAx`, `AAPLx`/`AAPLon`, `SPYx`, `AMZNx`, `COINx`, `GOOGLx`, `METAx`, `MSFTx`, `QQQx`, `GLDx`, etc.)—especially outside the US where traditional US brokerage access is slow, expensive, or restricted.

**The core pain ("migraine"):** When US equity markets close (evenings and weekends), Solana DEX pools for tokenized stocks routinely drift **1%–8% away from the real reference stock price**, and liquidity splits across issuers (e.g., Backed/xStocks vs. Ondo). Retail users swapping inside ordinary wallets blindly overpay on wide spreads, miss weekend discounts, or miss selling into overpriced after-hours premiums.

**AfterHours** is a native Solana Android app engineered specifically for phone habits:
1. **Fair-Price Guard & Issuer Picker:** Compares live Solana pool prices against the real Wall Street reference stock price, grades pool liquidity, and auto-selects the best issuer before you Buy or Sell.
2. **Camera "Scan-to-Own":** Point the camera at a real-world brand logo, product package, barcode, or store receipt (Apple, Nvidia, Tesla, Coca-Cola, Amazon, Nike, etc.) to instantly inspect its live tokenized stock spread (or S&P 500/Nasdaq ETF proxy if not individually tokenized) and Buy/Sell in 1 tap.
3. **After-Hours Deal Push Alerts (True Remote Push via Firebase FCM + Expo EAS):** Set discount (Buy) or premium (Sell) triggers tied to your Solana wallet; NestJS monitors CoinGecko every 60 seconds and fires true background Android push notifications that deep-link straight into a pre-filled 1-tap trade sheet.
4. **1-Tap Buy & Sell via Mobile Wallet Adapter (Mainnet + Sponsored Devnet Mode):** Executes real Mainnet Jupiter Buy/Sell swaps via MWA (`signAndSendTransactions`), AND includes a NestJS-sponsored Devnet Test Order mode (`signTransactions` + backend Devnet fee-payer relay) so any judge testing on an emulator with a `$0` Fake Wallet gets a 100% real, verifiable on-chain Solana transaction with zero funding errors.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Clear every hard hackathon judging bar on the first try when a judge installs the release `.apk`.
- Showcase CoinGecko's Analyst API endpoints (**RWA / tokenized stocks**, **Solana on-chain token prices & DEX pools**, **OHLCV**, **Wallet Balances & Wallet PnL**) visibly with mandatory CoinGecko attribution everywhere data appears.
- Deliver genuine phone-native workflows (camera scanning, true background remote push alerts with deep-link trade execution, haptic feedback, biometric MWA signing).
- Keep all private secrets (`COINGECKO_API_KEY`, Devnet fee-payer keypair, vision API key, FCM v1 service account) 100% isolated on the NestJS backend / EAS secrets—never bundled in the APK or committed to Git.
- Ship a deployed HTTPS backend and signed release `.apk` by Day 6 (Dec 13), leaving Day 7 (Dec 14) for full QA, 3-minute demo video recording, and README polish.

### Non-Goals (Strictly Cut for v1)
- Custom Solana smart contracts / Rust Anchor programs (Jupiter Swap API + Solana Memo program cover all on-chain flows).
- iOS builds or Apple App Store deployment (Android / Solana Seeker native only).
- Web app / PWA wrapper (explicitly disqualified).
- Email/password accounts or custodial wallets (wallet-first identity via MWA only).
- Complex pro-trader charting (indicators, drawing tools, multi-pane layouts).
- Native Android Home-Screen Widget in core scope (strictly a Day 7 stretch goal only if all core flows pass QA).

### Anti-Goals (Instant Disqualification Conditions)
- Any private API key (`COINGECKO_API_KEY`, RPC secret, vision key, sponsor private key) bundled in the APK, `app.json`, client `.env`, or Git history. *(Note: Firebase's public Android client config `google-services.json` is standard Android FCM routing metadata—explicitly exempted from private-secret scanners and documented in the README; the private FCM v1 service account lives only in EAS/backend.)*
- MWA wallet connect or signing crashing on a `$0` Fake Wallet emulator or physical Android wallet.
- Missing visible CoinGecko attribution on any screen showing CoinGecko data.
- Hardcoding `localhost` in the release APK instead of a live public HTTPS backend.
- Submitting the same project to multiple hackathon tracks (strictly *Seeker Mobile Apps* only).

---

## 3. Constraints & Environment

- **Local Machine Verified:** Node `v22.23.1`, npm `10.9.8`, OpenJDK `17.0.11`, Android SDK + `adb` at `/home/abuaslam/Android/Sdk`.
- **Mandatory Scaffold:** Mobile app MUST be scaffolded via `npx solana-mobile@latest create` (Expo / React Native template) so Mobile Wallet Adapter + React Native crypto polyfills are wired per Solana Mobile standards.
- **No Expo Go:** MWA and Firebase FCM require a Custom Dev Build (`npx expo run:android`) and release APK (`./gradlew assembleRelease` or EAS Android APK profile).
- **Test Compatibility:** Primary testing on **physical Android phone via USB** (real camera, real FCM push notifications, real haptics, Phantom/Solflare/Fake Wallet), with full compatibility for Android Studio emulators (+ Solana `mock-mwa-wallet`).
- **Strict $0 Cost Constraint:** Zero real money spent on gas fees or infrastructure—uses **100% free Solana Devnet test SOL** (from Devnet faucet) for development, demo video, and sponsored Devnet testing, plus free tiers for CoinGecko Analyst hackathon key, Firebase FCM, Expo EAS, and NestJS hosting.
- **Workspace Location:** `/home/abuaslam/afterhours/` monorepo (`mobile/` for Expo app, `api/` for NestJS backend).
- **Backend Hosting:** Public HTTPS deployment (Render / Railway / Fly.io) with persistent database (PostgreSQL or SQLite volume) so the `.apk` works globally 24/7 for judges.
- **Jurisdiction Notice:** Informational non-custodial disclosure banner only (noting tokenized stocks may be restricted in certain jurisdictions such as the US), with **no IP geo-blocking** on quotes, scans, alerts, or Mainnet/Devnet flows so US-based judges can test every screen freely.

---

## 4. Approaches Considered

| Approach | Description | Trade-offs | Decision |
|---|---|---|---|
| **Approach A: Focused Flagship** | Market Fair-Price Guard + Issuer Picker + Camera Scan-to-Own (with ETF proxy) + Firebase/EAS Remote Push Alerts + 1-Tap MWA Buy & Sell (Mainnet Jupiter + Sponsored Devnet Mode) + Unified Portfolio & Live Demo Wallet Preview + Seeker Genesis Token badge | Skips native Kotlin Android Home-Screen Widget in core scope to protect the 8-day delivery schedule | **Selected** |
| **Approach B: Full Suite (+ Native Widget Day 1)** | Everything in Approach A plus a native Android Home-Screen Widget built via Expo config plugin + Kotlin | Stronger home-screen presence, but native widget lifecycles and Gradle conflicts risk burning 1–2 days | Deferred (Day 7 stretch goal only) |

---

## 5. System Architecture

```mermaid
flowchart LR
    subgraph Android["AfterHours Android App (Expo + NativeWind + MWA + FCM)"]
        UI["Screens & UI\n(Markets, Scan, Alerts, Portfolio, Buy/Sell Sheet)"]
        CAM["Expo Camera\n(Barcode + Brand Capture)"]
        PUSH["Expo Notifications + FCM\n(Background Deal Alerts + Deep-Link)"]
        MWA["Mobile Wallet Adapter\n(Connect, SignMessage, SignTx, SignAndSendTx)"]
    end

    subgraph Wallet["User Phone Wallet"]
        WAPP["Seed Vault / Phantom / Solflare\nor Solana Fake Wallet"]
    end

    subgraph Backend["NestJS Backend API (Public HTTPS)"]
        CGM["Markets & Fair-Price Module\n(TTL Cache + Spread Engine)"]
        SCAN["Brand/Barcode Resolver\n(Direct Token -> ETF Proxy -> Info)"]
        ALRT["Alert Engine + 60s Cron\n(Discount & Premium Triggers -> Expo Push)"]
        SWAP["Trade Quote, Jupiter Swap\n& Sponsored Devnet Relayer"]
        PORT["Portfolio, Wallet PnL\n& SGT Verification"]
        DB[("PostgreSQL / SQLite\n(Alerts, Push Tokens, Nonces)")]
    end

    subgraph External["External APIs & Solana"]
        CG["CoinGecko Analyst API\n(RWA, Solana Pools, OHLCV, Wallet PnL)"]
        REF["Reference Stock Quote Fallback\n(Only if CG RWA lacks ref price)"]
        JUP["Jupiter Swap API v6\n(Buy & Sell Quotes + Swaps)"]
        SOL["Solana RPC\n(Mainnet-Beta / Devnet)"]
        EPUSH["Expo Push Service -> Firebase FCM"]
    end

    UI <--> CGM
    CAM --> SCAN
    UI <--> ALRT
    UI <--> SWAP
    UI <--> PORT
    MWA <--> WAPP
    WAPP <--> SOL

    CGM --> CG
    CGM -.-> REF
    PORT --> CG
    PORT --> SOL
    SWAP --> JUP
    SWAP --> SOL
    ALRT --> DB
    ALRT --> EPUSH
    EPUSH --> PUSH
```

---

## 6. Core Feature Specifications

### 6.1 Market Feed, Fair-Price Guard & Issuer Picker
- **Curated Tokenized Stock Universe (12–18 liquid Solana tokenized stocks & ETFs):**
  - Launch baseline: `NVDA`, `TSLA`, `AAPL`, `SPY`, `QQQ`, `AMZN`, `MSFT`, `GOOGL`, `META`, `COIN`, `GLD`, plus verified liquid consumer tokenized stocks (e.g., `KO`, `MCD`, `NFLX`, `NKE`, `SBUX` if live on Solana during Day 1 CoinGecko API spike).
  - Exact Solana SPL mint addresses and pool IDs verified during Day 1 spike (`GET /rwas/markets`, `GET /rwas/{id}`, `GET /onchain/networks/solana/tokens/{address}/pools`).
- **Context-Aware Fair-Price Spread Formula (computed in NestJS):**
  - `spreadPct = ((onchainSolanaPrice - referenceStockPrice) / referenceStockPrice) * 100`
  - **In Buy Context:**
    - **ON SALE (Emerald):** `spreadPct <= -0.75%` (cheaper on Solana than Wall Street)
    - **FAIR PRICE (Blue/Neutral):** `-0.75% < spreadPct < +1.25%`
    - **OVERPRICED (Amber/Crimson):** `spreadPct >= +1.25%` (warns buyer before overpaying)
  - **In Sell Context (inverted guidance):**
    - **SELL PREMIUM (Emerald):** `spreadPct >= +1.00%` (favorable moment to sell above Wall Street price!)
    - **FAIR PRICE (Blue/Neutral):** `-1.00% < spreadPct < +1.00%`
    - **DISCOUNT WARNING (Amber/Crimson):** `spreadPct <= -1.00%` (warns seller they'd be selling below Wall Street value)
  - **Market Status Pill:** Live US equity session clock (`US Market Open` / `After-Hours` / `Weekend 24/7 Mode`).
- **Liquidity Safety Grade:** Derived from CoinGecko Solana top pools (`Deep >= $500k`, `Moderate $100k–$500k`, `Thin < $100k` with slippage warning).
- **Issuer Comparison:** Side-by-side comparison (e.g., xStocks vs. Ondo) showing price, spread %, and pool depth, auto-selecting the optimal route.
- **Mandatory Attribution:** Clean `"Powered by CoinGecko"` badge + logo wherever CoinGecko data appears.

### 6.2 Camera "Scan-to-Own" (3-Tier Brand Resolution)
- **User Flow:**
  1. Tap **Scan** tab → native Expo Camera viewfinder (with live barcode scanner + tap-to-snap logo/receipt capture).
  2. **3-Tier Resolution (`POST /scanner/identify`)** so scanning real-world grocery items or logos never feels like a dead end:
     - **Tier 1 (Direct Match):** Brand maps to a directly tokenized Solana stock (e.g., Apple → `AAPLx`, Nvidia → `NVDAx`, Tesla → `TSLAx`, Amazon → `AMZNx`, Coca-Cola → `KOx` if live). Opens Fair-Price Guard + 1-Tap Buy sheet.
     - **Tier 2 (ETF Proxy Match):** Public S&P 500 / Nasdaq-100 consumer brand not yet individually tokenized on Solana (e.g., Nike, Starbucks, McDonald's, Pepsi) → displays *"Nike (`NKE`) isn't directly tokenized on Solana yet — own it inside `SPYx` (S&P 500 ETF)!"* with live `SPYx` Fair-Price Guard + 1-Tap Buy CTA.
     - **Tier 3 (Unlisted / Private):** Friendly fallback showing brand name + option to browse live tokenized stocks.
  3. **Haptics** (`expo-haptics`) on scan lock/match.
  4. **Emulator Sample Triggers:** 3 clearly labeled test-scan buttons (*Scan Nvidia Box*, *Scan Apple Receipt*, *Scan Coca-Cola Can*) for judges running on an emulator without a webcam—hitting the exact same NestJS `/scanner/identify` pipeline.

### 6.3 After-Hours Deal Push Alerts (Firebase FCM + Expo EAS)
- **Setup:** Configure free Firebase project (`google-services.json` in `mobile/`, FCM v1 service account uploaded to EAS) + Expo EAS `projectId` in `app.json` so standalone release APKs receive true background push notifications even when closed.
- **Creation Flow:**
  - From any Stock Detail screen → tap **"Set Deal Alert"**.
  - Choose trigger:
    - **Buy Discount Alert:** Notify when spread drops `<= -X%` (or price drops below `$Y`).
    - **Sell Premium Alert:** Notify when spread rises `>= +X%` (or price rises above `$Y`).
  - Authenticated to the connected Solana wallet via a single MWA `signMessage` nonce challenge on NestJS.
- **Monitoring & Deep-Link Execution:**
  - NestJS `@Cron('*/60 * * * * *')` evaluates active alerts against cached CoinGecko RWA + pool spreads and dispatches via Expo Push → Firebase FCM.
  - Tapping the notification deep-links directly into the stock's **1-Tap Buy/Sell Sheet** pre-filled with the live quote.
  - **Judge "Send Test Deal Alert" Button:** Fires a real remote push notification from NestJS → Expo Push → FCM in 3 seconds so judges can verify background push delivery + deep-link-to-trade immediately.

### 6.4 1-Tap Buy & Sell Trade Flow (Mainnet + Sponsored Devnet Relayer)
- **Trade Sheet (Buy & Sell Toggle):**
  - **Buy Mode:** Pay in `USDC` or `SOL` → receive tokenized stock (`$5`, `$10`, `$25`, `$50`, or custom).
  - **Sell Mode:** Sell held tokenized stock → receive `USDC` or `SOL` (`25%`, `50%`, `75%`, `MAX` balance chips fetched via Solana SPL token balance / CoinGecko balances).
  - Shows live **Fair-Price Spread** (Buy/Sell context-aware), **Liquidity Grade**, **Expected Slippage**, and **Minimum Received** before signing.
- **Dual Execution Modes (clear toggle in Trade Sheet header & Settings; defaults to Devnet Mode so $0 testing and judging work instantly out of the box):**
  - **Devnet Mode (Default — $0 Gas Cost, Real On-Chain Execution):**
    - Solves the `$0` wallet fee trap with zero real money spent: NestJS holds a Devnet fee-payer keypair funded with **100% free Solana Devnet faucet SOL** (`DEVNET_SPONSOR_PRIVATE_KEY` in backend `.env`, strictly Devnet test tokens, rate-limited per wallet/IP).
    - `POST /trade/build-devnet-test` builds a real Solana Devnet transaction with the NestJS sponsor as `feePayer` and the user's wallet as signer, attaching an on-chain Solana Memo instruction (`AfterHours|BUY|NVDAx|10USDC|spread:-1.8%` or `AfterHours|SELL|...`).
    - Expo calls MWA `signTransactions` → user/judge wallet signs with `$0` balance → Expo posts the user-signed transaction to `POST /trade/submit-devnet-test` → NestJS co-signs as fee-payer and broadcasts to Solana Devnet → returns real on-chain `txSignature` + Solana Explorer (`?cluster=devnet`) link + records simulated position locally under `Devnet Test`.
  - **Mainnet Mode (Optional Toggle for Real Jupiter Swaps):**
    - NestJS `POST /trade/quote` + `POST /trade/build-swap` (Jupiter v6 Buy or Sell route with dynamic priority fees).
    - Expo calls MWA `signAndSendTransactions` → user confirms biometrically → returns real `txSignature` + Solscan/Solana Explorer link (uses user's own Mainnet wallet funds when toggled on).

### 6.5 Unified Portfolio, Live Wallet PnL & Seeker Genesis Token Perk
- **Portfolio Tab:**
  - Queries NestJS `GET /portfolio/:address` → proxies CoinGecko **Wallet Token Balances** + **Wallet PnL** endpoints.
  - Separates **Tokenized Stocks** vs. **Crypto** with 24h change, realized/unrealized PnL, and direct **Sell / Buy More** actions on each stock row.
  - **Empty / `$0` Judge Wallet Support:** Includes a clearly labeled **"Preview Live Mainnet Wallet"** toggle (querying a curated public Solana Mainnet wallet holding real tokenized stocks through CoinGecko's live Wallet Balances & Wallet PnL API) alongside the user's connected wallet + local `Devnet Test` trades. Guarantees judges always see live CoinGecko Wallet PnL data in action.
- **Seeker Genesis Token (SGT) Verification:**
  - NestJS verifies SGT ownership on the connected wallet (`@solana-mobile/skr-genesis-token` / Token-2022 check).
  - Verified Seeker holders get a **"Seeker Genesis Pro"** badge and unlocked unlimited deal alerts (free tier: 3 active alerts; gracefully previews the perk on non-Seeker devices).

---

## 7. Frontend Engineering & Visual Standards

- **5-Layer Separation (`mobile/src/`):**
  - `screens/` (or Expo Router `app/`): UI presentation only.
  - `hooks/`: TanStack Query hooks, MWA wallet actions, trade/alert mutations.
  - `store/`: Zustand state stores (wallet session, network mode, active trade sheet).
  - `services/`: Typed HTTP clients calling exclusively the NestJS backend.
  - `storage/`: AsyncStorage persistence helpers.
- **Styling & Visual Direction:**
  - **NativeWind** exclusively (zero `StyleSheet.create`, zero arbitrary hex brackets; all tokens in `tailwind.config.js` and non-Tailwind colors in `@/constants/colors`).
  - **Visual Aesthetic:** Precision obsidian mobile fintech (`#090B0F` background, `#12161E` elevated cards, `#1F2633` 1px hairline borders, tabular numerals for all financial metrics, semantic emerald/amber/crimson badges).
  - **Strict Hygiene:** Direct parameter typing (no `React.FC`), direct `@/` imports (no barrel `index.ts`), custom modal components (zero `Alert.alert`), top-level `SafeAreaView`, skeleton loaders for queries, blocking mutation loader only during signing/swap calls with `finally` cleanup, dedicated icon components (no raw inline SVG blobs in screens; never pass `className` to `@expo/vector-icons`).

---

## 8. NestJS Backend Architecture (`api/src/modules/`)

- `coingecko/`: Single typed API service holding `COINGECKO_API_KEY`, in-memory TTL cache (30–60s markets/pools, 120s portfolio/PnL), backoff handling.
- `markets/`: Live tokenized stock universe, Fair-Price spread engine (Buy & Sell contexts), liquidity grading, issuer comparison, OHLCV chart proxy.
- `scanner/`: `POST /scanner/identify` — barcode + brand-image recognition with 3-tier Direct Stock → ETF Proxy → Fallback resolver.
- `trade/`: `POST /trade/quote`, `POST /trade/build-swap` (Jupiter v6 Buy & Sell), `POST /trade/build-devnet-test` & `POST /trade/submit-devnet-test` (sponsored Devnet fee-payer relayer with strict throttling).
- `alerts/`: Wallet `signMessage` auth challenge, CRUD alerts (Buy discount & Sell premium), `POST /alerts/test-push`, 60-second `@Cron` evaluator → Expo Push Service.
- `portfolio/`: CoinGecko Wallet Balances + PnL proxy (connected wallet + curated public Mainnet demo wallet allowlist) + Seeker Genesis Token check.
- **Hardening:** Helmet, `class-validator` DTOs, `@nestjs/throttler`, sanitized error responses (zero secret leakage).

---

## 9. 7-Day Build Schedule (Dec 7–14, Buffer Dec 15)

| Day | Milestone | Key Deliverable / Gate |
|---|---|---|
| **Day 1 (Dec 7–8)** | API Spike + Scaffold + Firebase | Verify CoinGecko Analyst RWA/Solana/PnL endpoints with real key; scaffold `mobile/` (`npx solana-mobile@latest create`) & `api/` (NestJS); configure Firebase `google-services.json` + EAS; verify MWA connect/sign |
| **Day 2 (Dec 9)** | NestJS Markets + Fair-Price Engine | Live `GET /markets/stocks`, Buy/Sell spread engine, issuer comparison, OHLCV charts, caching, deployed early to public HTTPS URL |
| **Day 3 (Dec 10)** | Mobile Markets UI + Stock Detail | Obsidian fintech UI, live US market clock, Fair-Price badges, issuer picker, sparkline/chart, CoinGecko attribution |
| **Day 4 (Dec 11)** | 1-Tap Buy & Sell (Mainnet + Sponsored Devnet) | Jupiter Buy/Sell quote + swap builder + Sponsored Devnet Memo relayer + MWA `signAndSendTransactions` / `signTransactions` working end-to-end |
| **Day 5 (Dec 12)** | Camera Scan-to-Own + Remote Push Alerts | Expo Camera barcode/brand scanner + 3-tier NestJS resolver + Firebase/EAS push notifications + deep-link-to-trade + Test Alert button |
| **Day 6 (Dec 13)** | Portfolio PnL + Seeker Check + Release APK | CoinGecko Wallet PnL tab + Live Demo Wallet toggle + SGT badge; build signed release `.apk`, test cold install on clean device/emulator, run APK secret audit |
| **Day 7 (Dec 14)** | Polish, Demo Video & Submission | Record crisp ≤3-minute demo video showing camera scan, remote push alert, and live MWA Buy/Sell flow; polish README + `.env.example` + GitHub Release APK; submit on Superteam Earn 24h early |

---

## 10. Builder Calls & Settled Defaults

The following technical calls were settled during design review and are locked into this spec unless you want to change them:
1. **Sponsored Devnet Relayer:** NestJS sponsors the tiny ~0.000005 SOL Devnet network fee so a `$0` judge Fake Wallet never fails on broadcast.
2. **Informational Geo-Notice Only:** No IP geo-blocking on Mainnet quotes/swaps so US-based judges can test every screen freely.
3. **3-Tier Camera Brand Resolution:** Direct Solana tokenized stock → S&P 500/Nasdaq ETF proxy (`SPYx`/`QQQx`) for consumer brands like Nike/Starbucks/McDonald's → clean fallback.
4. **Live Public Demo Wallet Preview:** Portfolio tab includes a clearly labeled read-only preview of a real Mainnet tokenized-stock wallet so `$0` judge wallets still see live CoinGecko Wallet PnL data.
5. **Firebase Public Client Config Exemption:** `google-services.json` is standard Android FCM client routing config (documented clearly in README); all private credentials remain strictly server-side / in EAS secrets.
6. **Flexible Builder Defaults:** NestJS host (Render/Railway/Fly.io), ORM (Prisma/TypeORM), server-side vision API for brand photos, reference stock quote fallback (only if CoinGecko RWA lacks a separate Wall Street reference field), and lightweight `react-native-svg` charts.

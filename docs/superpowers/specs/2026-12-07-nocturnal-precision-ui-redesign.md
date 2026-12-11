# AfterHours — Nocturnal Precision UI/UX Redesign Spec

**Date:** December 7, 2026  
**Scope:** Complete visual, typographic, layout, and interaction overhaul of the AfterHours Solana Mobile Android app (`mobile/`).  
**Selected Approach:** Approach 1 — **Nocturnal Precision** (Signature Eclipse Reticle Design Language).

---

## 1. Intent & The Why

AfterHours is a **24/7 Fair-Price Guard & Scan-to-Own execution companion for tokenized US stocks on Solana Mobile (Seeker / Android)**—not a generic 500-token Web2/Web3 list app. When Wall Street closes, Solana DEX pools drift 1%–8% away from reference stock prices. The app exists to surface those spreads at a glance, compare issuers (`xStocks` vs. `Ondo`), turn real-world brand scans into instant quotes, alert on spread thresholds, and execute 1-tap swaps via Mobile Wallet Adapter.

Today's mobile UI undermines that value proposition:
- The **Eclipse Reticle** brand defined in `docs/brand/brand-guidelines.md` is absent from the app UI.
- No custom typography is loaded; all numbers and headings fall back to default system fonts.
- Every screen stacks identical `rounded-2xl border` cards, creating visual monotony and high cognitive load.
- Required demo/judge controls (`Preview Live Mainnet Wallet`, `Send Test Deal Alert`, `Seeker Genesis Perk Preview`) sit above primary user content (Portfolio equity, Alerts list).
- High-value API fields already fetched (`totalPnlUsd`, `totalPnlPct`, `priceChange24hPct`, `volume24hUsd`, `priceImpactPct`, `minReceived`) are hidden or under-emphasized.
- Interactive elements interpolate NativeWind v4 opacity/shadow template strings, risking Expo Router's `NavigationContext` crash.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Unify the entire app around the **Eclipse Reticle** brand language: deep obsidian luminance hierarchy, crisp geometric display typography, tabular monospace financial data, and calm, unmistakable spread signals.
- Eliminate "card soup" by using hairline-separated lists for scannable feeds and reserving elevated surfaces for focused sheets, hero metrics, and interactive controls.
- Elevate every signature phone-native workflow: **Fair-Price Spread Meter** on Stock Detail, **Sticky 1-Tap Buy/Sell Dock**, **Edge-to-Edge Eclipse Reticle Camera HUD** on Scan-to-Own, **Equity-First Portfolio**, and **Spread Radar Alerts**.
- Keep all hackathon/judge requirements 100% intact and 1-tap accessible (CoinGecko attribution everywhere CoinGecko data appears, Sponsored Devnet + Mainnet toggle, Preview Live Mainnet Wallet toggle, Seeker Genesis Pro status, 3 Sample Scan triggers, Test Deal Alert dispatch, non-custodial disclosure).
- Maintain 100% compliance with `react-native-craft` doctrines (5-layer SoC, NativeWind exclusivity, dual-channel color tokens, zero `React.FC`, zero `StyleSheet.create`, zero `Alert.alert`, NativeWind-safe dynamic `style` props, skeleton reads vs. `GlobalLoader` mutations).

### Non-Goals
- No backend (`api/`) API contract changes or new endpoints; all redesign improvements consume existing typed responses in `mobile/src/types/api.ts`.
- No manual edits to `mobile/android/` or `mobile/ios/` (CNG integrity preserved).
- No complex pro-trader charting indicators or drawing tools (per core spec non-goals).
- No iOS-specific layout workarounds; primary target is Android / Solana Seeker.

### Anti-Goals
- Never violate `docs/brand/brand-guidelines.md` (do not rotate the 270° Eclipse Reticle opening, do not add glows/gradients/drop-shadows to the flat master mark, do not alter proportions).
- Never regress existing unit tests (`npm test`), TypeScript (`tsc --noEmit`), or ESLint (`npm run lint:check`).
- Never introduce conditional NativeWind opacity/shadow template strings on interactive `<Pressable>` components or pass `className` to vector icons.

---

## 3. Constraints

- **Stack:** Expo 58, Expo Router, React Native 0.88, NativeWind v4, Tailwind CSS 3.4, `react-native-reanimated` 4.7, `react-native-svg` 15.16, `lucide-react-native`, `expo-font`, `expo-haptics`.
- **Offline Fonts:** Install `@expo-google-fonts/space-grotesk`, `@expo-google-fonts/inter`, and `@expo-google-fonts/jetbrains-mono` (pure JS/TTF font assets—no native rebuild required beyond standard bundling) loaded in `app/_layout.tsx` with `expo-splash-screen` held briefly until fonts resolve.
- **Data Integrity:** All financial figures use `tabular-nums` + monospace font so digits never jitter on 30–45s background refetches.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. Nocturnal Precision** | Full visual + typographic + layout overhaul built around AfterHours' Eclipse Reticle language: offline geometric/mono fonts, hairline market rows, Fair-Price Spread Meter, sticky Buy/Sell dock, full-bleed Scan-to-Own Reticle HUD, equity-first Portfolio, compact judge pills, and haptic micro-interactions | Touches all 5 screens, tab bar, and shared components; adds pure-asset font packages | **Selected** |
| **2. Surgical Hierarchy & Surface Polish** | Keep existing 4-tab bar, system fonts, and screen skeletons; clean up borders, add logo, reorder Portfolio/Alerts, and make Buy/Sell sticky | Smaller diff, but still looks like a refined template rather than a bespoke 2026 Web3 flagship | Rejected |

---

## 5. Design System Tokens ("Nocturnal Precision")

### 5.1 Dual-Channel Color Governance (`tailwind.config.js` + `src/constants/colors.ts`)
Single source of truth mirrored across both files. Zero arbitrary `bg-[#...]` brackets; zero inline hex strings in JSX props.

| Token | Hex | Role |
|---|---|---|
| `canvas` | `#090B0F` | Obsidian OLED base canvas (Brand master) |
| `surface` | `#11151D` | Primary elevated container / sheet base |
| `surface-elevated` | `#171D28` | Interactive raised card / bottom sheet / active segment |
| `surface-subtle` | `#0D1117` | Recessed input well / metric tile |
| `hairline` | `#1E2634` | 1px structural divider & subtle border |
| `hairline-bright` | `#2B3648` | Top-edge luminance border on sheets & active cards |
| `primary` | `#F3F6FA` | Crisp primary text & dark-mode mark ring (WCAG AAA) |
| `secondary` | `#94A3B8` | Secondary labels & metadata (WCAG AA) |
| `muted` | `#64748B` | Captions, inactive icons, timestamps |
| `brand-emerald` | `#10B981` | Fair-Price ON SALE, Buy CTA, positive PnL, 24/7 beacon |
| `brand-emerald-soft` | `rgba(16, 185, 129, 0.14)` | Emerald pill/badge tint (used via `COLORS.emeraldSoft` in `style`) |
| `brand-amber` | `#F59E0B` | After-Hours session, Moderate liquidity, Discount warning |
| `brand-amber-soft` | `rgba(245, 158, 11, 0.14)` | Amber badge tint |
| `brand-crimson` | `#F43F5E` | Overpriced warning, Sell CTA polarity, negative PnL, Thin liquidity |
| `brand-crimson-soft` | `rgba(244, 63, 94, 0.14)` | Crimson badge tint |
| `brand-accent` | `#38BDF8` | Fair-Price parity, Solana Devnet indicator, Weekend 24/7 mode |
| `brand-accent-soft` | `rgba(56, 189, 248, 0.14)` | Accent badge tint |

### 5.2 Typography Scale
Configured in `tailwind.config.js` (`fontFamily`):
- **`font-display`** (`SpaceGrotesk_600SemiBold` / `SpaceGrotesk_700Bold`): Brand wordmark, screen titles, stock ticker symbols, hero prices.
- **`font-sans`** (`Inter_400Regular` / `Inter_500Medium` / `Inter_600SemiBold` / `Inter_700Bold`): Body copy, buttons, badges, section labels.
- **`font-mono`** (`JetBrainsMono_500Medium` / `JetBrainsMono_700Bold`): All USD prices, spread percentages, 24h deltas, volumes, liquidity figures, and truncated wallet addresses.

### 5.3 Brand Mark & Icon Components (`src/assets/icons/`)
- `AfterHoursMark.tsx`: Pure vector React Native SVG rendering the exact master geometry from `docs/brand/masters/afterhours-symbol-dark.svg` (270° `#F3F6FA` ring + 45° `#10B981` diamond + `#10B981` beacon dot; zero gradients/shadows/rotations). Includes `smallCut` prop for `<= 24px` sizes.
- `TickerAvatar.tsx`: Crisp geometric monogram badge per stock symbol (e.g., `NV`, `TS`, `AA`, `SP`) with category-tinted subtle surface so every row has instant visual anchor without broken remote logo URLs.
- `CoinGeckoMark.tsx`: Existing vector mark retained and integrated into a sleeker, lower-noise `CoinGeckoAttribution` footer strip.

### 5.4 Motion & Tactile Grammar
- GPU-only Reanimated animations (`transform`, `opacity`) under `280ms` (`Easing.out(Easing.cubic)`).
- Subtle pulsing 24/7 live beacon on `MarketSessionPill`.
- Animated Eclipse Reticle breathing/lock state on `ScanScreen`.
- `expo-haptics` light impact on tab/filter/preset selection and medium/success feedback on scan lock and trade confirmation.

---

## 6. Screen-by-Screen Specification

### 6.1 Navigation Shell (`app/(tabs)/_layout.tsx`)
- Sleek obsidian bottom bar (`#0D1117` surface with `1px` `#1E2634` top hairline, `height: 68`, clean safe-area padding).
- 4 core destinations: **Markets**, **Scan**, **Alerts**, **Portfolio**.
- **Scan** tab features an elevated subtle circular emerald-ringed reticle accent when active so Scan-to-Own feels unmistakably like a flagship hardware-native capability.

### 6.2 Markets Screen (`src/screens/MarketsScreen.tsx`)
1. **Top Bar**: `AfterHoursMark` (26px) + `AfterHours` geometric wordmark on left; compact pill cluster on right with **Wallet pill** (address or `Connect` + subtle `DEVNET` / `MAINNET` dot).
2. **Session & Pulse Strip**:
   - Live `MarketSessionPill` (`US Market Open` / `After-Hours 24/7` / `Weekend 24/7`) + last-updated timestamp.
   - **Best Opportunity Highlight** (compact horizontal spotlight card shown when at least one `ON_SALE` stock exists): highlights the deepest after-hours discount (e.g., `NVDAx · -1.84% vs Wall St · Deep Liquidity`) with a 1-tap jump to detail.
3. **Search & Segmented Filter**:
   - Recessed `surface-subtle` search bar (`Search ticker, name, or token...`) with clear button.
   - Clean segmented filter bar (`All`, `On Sale`, `ETFs`, `Tech`) using NativeWind-safe `style` active states + item counts.
4. **Column Header + Cardless Hairline Ticker List**:
   - Subtle column header (`Asset / Vol` · `Solana Price` · `vs Wall St`) so users scan like an exchange.
   - Each row is a full-width pressable separated by `1px` `hairline` dividers (no repetitive rounded card boxes):
     - Left: `TickerAvatar` + bold `symbol` + subtle `primaryTokenSymbol` pill + `name` & formatted 24h volume (`Vol $1.4M`) + liquidity indicator dot.
     - Right: `font-mono` Solana price + 24h change (`+2.1%` / `-0.8%`) + crisp `FairPriceBadge` (`ON SALE -1.42%`, `FAIR +0.18%`, `OVER +2.10%`).
5. **Footer**: Clean inline `CoinGeckoAttribution` bar.

### 6.3 Stock Detail Screen (`src/screens/StockDetailScreen.tsx`)
1. **Top Navigation Bar**: Back button + Ticker/Token title + `MarketSessionPill` + **Alert Bell icon button** (deep-links to Alerts pre-selected for this symbol).
2. **Hero Price & Fair-Price Spread Meter**:
   - Large `font-mono` Solana Live price (`$134.82`) + 24h delta pill + `FairPriceBadge`.
   - **Side-by-side Parity Strip**: `Solana Live` vs. `Wall Street Ref` with exact dollar delta (`-$1.92 / share`).
   - **Visual Spread Gauge (`SpreadMeter` component)**: Horizontal parity track centered at `0%` (Wall Street parity), showing visually whether the Solana pool is in the green **Discount Zone** (left) or crimson **Overpriced Zone** (right) with a crisp marker pin.
3. **Interactive-Style OHLCV Chart (`SparklineChart.tsx`)**:
   - Upgraded area/line SVG chart with horizontal dashed Wall Street reference line (when within range), high/low monospace price labels, and `24H` / `7D` segmented toggle.
4. **Issuer Route Picker**:
   - Clean comparison rows (`xStocks` vs. `Ondo`) with `BEST ROUTE` emerald tag, pool liquidity USD + depth grade bar, live price, and spread %. Selecting an issuer updates the hero price and pre-selects that issuer for the Trade Sheet.
5. **Sticky Bottom Execution Dock**:
   - Pinned outside the `ScrollView` above bottom safe area (`bg-canvas` + top `hairline-bright`):
     - Primary **Buy `{tokenSymbol}`** button (`brand-emerald`, dark obsidian label)
     - Secondary **Sell** button (`surface-elevated` with crimson accent border/label)
     - Both open `TradeSheetModal` with haptic feedback.

### 6.4 Scan-to-Own Screen (`src/screens/ScanScreen.tsx`)
1. **Full-Bleed Nocturnal Camera HUD**:
   - Camera fills the primary viewport instead of a cramped `h-64` box.
   - **Top Overlay Bar**: Translucent obsidian glass pill with `AfterHoursMark` + `Scan-to-Own` label + live status (`Aim at barcode, receipt, or brand logo`).
   - **Center Eclipse Reticle Viewfinder**: Dedicated SVG/Reanimated corner reticle echoing the 270° Eclipse Reticle geometry, with subtle breathing pulse while scanning and emerald lock flash on match.
   - **Permission Fallback**: Crisp full-height obsidian empty state with Eclipse Reticle graphic, clear explanation, and `Enable Camera` CTA (while keeping Sample Scan triggers usable immediately).
2. **Bottom Floating Control Dock**:
   - Primary **Snap Brand Photo** shutter button when camera is active.
   - Compact horizontal row of **Quick Demo Scans** chips (`Nvidia Box`, `Apple Receipt`, `Coca-Cola Can`) clearly styled as subtle glass pills so emulator judges can test in 1 tap without cluttering the viewfinder.
3. **Slide-Up 3-Tier Match Result Card**:
   - Renders cleanly over the bottom of the HUD when a scan resolves (`DIRECT` / `ETF_PROXY` / `UNLISTED`), displaying detected brand, `FairPriceBadge`, proxy rationale if Tier 2, live Solana vs Wall St price, and 1-tap `Buy` / `Sell` + `Scan Again` dismissal.

### 6.5 Alerts Screen (`src/screens/AlertsScreen.tsx`)
1. **Header**: `Spread Radar` / `Deal Alerts` title + compact action cluster: **Test Push** subtle pill button (icon + `Test`) + **New Alert** emerald primary pill (`+ New`).
2. **Compact Tier Status Strip**: Single sleek 1-line bar showing `Seeker Genesis Pro · Unlimited` or `Free Tier · X / 3 Active` with a progress micro-bar (instead of a bulky card).
3. **Deep-Link Auto-Open**: Reads `useLocalSearchParams<{ symbol?: string }>()` so tapping the bell on `StockDetailScreen` opens `CreateAlertModal` pre-selected to that stock!
4. **Alert Rows**: Hairline-divided rows with `TickerAvatar`, `BUY DISCOUNT` (emerald) vs `SELL PREMIUM` (crimson/amber) pill, monospace threshold (`Spread ≤ -1.50%`), active pulsing dot, and clean delete icon button.
5. **Wallet-Disconnected State**: Centered, high-craft empty state with Eclipse Reticle + `Connect Solana Wallet` CTA.

### 6.6 Portfolio Screen (`src/screens/PortfolioScreen.tsx`)
1. **Compact Header**: `Portfolio` title + right-side pill cluster: **Network/Wallet pill** (`Connect` or truncated address + disconnect action) and compact **Demo** toggle pill (`Live Demo` on/off) so judges can inspect live CoinGecko Mainnet PnL in 1 tap without a giant switch card above the balance.
2. **Hero Equity Block**:
   - Total portfolio value in large `font-mono` (`$12,480.50`) + `DEMO PREVIEW` micro-badge when active.
   - **Total PnL** headline (`+$842.10 (+7.24%)`) using `totalPnlUsd` and `totalPnlPct` already returned by the API.
   - Clean 2-column metric strip below: `Realized PnL` | `Unrealized PnL` + subtle `Seeker Pro` / `Seeker SGT` verification pill.
3. **Holdings Sections (Hairline-Divided Rows)**:
   - **Tokenized Stocks**: `TickerAvatar`, symbol, share count, USD value, unit price, 24h change %, and sleek inline `Buy` / `Sell` action chips.
   - **Devnet Test Positions** (shown when `networkMode === 'devnet'` and positions exist): Clearly badged with `DEVNET · $0 GAS`, simulated share balance, `Sell` CTA, and `Explorer` link pill.
   - **Crypto Balances**: Clean compact rows for SOL/USDC/etc.
4. **Footer**: Inline `CoinGeckoAttribution`.

### 6.7 Trade Sheet & Modals (`TradeSheetModal.tsx`, `CreateAlertModal.tsx`, `AppModal.tsx`, `GlobalLoaderModal.tsx`)
- **Trade Sheet**:
  - Clean handle bar, header with `TickerAvatar`, `Buy` (Emerald) / `Sell` (Crimson) segmented polarity switch.
  - Compact inline network selector pill (`Devnet · $0 Gas` vs `Mainnet · Jupiter`) in the header/top bar.
  - **Oversized Amount Hero**: Crisp monospace amount input (`$10` / `0.2500 NVDAx`) + `USDC / SOL` selector pill + tactile preset chips (`$5`, `$10`, `$25`, `$50` or `25%`, `50%`, `75%`, `MAX`).
  - **Execution Breakdown Card**: `Fair-Price Guard` badge, `Estimated Receive`, `Min Received` (`minReceived`), and `Price Impact` (`priceImpactPct`)—surfacing the full CoinGecko + Jupiter quote safety data.
  - **Primary CTA**: Color-matched to side (`Emerald` for Buy, `Crimson` for Sell), disabled state clearly styled, haptic confirmation + Explorer link receipt banner.
- **CreateAlertModal**: Synced with `initialSymbol` prop changes, expanded ticker chips, Buy Discount / Sell Premium polarity, quick preset chips (`-1.0%`, `-1.5%`, `-2.5%` / `+1.0%`, `+1.5%`, `+2.5%`), and clean error messaging.
- **GlobalLoaderModal & AppModal**: Upgraded obsidian elevation (`surface-elevated` + `hairline-bright`), Eclipse Reticle accent on `GlobalLoaderModal`, crisp typography.

---

## 7. Engineering & `react-native-craft` Guardrails

1. **Zero NativeWind v4 Dynamic Opacity/Shadow Interpolation**: All conditional colors/borders/backgrounds on interactive `<Pressable>` components use static structural `className` + native `style={{ backgroundColor, borderColor }}` referencing `COLORS` from `@/constants/colors`.
2. **Zero `className` on Icons**: All `lucide-react-native` icons receive `size`, `color={COLORS.*}`, and native `style` only.
3. **Strict 5-Layer SoC**: Pure formatting helpers (`src/utils/format.ts`) stay separate from screens; all data/mutations stay in `src/hooks/`.
4. **Loading State Segregation**: Animated skeleton rows (`SkeletonRow` / `SkeletonCard`) for query reads; `GlobalLoaderModal` exclusively for mutating wallet/trade calls.
5. **Direct Exports & Imports**: Named exports for all components (`export function ...`), zero `React.FC`, zero barrel `index.ts` files, `@/` path aliases everywhere.

---

## 8. What's Left to the Builder

- Exact numeric formatting thresholds (e.g., `$1.2M` vs `$12.4K` compact volume formatting).
- Exact Reanimated spring/timing curves within the `< 280ms` GPU-only budget.
- Ensuring all existing Vitest unit tests (`FairPriceBadge.spec.ts`, `useMobileWalletSession.spec.ts`, `usePortfolio.spec.ts`, `usePushNotifications.spec.ts`, `useTrade.spec.ts`), `tsc --noEmit`, and `expo lint` pass with zero regressions.

# Tarkka — Brand & Logo Usage Guide

## 1. Brand Essence
- **Name:** Tarkka
- **Category:** 24/7 Tokenized US Stocks on Solana Mobile (Seeker / Android)
- **Mark:** **True Reticle** — a symmetrical four-quadrant precision reticle framing a 45° fair-price scan diamond.

---

## 2. Approved Logo Masters
All master SVGs are pure vector paths (`<text>` converted to outlines, zero rasters/filters) in `docs/brand/masters/`:

| Asset | Use Case | File |
|---|---|---|
| **Symbol (Light)** | Light backgrounds, print, docs | `docs/brand/masters/tarkka-symbol-color.svg` |
| **Symbol (Dark)** | Obsidian UI (`#090B0F` / `#12161E`), splash screen | `docs/brand/masters/tarkka-symbol-dark.svg` |
| **Symbol (Small Cut)** | `16px–24px` favicons and micro-badges | `docs/brand/masters/tarkka-symbol-small.svg` |
| **Horizontal Lockup (Light)** | White papers, light headers | `docs/brand/masters/tarkka-horizontal-color.svg` |
| **Horizontal Lockup (Dark)** | GitHub README, dark headers, pitch decks | `docs/brand/masters/tarkka-horizontal-dark.svg` |
| **Stacked Lockup (Light / Dark)** | Square cards, social avatars, splash headers | `docs/brand/masters/tarkka-stacked-color.svg`, `tarkka-stacked-dark.svg` |
| **App Icon & Adaptive Layers** | Expo / Android `mobile/assets/images/` | `tarkka-app-icon.svg`, `tarkka-adaptive-fg.svg`, `tarkka-adaptive-mono.svg` |

---

## 3. Colour Palette
Aligned with `mobile/tailwind.config.js`:

| Role | Name | HEX | RGB |
|---|---|---|---|
| **Primary Background** | Obsidian Canvas | `#090B0F` | `9, 11, 15` |
| **Elevated Surface** | Slate Surface | `#12161E` | `18, 22, 30` |
| **Brand Accent (Fair-Price)** | Fair-Price Emerald | `#10B981` | `16, 185, 129` |
| **Dark-Mode Mark Ring** | Crisp Primary | `#F3F6FA` | `243, 246, 250` |
| **One-Colour Print** | Pure Black / White | `#000000` / `#FFFFFF` | `0,0,0` / `255,255,255` |

---

## 4. Clear Space & Minimum Sizes
- **Clear space:** Maintain a minimum clear zone equal to the width of the ring stroke (`12.5%` of symbol width, or `32` units on the `256` grid) on all four sides.
- **Minimum digital size:**
  - Symbol: `16 × 16 px` (use `tarkka-symbol-small.svg` below `24 px`)
  - Horizontal lockup: `120 px` wide
- **Android Adaptive Safe Zone:** The foreground layer (`android-icon-foreground.png`) scales the symbol to `62%` centered, keeping all geometry inside Android's `66%` circular/squircle mask safe zone.

---

## 5. Misuse (Do Not)
- Do not rotate the 270° opening away from the upper-right quadrant.
- Do not add drop shadows, outer glows, or gradients to the flat master mark.
- Do not stretch, skew, or change the relative scale between the ring, diamond, and beacon dot.
- Do not place the light-mode `#090B0F` symbol on dark backgrounds (always switch to `tarkka-symbol-dark.svg` or `white`).

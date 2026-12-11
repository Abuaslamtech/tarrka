export interface DemoHolding {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  fallbackPriceUsd: number;
  fallbackLiquidityUsd: number;
  amount: number;
}

export const DEMO_HOLDINGS: DemoHolding[] = [
  // Deep assets
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    decimals: 5,
    fallbackPriceUsd: 0.000001844,
    fallbackLiquidityUsd: 1_302_393,
    amount: 180_000_000,
  },
  {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    decimals: 6,
    fallbackPriceUsd: 0.1906,
    fallbackLiquidityUsd: 3_099_089,
    amount: 2_800,
  },
  {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    name: 'Solana',
    decimals: 9,
    fallbackPriceUsd: 57.24,
    fallbackLiquidityUsd: 687_000_000,
    amount: 1.2,
  },
  {
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    fallbackPriceUsd: 1.0,
    fallbackLiquidityUsd: 500_000_000,
    amount: 150,
  },
  // Thin long-tail tokens discovered from live Solana pools (~$800-$2,500 paper value)
  {
    mint: 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
    symbol: 'NIKU',
    name: 'Nikumaru',
    decimals: 6,
    fallbackPriceUsd: 0.000038,
    fallbackLiquidityUsd: 11_664,
    amount: 55_000_000,
  },
  {
    mint: '63SErNtBMa4oM2P2QFFu62YTzuNQCtxwBufH5rLHpump',
    symbol: 'LDR',
    name: 'Lean Directory',
    decimals: 6,
    fallbackPriceUsd: 0.0001426,
    fallbackLiquidityUsd: 25_977,
    amount: 10_500_000,
  },
  {
    mint: 'GVzhPxhxLNBvV7jQJBBa5RvzGexxm6PxcE2NGohLpump',
    symbol: 'FUNNY',
    name: 'Funny Money',
    decimals: 6,
    fallbackPriceUsd: 0.0004331,
    fallbackLiquidityUsd: 41_959,
    amount: 2_100_000,
  },
];

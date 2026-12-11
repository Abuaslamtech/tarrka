import { useQuery } from '@tanstack/react-query';
import { fetchPortfolio } from '@/services/portfolioService';
import { getDevnetTrades } from '@/storage/localStorage';
import { useWalletStore } from '@/store/useWalletStore';
import { DevnetTradeRecord, NetworkMode, StockSummary } from '@/types/api';

export interface DevnetPositionSummary {
  symbol: string;
  tokenSymbol: string;
  netQuantity: number;
  totalBoughtQty: number;
  totalSoldQty: number;
  totalSpentUsdc: number;
  avgBuyPriceUsd: number | null;
  lastExplorerUrl: string;
  lastUpdatedAt: string;
}

export interface ValuedDevnetPosition extends DevnetPositionSummary {
  currentPriceUsd: number | null;
  valueUsd: number | null;
  costBasisUsd: number | null;
  unrealizedPnlUsd: number | null;
  unrealizedPnlPct: number | null;
}

export function resolvePortfolioQueryTarget(params: {
  connectedPublicKey: string | null;
  demoPreviewEnabled: boolean;
}): {
  enabled: boolean;
  address: string;
  mode: 'connected' | 'demo';
} {
  if (params.demoPreviewEnabled) {
    return {
      enabled: true,
      address: params.connectedPublicKey || 'demo-preview',
      mode: 'demo',
    };
  }

  if (params.connectedPublicKey) {
    return {
      enabled: true,
      address: params.connectedPublicKey,
      mode: 'connected',
    };
  }

  return {
    enabled: false,
    address: '',
    mode: 'connected',
  };
}

export function aggregateDevnetPositions(
  trades: DevnetTradeRecord[],
  networkMode: NetworkMode,
): DevnetPositionSummary[] {
  if (networkMode !== 'devnet') {
    return [];
  }

  const map = new Map<string, DevnetPositionSummary>();
  for (const trade of trades) {
    if ((trade.network ?? 'devnet') !== 'devnet') {
      continue;
    }
    const key = trade.symbol.toUpperCase();
    const existing = map.get(key) ?? {
      symbol: key,
      tokenSymbol: trade.tokenSymbol,
      netQuantity: 0,
      totalBoughtQty: 0,
      totalSoldQty: 0,
      totalSpentUsdc: 0,
      avgBuyPriceUsd: null,
      lastExplorerUrl: trade.explorerUrl,
      lastUpdatedAt: trade.createdAt,
    };

    if (trade.side === 'BUY') {
      existing.netQuantity += trade.tokenQuantity;
      existing.totalBoughtQty += trade.tokenQuantity;
      if (trade.payAsset === 'USDC') {
        existing.totalSpentUsdc += trade.payAmount;
      }
    } else {
      existing.netQuantity = Math.max(0, existing.netQuantity - trade.payAmount);
      existing.totalSoldQty += trade.payAmount;
    }

    existing.avgBuyPriceUsd =
      existing.totalBoughtQty > 0 && existing.totalSpentUsdc > 0
        ? existing.totalSpentUsdc / existing.totalBoughtQty
        : null;

    map.set(key, existing);
  }

  return [...map.values()].filter((p) => p.netQuantity > 0);
}

export function valueDevnetPositions(
  positions: DevnetPositionSummary[],
  stocks: StockSummary[],
): {
  valuedPositions: ValuedDevnetPosition[];
  totalValueUsd: number;
  totalCostBasisUsd: number;
  totalUnrealizedPnlUsd: number;
  totalUnrealizedPnlPct: number | null;
} {
  const priceBySymbol = new Map<string, number>();
  for (const stock of stocks) {
    if (stock.onchainPriceUsd !== null && Number.isFinite(stock.onchainPriceUsd)) {
      priceBySymbol.set(stock.symbol.toUpperCase(), stock.onchainPriceUsd);
    }
  }

  let totalValueUsd = 0;
  let totalCostBasisUsd = 0;

  const valuedPositions: ValuedDevnetPosition[] = positions.map((pos) => {
    const currentPriceUsd = priceBySymbol.get(pos.symbol.toUpperCase()) ?? null;
    const valueUsd = currentPriceUsd !== null ? pos.netQuantity * currentPriceUsd : null;
    const costBasisUsd =
      pos.avgBuyPriceUsd !== null ? pos.netQuantity * pos.avgBuyPriceUsd : null;
    const unrealizedPnlUsd =
      valueUsd !== null && costBasisUsd !== null ? valueUsd - costBasisUsd : null;
    const unrealizedPnlPct =
      unrealizedPnlUsd !== null && costBasisUsd !== null && costBasisUsd > 0
        ? (unrealizedPnlUsd / costBasisUsd) * 100
        : null;

    if (valueUsd !== null) totalValueUsd += valueUsd;
    if (costBasisUsd !== null) totalCostBasisUsd += costBasisUsd;

    return {
      ...pos,
      currentPriceUsd,
      valueUsd,
      costBasisUsd,
      unrealizedPnlUsd,
      unrealizedPnlPct,
    };
  });

  const totalUnrealizedPnlUsd = totalValueUsd - totalCostBasisUsd;
  const totalUnrealizedPnlPct =
    totalCostBasisUsd > 0 ? (totalUnrealizedPnlUsd / totalCostBasisUsd) * 100 : null;

  return {
    valuedPositions,
    totalValueUsd,
    totalCostBasisUsd,
    totalUnrealizedPnlUsd,
    totalUnrealizedPnlPct,
  };
}

export function usePortfolio(demoPreviewEnabled: boolean) {
  const publicKey = useWalletStore((s) => s.publicKey);
  const networkMode = useWalletStore((s) => s.networkMode);
  const target = resolvePortfolioQueryTarget({
    connectedPublicKey: publicKey,
    demoPreviewEnabled,
  });

  const portfolioQuery = useQuery({
    queryKey: ['portfolio', target.address, target.mode],
    queryFn: () => fetchPortfolio(target.address, target.mode),
    enabled: target.enabled,
  });

  const devnetTradesQuery = useQuery({
    queryKey: ['portfolio', 'devnet-trades', networkMode],
    queryFn: async () => {
      const trades = await getDevnetTrades();
      return {
        trades,
        positions: aggregateDevnetPositions(trades, networkMode),
      };
    },
  });

  return {
    portfolioQuery,
    devnetTradesQuery,
    target,
  };
}

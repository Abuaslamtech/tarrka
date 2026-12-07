import { useQuery } from '@tanstack/react-query';
import { fetchPortfolio } from '@/services/portfolioService';
import { getDevnetTrades } from '@/storage/localStorage';
import { useWalletStore } from '@/store/useWalletStore';
import { DevnetTradeRecord, NetworkMode } from '@/types/api';

export interface DevnetPositionSummary {
  symbol: string;
  tokenSymbol: string;
  netQuantity: number;
  lastExplorerUrl: string;
  lastUpdatedAt: string;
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
    const key = trade.symbol.toUpperCase();
    const existing = map.get(key) ?? {
      symbol: key,
      tokenSymbol: trade.tokenSymbol,
      netQuantity: 0,
      lastExplorerUrl: trade.explorerUrl,
      lastUpdatedAt: trade.createdAt,
    };

    const delta = trade.side === 'BUY' ? trade.tokenQuantity : -trade.payAmount;
    existing.netQuantity = Math.max(0, existing.netQuantity + delta);
    map.set(key, existing);
  }

  return [...map.values()].filter((p) => p.netQuantity > 0);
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

import { create } from 'zustand';

interface TradeSheetOpenParams {
  symbol: string;
  side?: 'BUY' | 'SELL';
  issuerId?: 'xstocks' | 'ondo';
  mint?: string;
  tokenSymbol?: string;
  decimals?: number;
  presetPercent?: number;
  holdingAmount?: number;
  sampleData?: boolean;
}

interface TradeSheetState {
  visible: boolean;
  symbol: string | null;
  side: 'BUY' | 'SELL';
  issuerId?: 'xstocks' | 'ondo';
  mint?: string;
  tokenSymbol?: string;
  decimals?: number;
  presetPercent?: number;
  holdingAmount?: number;
  sampleData?: boolean;
  open: (params: TradeSheetOpenParams) => void;
  close: () => void;
}

export const useTradeSheetStore = create<TradeSheetState>((set) => ({
  visible: false,
  symbol: null,
  side: 'BUY',
  issuerId: undefined,
  mint: undefined,
  tokenSymbol: undefined,
  decimals: undefined,
  presetPercent: undefined,
  holdingAmount: undefined,
  open: ({
    symbol,
    side = 'BUY',
    issuerId,
    mint,
    tokenSymbol,
    decimals,
    presetPercent,
    holdingAmount,
    sampleData,
  }) =>
    set({
      visible: true,
      symbol: symbol.toUpperCase(),
      side,
      issuerId,
      mint,
      tokenSymbol: tokenSymbol ?? (mint ? symbol.toUpperCase() : undefined),
      decimals,
      presetPercent,
      holdingAmount,
      sampleData,
    }),
  close: () =>
    set({
      visible: false,
      symbol: null,
      issuerId: undefined,
      mint: undefined,
      tokenSymbol: undefined,
      decimals: undefined,
      presetPercent: undefined,
      holdingAmount: undefined,
      sampleData: undefined,
    }),
}));

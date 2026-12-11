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
  }) =>
    set({
      visible: true,
      symbol: symbol.toUpperCase(),
      side,
      issuerId,
      mint,
      tokenSymbol: tokenSymbol ?? symbol.toUpperCase(),
      decimals,
      presetPercent,
      holdingAmount,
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
    }),
}));

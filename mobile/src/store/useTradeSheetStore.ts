import { create } from 'zustand';

interface TradeSheetOpenParams {
  symbol: string;
  side?: 'BUY' | 'SELL';
  issuerId?: 'xstocks' | 'ondo';
}

interface TradeSheetState {
  visible: boolean;
  symbol: string | null;
  side: 'BUY' | 'SELL';
  issuerId?: 'xstocks' | 'ondo';
  open: (params: TradeSheetOpenParams) => void;
  close: () => void;
}

export const useTradeSheetStore = create<TradeSheetState>((set) => ({
  visible: false,
  symbol: null,
  side: 'BUY',
  issuerId: undefined,
  open: ({ symbol, side = 'BUY', issuerId }) =>
    set({
      visible: true,
      symbol: symbol.toUpperCase(),
      side,
      issuerId,
    }),
  close: () =>
    set({
      visible: false,
      symbol: null,
      issuerId: undefined,
    }),
}));

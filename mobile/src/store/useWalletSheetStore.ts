import { create } from 'zustand';

interface WalletSheetState {
  visible: boolean;
  demoPreview: boolean;
  open: () => void;
  close: () => void;
  setDemoPreview: (value: boolean) => void;
  toggleDemoPreview: () => void;
}

export const useWalletSheetStore = create<WalletSheetState>((set) => ({
  visible: false,
  demoPreview: false,
  open: () => set({ visible: true }),
  close: () => set({ visible: false }),
  setDemoPreview: (demoPreview) => set({ demoPreview }),
  toggleDemoPreview: () => set((s) => ({ demoPreview: !s.demoPreview })),
}));

import { create } from 'zustand';
import { saveNetworkMode, saveWalletSession } from '@/storage/localStorage';
import { NetworkMode } from '@/types/api';

export type WalletConnectState = 'disconnected' | 'connecting' | 'connected';

interface WalletState {
  publicKey: string | null;
  authToken: string | null;
  networkMode: NetworkMode;
  connectState: WalletConnectState;
  setSession: (publicKey: string, authToken: string) => void;
  setConnectState: (state: WalletConnectState) => void;
  setNetworkMode: (mode: NetworkMode) => void;
  clearSession: () => void;
}

export const useWalletStore = create<WalletState>((set) => ({
  publicKey: null,
  authToken: null,
  networkMode: 'devnet',
  connectState: 'disconnected',
  setSession: (publicKey, authToken) => {
    void saveWalletSession({ publicKey, authToken });
    set({ publicKey, authToken, connectState: 'connected' });
  },
  setConnectState: (connectState) => set({ connectState }),
  setNetworkMode: (networkMode) => {
    void saveNetworkMode(networkMode);
    set({ networkMode });
  },
  clearSession: () => {
    void saveWalletSession(null);
    set({ publicKey: null, authToken: null, connectState: 'disconnected' });
  },
}));

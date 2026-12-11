import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { connectWithMwa, signMessageWithMwa } from '@/hooks/useMobileWalletSession';
import {
  createDealAlert,
  deleteDealAlert,
  fetchAlerts,
  requestAlertAuthChallenge,
  sendTestDealPush,
} from '@/services/alertsService';
import { useWalletStore } from '@/store/useWalletStore';
import { AlertTriggerType } from '@/types/api';

export function useAlertsList() {
  const publicKey = useWalletStore((s) => s.publicKey);

  return useQuery({
    queryKey: ['alerts', publicKey],
    queryFn: () => fetchAlerts(publicKey as string),
    enabled: Boolean(publicKey),
  });
}

export function useCreateAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      expoPushToken: string;
      symbol: string;
      mint?: string;
      tokenSymbol?: string;
      amount?: number;
      side: 'BUY' | 'SELL';
      triggerType: AlertTriggerType;
      thresholdValue: number;
    }) => {
      let walletAddress = useWalletStore.getState().publicKey;
      if (!walletAddress) {
        const conn = await connectWithMwa();
        if (!conn.ok) throw new Error(conn.error);
        walletAddress = conn.data;
      }

      const challenge = await requestAlertAuthChallenge(walletAddress);
      const signed = await signMessageWithMwa(challenge.message);
      if (!signed.ok) {
        throw new Error(signed.error);
      }

      return createDealAlert({
        walletAddress,
        signatureBase58: signed.data,
        nonce: challenge.nonce,
        expoPushToken: input.expoPushToken,
        symbol: input.symbol,
        mint: input.mint,
        tokenSymbol: input.tokenSymbol,
        amount: input.amount,
        side: input.side,
        triggerType: input.triggerType,
        thresholdValue: input.thresholdValue,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

export function useDeleteAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const walletAddress = useWalletStore.getState().publicKey;
      if (!walletAddress) {
        throw new Error('Connect wallet first');
      }
      const challenge = await requestAlertAuthChallenge(walletAddress);
      const signed = await signMessageWithMwa(challenge.message);
      if (!signed.ok) {
        throw new Error(signed.error);
      }
      return deleteDealAlert({
        id,
        walletAddress,
        nonce: challenge.nonce,
        signatureBase58: signed.data,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

export function useSendTestPush() {
  return useMutation({
    mutationFn: async (params: { expoPushToken: string; symbol?: string; mint?: string }) => {
      let walletAddress = useWalletStore.getState().publicKey;
      if (!walletAddress) {
        const conn = await connectWithMwa();
        if (!conn.ok) throw new Error(conn.error);
        walletAddress = conn.data;
      }
      return sendTestDealPush({
        walletAddress,
        expoPushToken: params.expoPushToken,
        symbol: params.symbol,
        mint: params.mint,
      });
    },
  });
}

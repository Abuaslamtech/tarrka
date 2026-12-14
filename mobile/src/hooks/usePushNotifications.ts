import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { create } from 'zustand';
import { AppState, Platform } from 'react-native';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function handleNotificationResponseData(data: unknown): void {
  if (!data || typeof data !== 'object') {
    return;
  }
  const record = data as Record<string, unknown>;
  const side = record.side === 'BUY' || record.side === 'SELL' ? record.side : null;
  if (!side) {
    return;
  }

  const mint = typeof record.mint === 'string' ? record.mint.trim() : '';
  const tokenSymbol = typeof record.tokenSymbol === 'string' ? record.tokenSymbol.trim().toUpperCase() : '';
  const presetPercent =
    typeof record.presetPercent === 'number' && Number.isFinite(record.presetPercent)
      ? record.presetPercent
      : undefined;

  if (mint) {
    useTradeSheetStore.getState().open({
      symbol: tokenSymbol || mint.slice(0, 4).toUpperCase(),
      mint,
      tokenSymbol: tokenSymbol || undefined,
      side,
      presetPercent,
    });
    return;
  }

  const symbol = typeof record.symbol === 'string' ? record.symbol.trim().toUpperCase() : '';
  if (!symbol) {
    return;
  }

  useTradeSheetStore.getState().open({ symbol, side });
}

export async function registerForDealPushAsync(): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('deal-alerts', {
      name: 'Tarkka Exit Alerts',
      importance: 5, // Notifications.AndroidImportance.MAX
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return token.data;
  } catch {
    return null;
  }
}

export const usePushNotifications = create<{
  expoPushToken: string | null;
  status: 'prompt' | 'checking' | 'ready' | 'denied' | 'unavailable';
}>(() => ({ expoPushToken: null, status: 'checking' }));

export async function refreshPushRegistration(requestPermission = false) {
  usePushNotifications.setState({ status: 'checking', expoPushToken: null });
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (!requestPermission && permission.status !== 'granted') {
      usePushNotifications.setState({ status: permission.canAskAgain ? 'prompt' : 'denied' });
      return;
    }
    const expoPushToken = await registerForDealPushAsync();
    const granted = (await Notifications.getPermissionsAsync()).status === 'granted';
    usePushNotifications.setState({
      expoPushToken: granted ? expoPushToken : null,
      status: !granted ? 'denied' : expoPushToken ? 'ready' : 'unavailable',
    });
  } catch {
    usePushNotifications.setState({ status: 'unavailable', expoPushToken: null });
  }
}

// Mount once at the app root so every alert form sees the same registration.
export function usePushRegistration() {
  useEffect(() => {
    void refreshPushRegistration();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && usePushNotifications.getState().status !== 'checking') {
        void refreshPushRegistration();
      }
    });
    void (async () => {
      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (lastResponse) {
        handleNotificationResponseData(lastResponse.notification.request.content.data);
      }
    })();

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponseData(response.notification.request.content.data);
    });

    return () => {
      sub.remove();
      appState.remove();
    };
  }, []);
}

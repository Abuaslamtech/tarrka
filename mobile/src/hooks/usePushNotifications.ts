import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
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
  const tokenSymbol =
    typeof record.tokenSymbol === 'string' ? record.tokenSymbol.trim().toUpperCase() : '';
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
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return token.data;
  } catch {
    return null;
  }
}

export function usePushNotifications() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  useEffect(() => {
    void (async () => {
      const token = await registerForDealPushAsync();
      if (token) {
        setExpoPushToken(token);
        setPermissionDenied(false);
      } else {
        setPermissionDenied(true);
      }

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
    };
  }, []);

  return { expoPushToken, permissionDenied };
}

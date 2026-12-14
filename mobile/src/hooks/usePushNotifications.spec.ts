import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import * as Notifications from 'expo-notifications';
import { handleNotificationResponseData, refreshPushRegistration, usePushNotifications } from './usePushNotifications';

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

vi.mock('expo-constants', () => ({
  default: { expoConfig: {}, easConfig: {} },
}));

vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(),
  getPermissionsAsync: vi.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: vi.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: vi.fn().mockResolvedValue({ data: 'ExponentPushToken[test]' }),
  getLastNotificationResponseAsync: vi.fn().mockResolvedValue(null),
  addNotificationResponseReceivedListener: vi.fn(() => ({ remove: vi.fn() })),
  AndroidImportance: { MAX: 5 },
}));

describe('usePushNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useTradeSheetStore.setState({
      visible: false,
      symbol: null,
      side: 'BUY',
      issuerId: undefined,
      mint: undefined,
      tokenSymbol: undefined,
      decimals: undefined,
      presetPercent: undefined,
      holdingAmount: undefined,
    });
  });

  it('routes cold-start notification response with { symbol: "NVDA", side: "BUY" } directly into TradeSheetStore.open()', () => {
    handleNotificationResponseData({ symbol: 'NVDA', side: 'BUY' });

    const state = useTradeSheetStore.getState();
    expect(state.visible).toBe(true);
    expect(state.symbol).toBe('NVDA');
    expect(state.side).toBe('BUY');
  });

  it('routes token exit push payload { mint, tokenSymbol, side, presetPercent } into token mode', () => {
    const mint = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';
    handleNotificationResponseData({
      mint,
      tokenSymbol: 'NIKU',
      side: 'SELL',
      presetPercent: 100,
    });

    const state = useTradeSheetStore.getState();
    expect(state.visible).toBe(true);
    expect(state.mint).toBe(mint);
    expect(state.tokenSymbol).toBe('NIKU');
    expect(state.side).toBe('SELL');
    expect(state.presetPercent).toBe(100);
  });

  it('ignores malformed notification payloads without throwing', () => {
    expect(() => handleNotificationResponseData(null)).not.toThrow();
    expect(() => handleNotificationResponseData({})).not.toThrow();
    expect(() => handleNotificationResponseData({ symbol: 123, side: 'INVALID' })).not.toThrow();
    expect(useTradeSheetStore.getState().visible).toBe(false);
  });
});

it('clears a previously valid token when registration fails and supports retry', async () => {
  await refreshPushRegistration();
  expect(usePushNotifications.getState().status).toBe('ready');
  vi.mocked(Notifications.getExpoPushTokenAsync).mockRejectedValueOnce(new Error('Unavailable'));
  await refreshPushRegistration();
  expect(usePushNotifications.getState()).toMatchObject({ expoPushToken: null, status: 'unavailable' });
  await refreshPushRegistration();
  expect(usePushNotifications.getState().expoPushToken).toBe('ExponentPushToken[test]');
});

it('waits for an explicit action before asking for notification permission', async () => {
  vi.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({
    status: 'undetermined',
    granted: false,
    canAskAgain: true,
    expires: 'never',
  } as Notifications.NotificationPermissionsStatus);
  vi.mocked(Notifications.requestPermissionsAsync).mockClear();
  await refreshPushRegistration();
  expect(usePushNotifications.getState().status).toBe('prompt');
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

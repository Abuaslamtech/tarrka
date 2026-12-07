import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { handleNotificationResponseData } from './usePushNotifications';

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
    });
  });

  it('routes cold-start notification response with { symbol: "NVDA", side: "BUY" } directly into TradeSheetStore.open()', () => {
    handleNotificationResponseData({ symbol: 'NVDA', side: 'BUY' });

    const state = useTradeSheetStore.getState();
    expect(state.visible).toBe(true);
    expect(state.symbol).toBe('NVDA');
    expect(state.side).toBe('BUY');
  });

  it('ignores malformed notification payloads without throwing', () => {
    expect(() => handleNotificationResponseData(null)).not.toThrow();
    expect(() => handleNotificationResponseData({})).not.toThrow();
    expect(() => handleNotificationResponseData({ symbol: 123, side: 'INVALID' })).not.toThrow();
    expect(useTradeSheetStore.getState().visible).toBe(false);
  });
});

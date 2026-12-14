import Clipboard from '@react-native-clipboard/clipboard';
import * as Haptics from 'expo-haptics';
import { Bell, Check, Copy, Eye, LogOut, Send, Wallet, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { PushNotice } from '@/components/PushNotice';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { COLORS } from '@/constants/colors';
import { useSendTestPush } from '@/hooks/useAlerts';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { truncateAddress } from '@/utils/format';

export function WalletControlSheet() {
  const { height: windowHeight } = useWindowDimensions();
  const visible = useWalletSheetStore((s) => s.visible);
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const close = useWalletSheetStore((s) => s.close);
  const toggleDemoPreview = useWalletSheetStore((s) => s.toggleDemoPreview);

  const { publicKey, networkMode, setNetworkMode, connect, disconnect } = useMobileWalletSession();
  const { expoPushToken } = usePushNotifications();
  const testPushMutation = useSendTestPush();

  const [copied, setCopied] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  if (!visible) return null;

  const handleConnect = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWalletError(null);
    const res = await connect();
    if (!res.ok) {
      setWalletError(res.error);
    }
  };

  const handleDisconnect = async () => {
    void Haptics.selectionAsync();
    setWalletError(null);
    await disconnect();
  };

  const handleClose = () => {
    setWalletError(null);
    setPushFeedback(null);
    close();
  };

  const handleCopyAddress = () => {
    if (!publicKey) return;
    Clipboard.setString(publicKey);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTestPush = async () => {
    void Haptics.selectionAsync();
    if (!expoPushToken) {
      setPushFeedback('Push unavailable. Check notification permissions and try again.');
      return;
    }
    setPushFeedback(null);
    try {
      const res = await testPushMutation.mutateAsync({
        expoPushToken,
        symbol: 'NIKU',
        mint: 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
      });
      setPushFeedback(
        res.delivered
          ? 'Test TrueExit alert dispatched via FCM.'
          : 'Delivery failed. Check notification settings and try again.',
      );
    } catch (err) {
      setPushFeedback(err instanceof Error ? err.message : 'Unable to send test push.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <Pressable
        onPress={handleClose}
        accessibilityRole="button"
        accessibilityLabel="Close wallet controls"
        className="flex-1 justify-end"
        style={{ backgroundColor: COLORS.overlay }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          accessible={false}
          className="overflow-hidden bg-surface px-5 pt-3"
          style={{
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: windowHeight * 0.88,
          }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 28 }}
          >
            {/* Drag Handle */}
            <View className="mb-3 items-center">
              <View className="h-1 w-10 rounded-full bg-hairline-bright" />
            </View>

            {/* Unified Single Wallet Header */}
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-1 flex-row items-center gap-3 pr-2">
                <TarkkaMark size={28} />
                <View className="flex-1">
                  <Text className="font-sans-bold text-[18px] text-primary">
                    {publicKey ? truncateAddress(publicKey, 6, 4) : 'Connect Wallet'}
                  </Text>
                  <Text className="mt-0.5 font-sans text-[13px] text-secondary">
                    {publicKey ? 'Solana MWA · Connected' : 'Phantom · Solflare · Seed Vault'}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
                {publicKey ? (
                  <Pressable
                    onPress={handleCopyAddress}
                    accessibilityRole="button"
                    accessibilityLabel="Copy Wallet Address"
                    accessibilityHint={copied ? 'Wallet address copied' : 'Copies the connected wallet address'}
                    className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface-elevated active:scale-[0.94]"
                  >
                    {copied ? <Check size={15} color={COLORS.emerald} /> : <Copy size={15} color={COLORS.secondary} />}
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={handleClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close Wallet Sheet"
                  className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface-elevated active:scale-[0.94]"
                >
                  <X size={16} color={COLORS.primary} />
                </Pressable>
              </View>
            </View>

            {/* Primary Wallet CTA */}
            <View className="mb-5">
              {publicKey ? (
                <Pressable
                  onPress={() => void handleDisconnect()}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 rounded-full border border-hairline bg-surface-elevated py-3.5 active:scale-[0.98]"
                >
                  <LogOut size={15} color={COLORS.crimson} />
                  <Text className="font-sans-semibold text-[14px] text-brand-crimson">Disconnect Wallet</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void handleConnect()}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 rounded-full bg-brand-emerald py-3.5 active:scale-[0.98]"
                >
                  <Wallet size={16} color={COLORS.canvas} strokeWidth={2.2} />
                  <Text className="font-sans-semibold text-[14px] text-canvas">Connect Solana Wallet</Text>
                </Pressable>
              )}

              {walletError ? (
                <View
                  className="mt-3 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: COLORS.crimsonSoft,
                    borderColor: COLORS.crimsonBorder,
                  }}
                >
                  <Text className="font-sans-medium text-[13px] text-brand-crimson">{walletError}</Text>
                </View>
              ) : null}
            </View>

            <View className="mb-4 h-[1px] w-full bg-hairline" />

            {/* Execution network selector */}
            <Text className="mb-2.5 font-sans-medium text-[12px] text-secondary">Trade network</Text>
            <View
              className="mb-2 flex-row gap-2"
              accessibilityRole="radiogroup"
              accessibilityLabel="Trade network selection"
            >
              {(['devnet', 'mainnet'] as const).map((mode) => {
                const active = networkMode === mode;
                const isDev = mode === 'devnet';
                const dotColor = isDev ? COLORS.accent : COLORS.emerald;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setNetworkMode(mode);
                    }}
                    accessibilityRole="radio"
                    accessibilityLabel={isDev ? 'Devnet simulation' : 'Mainnet real trades'}
                    accessibilityState={{ selected: active }}
                    accessibilityHint={
                      isDev
                        ? 'Uses sponsored Devnet test transactions with no real assets.'
                        : 'Swaps real tokens from your connected Mainnet wallet.'
                    }
                    className="flex-1 flex-row items-center justify-center gap-2 rounded-full border py-2.5 active:scale-[0.97]"
                    style={{
                      backgroundColor: active ? COLORS.surfaceElevated : COLORS.transparent,
                      borderColor: active ? COLORS.hairlineBright : COLORS.hairline,
                    }}
                  >
                    <View
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: active ? dotColor : COLORS.muted }}
                    />
                    <Text
                      className="font-sans-semibold text-[13px]"
                      style={{ color: active ? COLORS.primary : COLORS.secondary }}
                    >
                      {isDev ? 'Devnet · $0 Gas' : 'Mainnet · Live'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View
              className="mb-4 rounded-2xl border p-3.5"
              style={{
                backgroundColor: networkMode === 'devnet' ? COLORS.accentSoft : COLORS.amberSoft,
                borderColor: networkMode === 'devnet' ? COLORS.accentBorder : COLORS.amberBorder,
              }}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={
                networkMode === 'devnet'
                  ? 'Devnet simulation selected. Sponsored test transactions use no real assets.'
                  : 'Mainnet selected. Trades use real wallet assets; review fees and token amounts before signing.'
              }
            >
              <Text
                className="font-sans-semibold text-[13px]"
                style={{ color: networkMode === 'devnet' ? COLORS.accent : COLORS.amber }}
              >
                {networkMode === 'devnet' ? 'Devnet simulation' : 'Mainnet · real trades'}
              </Text>
              <Text className="mt-1 font-sans text-[12px] leading-5 text-secondary">
                {networkMode === 'devnet'
                  ? 'Sponsored test transactions only. No real assets are swapped.'
                  : 'Uses real tokens in your connected wallet. Review the wallet approval and fees before signing.'}
              </Text>
            </View>

            <View className="mb-3.5 h-[1px] w-full bg-hairline" />

            {/* Optional demo and diagnostic controls */}
            <View className="rounded-2xl border border-hairline bg-surface-subtle p-3.5">
              <Text className="mb-1 font-sans-semibold text-[13px] text-primary">Optional demo tools</Text>
              <Text className="mb-2.5 font-sans text-[11px] leading-4 text-muted">
                These controls are for previews and troubleshooting.
              </Text>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  toggleDemoPreview();
                }}
                accessibilityRole="switch"
                accessibilityLabel="Show sample Mainnet portfolio"
                accessibilityState={{ checked: demoPreview }}
                accessibilityHint="Displays sample portfolio data without replacing your connected wallet."
                className="flex-row items-center justify-between py-2.5 active:opacity-70"
              >
                <View className="flex-row items-center gap-3">
                  <Eye size={16} color={demoPreview ? COLORS.emerald : COLORS.secondary} />
                  <Text className="font-sans-medium text-[14px] text-primary">Sample Mainnet Portfolio</Text>
                </View>
                <View
                  className="rounded-full border px-3 py-1"
                  style={{
                    backgroundColor: demoPreview ? COLORS.emeraldDeep : COLORS.surfaceElevated,
                    borderColor: demoPreview ? COLORS.emeraldBorder : COLORS.hairline,
                  }}
                >
                  <Text
                    className="font-sans-semibold text-[12px]"
                    style={{ color: demoPreview ? COLORS.emerald : COLORS.secondary }}
                  >
                    {demoPreview ? 'On' : 'Off'}
                  </Text>
                </View>
              </Pressable>

              {!expoPushToken ? (
                <PushNotice />
              ) : (
                <Pressable
                  onPress={() => void handleTestPush()}
                  disabled={testPushMutation.isPending}
                  accessibilityRole="button"
                  accessibilityLabel="Send test exit alert notification"
                  accessibilityState={{ disabled: testPushMutation.isPending }}
                  className="flex-row items-center justify-between py-2.5 active:opacity-70"
                >
                  <View className="flex-row items-center gap-3">
                    <Bell size={16} color={COLORS.secondary} />
                    <Text className="font-sans-medium text-[14px] text-primary">Test Exit Alert Push</Text>
                  </View>
                  <View className="flex-row items-center gap-1.5 rounded-full border border-hairline bg-surface-elevated px-3 py-1">
                    <Send size={11} color={COLORS.secondary} />
                    <Text className="font-sans-semibold text-[12px] text-secondary">
                      {testPushMutation.isPending ? 'Sending…' : 'Send'}
                    </Text>
                  </View>
                </Pressable>
              )}

              {pushFeedback ? (
                <Text className="mt-2 font-sans text-[12px] leading-5 text-secondary" accessibilityLiveRegion="polite">
                  {pushFeedback}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              className="items-center py-4"
              onPress={() => {
                handleClose();
                useOnboardingStore.getState().setComplete(false);
              }}
            >
              <Text className="font-sans-semibold text-sm text-secondary">Replay introduction</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

import { Bell, Plus, Send, ShieldCheck, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppModal } from '@/components/AppModal';
import { CreateAlertModal } from '@/components/CreateAlertModal';
import { SkeletonCard } from '@/components/SkeletonCard';
import { COLORS } from '@/constants/colors';
import {
  useAlertsList,
  useDeleteAlert,
  useSendTestPush,
} from '@/hooks/useAlerts';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePushNotifications } from '@/hooks/usePushNotifications';

export function AlertsScreen() {
  const { publicKey, connect } = useMobileWalletSession();
  const { expoPushToken } = usePushNotifications();
  const { data, isLoading } = useAlertsList();
  const deleteMutation = useDeleteAlert();
  const testPushMutation = useSendTestPush();

  const [createVisible, setCreateVisible] = useState(false);
  const [modalInfo, setModalInfo] = useState<{ title: string; message: string } | null>(null);

  const handleTestPush = async () => {
    try {
      const res = await testPushMutation.mutateAsync({
        expoPushToken: expoPushToken ?? 'ExponentPushToken[local-dev-placeholder]',
        symbol: 'NVDA',
      });
      setModalInfo({
        title: res.delivered ? 'Test Deal Alert Sent' : 'Push Token Pending',
        message: res.delivered
          ? 'A real Firebase FCM push notification has been dispatched. Tap it to deep-link straight into the NVDA Trade Sheet.'
          : 'No valid Expo Push Token was available on this emulator/device yet. Configure Firebase google-services.json and rebuild.',
      });
    } catch (error) {
      setModalInfo({
        title: 'Push Failed',
        message: error instanceof Error ? error.message : 'Unable to send test push',
      });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className="text-2xl font-bold text-primary">Deal Alerts</Text>
            <Text className="mt-1 text-xs text-secondary">
              60s CoinGecko spread monitor with remote FCM push.
            </Text>
          </View>
          <Pressable
            onPress={() => setCreateVisible(true)}
            className="flex-row items-center gap-1.5 rounded-xl bg-brand-emerald px-3.5 py-2.5 active:scale-[0.98]"
          >
            <Plus size={15} color={COLORS.canvas} />
            <Text className="text-xs font-bold text-canvas">New Alert</Text>
          </Pressable>
        </View>

        {/* Seeker Tier Status + Test Push */}
        <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <ShieldCheck
                size={16}
                color={data?.isSeekerVerified ? COLORS.emerald : COLORS.accent}
              />
              <Text className="text-xs font-bold text-primary">
                {data?.isSeekerVerified
                  ? 'Seeker Genesis Pro: Unlimited Alerts'
                  : `Free Tier: ${data?.alerts.length ?? 0} / ${data?.limit ?? 3} Alerts`}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => void handleTestPush()}
            disabled={testPushMutation.isPending}
            className="mt-3 flex-row items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-accent/15 py-2.5 active:scale-[0.98]"
          >
            <Send size={14} color={COLORS.accent} />
            <Text className="text-xs font-bold text-brand-accent">
              {testPushMutation.isPending ? 'Dispatching...' : 'Send Test Deal Alert'}
            </Text>
          </Pressable>
        </View>

        {!publicKey ? (
          <View className="items-center rounded-2xl border border-hairline bg-surface p-6">
            <Bell size={26} color={COLORS.secondary} />
            <Text className="mt-3 text-sm font-bold text-primary">Connect Wallet for Alerts</Text>
            <Text className="mt-1 text-center text-xs text-secondary">
              Alerts are signed to your Solana wallet via Mobile Wallet Adapter—no email or password needed.
            </Text>
            <Pressable
              onPress={() => void connect()}
              className="mt-4 rounded-xl bg-brand-emerald px-5 py-2.5 active:scale-[0.98]"
            >
              <Text className="text-xs font-bold text-canvas">Connect Solana Wallet</Text>
            </Pressable>
          </View>
        ) : isLoading ? (
          <View>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : (data?.alerts.length ?? 0) === 0 ? (
          <View className="items-center rounded-2xl border border-hairline bg-surface p-6">
            <Text className="text-sm font-semibold text-primary">No active alerts yet</Text>
            <Text className="mt-1 text-center text-xs text-secondary">
              Tap &quot;New Alert&quot; to get notified when NVDA, TSLA, or AAPL hits an after-hours discount.
            </Text>
          </View>
        ) : (
          data?.alerts.map((alert) => (
            <View
              key={alert.id}
              className="mb-3 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface p-4"
            >
              <View>
                <View className="flex-row items-center gap-2">
                  <Text className="text-base font-bold text-primary">{alert.symbol}</Text>
                  <Text
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      alert.side === 'BUY'
                        ? 'bg-brand-emerald/15 text-brand-emerald'
                        : 'bg-brand-amber/15 text-brand-amber'
                    }`}
                  >
                    {alert.side}
                  </Text>
                </View>
                <Text className="mt-1 text-xs text-secondary tabular-nums">
                  {alert.side === 'BUY' ? 'Spread ≤ ' : 'Spread ≥ '}
                  {alert.thresholdValue}%
                </Text>
              </View>

              <Pressable
                onPress={() => void deleteMutation.mutateAsync(alert.id)}
                className="rounded-xl border border-hairline bg-surface-elevated p-2.5 active:scale-[0.95]"
              >
                <Trash2 size={15} color={COLORS.crimson} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <CreateAlertModal
        visible={createVisible}
        expoPushToken={expoPushToken}
        onClose={() => setCreateVisible(false)}
      />

      <AppModal
        visible={Boolean(modalInfo)}
        title={modalInfo?.title ?? ''}
        message={modalInfo?.message ?? ''}
        onClose={() => setModalInfo(null)}
      />
    </SafeAreaView>
  );
}

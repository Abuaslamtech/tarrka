import * as Haptics from 'expo-haptics';
import { Lock, ShieldAlert, Unlock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { useTiltGuardStore } from '@/store/useTiltGuardStore';

const LOSS_PRESETS = [null, 50, 100, 250] as const;
const LOCK_HOURS = [1, 4, 24] as const;

function formatRemaining(unlockAt: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((unlockAt - now) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function TiltGuardCard() {
  const enabled = useTiltGuardStore((s) => s.enabled);
  const dailyLossLimitUsd = useTiltGuardStore((s) => s.dailyLossLimitUsd);
  const manualLockUntil = useTiltGuardStore((s) => s.manualLockUntil);
  const setEnabled = useTiltGuardStore((s) => s.setEnabled);
  const setDailyLossLimitUsd = useTiltGuardStore((s) => s.setDailyLossLimitUsd);
  const setManualLockHours = useTiltGuardStore((s) => s.setManualLockHours);
  const clearManualLock = useTiltGuardStore((s) => s.clearManualLock);

  const [limitText, setLimitText] = useState(
    dailyLossLimitUsd !== null ? String(dailyLossLimitUsd) : '',
  );
  const [now, setNow] = useState(() => Date.now());

  const isManuallyLocked = Boolean(manualLockUntil && manualLockUntil > now);

  useEffect(() => {
    if (!isManuallyLocked) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isManuallyLocked]);

  const handleLimitBlur = () => {
    const trimmed = limitText.trim();
    if (!trimmed) {
      setDailyLossLimitUsd(null);
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      setDailyLossLimitUsd(Math.round(parsed));
    }
  };

  return (
    <View className="mb-5 rounded-3xl border border-hairline bg-surface p-5">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center gap-2.5 pr-3">
          <View
            className="h-9 w-9 items-center justify-center rounded-full"
            style={{ backgroundColor: enabled ? COLORS.emeraldSoft : COLORS.surfaceElevated }}
          >
            <ShieldAlert size={17} color={enabled ? COLORS.emerald : COLORS.muted} />
          </View>
          <View className="flex-1">
            <Text className="font-sans-semibold text-[15px] text-primary">TiltGuard</Text>
            <Text className="font-sans text-[12px] text-secondary">
              Optional buy cooldowns · Never blocks selling
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setEnabled(!enabled);
          }}
          className="rounded-full border px-3.5 py-1.5 active:scale-[0.96]"
          style={{
            backgroundColor: enabled ? COLORS.emeraldDeep : COLORS.surfaceElevated,
            borderColor: enabled ? COLORS.emeraldBorder : COLORS.hairline,
          }}
        >
          <Text
            className="font-sans-semibold text-[12px]"
            style={{ color: enabled ? COLORS.emerald : COLORS.secondary }}
          >
            {enabled ? 'Active' : 'Off'}
          </Text>
        </Pressable>
      </View>

      {enabled ? (
        <View className="mt-4 gap-3.5">
          <View>
            <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
              Daily loss limit (USD)
            </Text>
            <View className="flex-row items-center gap-2">
              {LOSS_PRESETS.map((preset) => {
                const selected = dailyLossLimitUsd === preset;
                return (
                  <Pressable
                    key={preset === null ? 'off' : String(preset)}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDailyLossLimitUsd(preset);
                      setLimitText(preset !== null ? String(preset) : '');
                    }}
                    className="rounded-full border px-3 py-1.5 active:scale-[0.96]"
                    style={{
                      backgroundColor: selected ? COLORS.surfaceElevated : COLORS.transparent,
                      borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                    }}
                  >
                    <Text
                      className="font-sans-medium text-[12px] tabular-nums"
                      style={{ color: selected ? COLORS.primary : COLORS.secondary }}
                    >
                      {preset === null ? 'Off' : `$${preset}`}
                    </Text>
                  </Pressable>
                );
              })}

              <TextInput
                value={limitText}
                onChangeText={setLimitText}
                onBlur={handleLimitBlur}
                keyboardType="numeric"
                placeholder="Custom"
                placeholderTextColor={COLORS.muted}
                className="flex-1 rounded-full border border-hairline bg-surface-subtle px-3 py-1.5 text-center font-sans-medium text-[12px] text-primary tabular-nums"
              />
            </View>
          </View>

          <View>
            <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
              Manual buy lockout
            </Text>
            {isManuallyLocked && manualLockUntil ? (
              <View
                className="flex-row items-center justify-between rounded-2xl border px-3.5 py-2.5"
                style={{
                  backgroundColor: COLORS.amberSoft,
                  borderColor: COLORS.amberBorder,
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Lock size={14} color={COLORS.amber} />
                  <Text className="font-sans-medium text-[12px] text-brand-amber tabular-nums">
                    Buys locked · {formatRemaining(manualLockUntil, now)} left
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    clearManualLock();
                  }}
                  className="flex-row items-center gap-1 rounded-full border border-hairline-bright bg-surface px-2.5 py-1"
                >
                  <Unlock size={11} color={COLORS.primary} />
                  <Text className="font-sans-semibold text-[11px] text-primary">Unlock</Text>
                </Pressable>
              </View>
            ) : (
              <View className="flex-row gap-2">
                {LOCK_HOURS.map((hrs) => (
                  <Pressable
                    key={hrs}
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setManualLockHours(hrs);
                      setNow(Date.now());
                    }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface-elevated py-2 active:scale-[0.97]"
                  >
                    <Lock size={12} color={COLORS.secondary} />
                    <Text className="font-sans-semibold text-[12px] text-primary">
                      Lock {hrs}h
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

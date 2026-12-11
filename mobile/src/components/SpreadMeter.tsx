import { Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { formatSignedPct } from '@/utils/format';

interface SpreadMeterProps {
  spreadPct: number | null;
}

const MAX_ABS_SPREAD = 4;
const TICK_POSITIONS = [0, 25, 50, 75, 100];

export function SpreadMeter({ spreadPct }: SpreadMeterProps) {
  const hasSpread = spreadPct !== null && Number.isFinite(spreadPct);
  const clamped = hasSpread
    ? Math.max(-MAX_ABS_SPREAD, Math.min(MAX_ABS_SPREAD, spreadPct))
    : 0;
  const pctPosition = ((clamped + MAX_ABS_SPREAD) / (MAX_ABS_SPREAD * 2)) * 100;
  const barLeftPct = clamped < 0 ? pctPosition : 50;
  const barWidthPct = Math.abs(pctPosition - 50);

  const pinColor = !hasSpread
    ? COLORS.secondary
    : spreadPct <= -0.35
      ? COLORS.emerald
      : spreadPct >= 0.75
        ? COLORS.crimson
        : COLORS.primary;

  return (
    <View className="mt-4">
      <View className="relative h-5 w-full justify-center">
        {/* Precision Base Track */}
        <View className="h-[3px] w-full rounded-full bg-surface-elevated" />

        {/* Ruler Tick Marks */}
        {TICK_POSITIONS.map((pos) => (
          <View
            key={pos}
            className="absolute w-[1px]"
            style={{
              left: `${pos}%`,
              height: pos === 50 ? 12 : 6,
              backgroundColor: pos === 50 ? COLORS.hairlineBright : COLORS.hairline,
            }}
          />
        ))}

        {/* Active Delta Fill from 0% Parity */}
        {hasSpread ? (
          <View
            className="absolute h-[3px] rounded-full"
            style={{
              left: `${barLeftPct}%`,
              width: `${Math.max(barWidthPct, 1)}%`,
              backgroundColor: pinColor,
            }}
          />
        ) : null}

        {/* Precision Marker Dot */}
        <View
          className="absolute h-3 w-3 rounded-full border-2"
          style={{
            left: `${pctPosition}%`,
            transform: [{ translateX: -6 }],
            backgroundColor: pinColor,
            borderColor: COLORS.canvas,
          }}
        />
      </View>

      <View className="mt-1.5 flex-row items-center justify-between">
        <Text className="font-sans text-[11px] text-muted">-4% Discount</Text>
        <Text className="font-sans-semibold text-[12px] tabular-nums" style={{ color: pinColor }}>
          {hasSpread ? `${formatSignedPct(spreadPct)} vs Wall St` : 'Wall St 0%'}
        </Text>
        <Text className="font-sans text-[11px] text-muted">+4% Markup</Text>
      </View>
    </View>
  );
}

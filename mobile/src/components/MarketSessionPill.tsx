import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '@/constants/colors';
import { UsMarketSession } from '@/types/api';

interface MarketSessionPillProps {
  session: UsMarketSession;
}

const SESSION_CONFIG: Record<
  UsMarketSession,
  { label: string; color: string; bg: string; border: string }
> = {
  OPEN: {
    label: 'US Market: Open',
    color: COLORS.emerald,
    bg: COLORS.emeraldSoft,
    border: COLORS.emeraldBorder,
  },
  AFTER_HOURS: {
    label: 'US Market: Closed · 24/7',
    color: COLORS.amber,
    bg: COLORS.amberSoft,
    border: COLORS.amberBorder,
  },
  WEEKEND: {
    label: 'US Market: Closed · 24/7',
    color: COLORS.accent,
    bg: COLORS.accentSoft,
    border: COLORS.accentBorder,
  },
};

export function MarketSessionPill({ session }: MarketSessionPillProps) {
  const config = SESSION_CONFIG[session];
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.35, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View
      className="flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1"
      style={{ backgroundColor: config.bg, borderColor: config.border }}
    >
      <Animated.View
        className="h-1.5 w-1.5 rounded-full"
        style={[{ backgroundColor: config.color }, dotStyle]}
      />
      <Text className="font-sans-semibold text-[11px]" style={{ color: config.color }}>
        {config.label}
      </Text>
    </View>
  );
}

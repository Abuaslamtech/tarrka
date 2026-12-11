import { useEffect, useState } from 'react';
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

interface TarkkaHorizonProps {
  session: UsMarketSession;
  totalPools: number;
  onSaleCount: number;
}

function getSessionLabel(session: UsMarketSession): string {
  switch (session) {
    case 'OPEN':
      return 'NYSE Open · 24/7 Solana';
    case 'WEEKEND':
      return 'Weekend · 24/7 Solana';
    default:
      return 'After-Hours · Live on Solana';
  }
}

function formatNyClock(now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    return now.toISOString().slice(11, 16);
  }
}

export function TarkkaHorizon({
  session,
  totalPools,
}: TarkkaHorizonProps) {
  const [nyTime, setNyTime] = useState(() => formatNyClock(new Date()));
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.28, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);

  useEffect(() => {
    const id = setInterval(() => setNyTime(formatNyClock(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);

  const beaconStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View className="mb-3.5 flex-row items-center justify-between px-0.5">
      <View className="flex-row items-center gap-2">
        <Animated.View
          className="h-2 w-2 rounded-full"
          style={[{ backgroundColor: COLORS.emerald }, beaconStyle]}
        />
        <Text className="font-sans-medium text-[12px] text-secondary">
          {getSessionLabel(session)}
        </Text>
      </View>

      <Text className="font-sans text-[12px] text-muted tabular-nums">
        NYC {nyTime} · {totalPools} pools
      </Text>
    </View>
  );
}

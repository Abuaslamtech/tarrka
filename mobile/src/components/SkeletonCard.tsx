import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

function usePulseOpacity() {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.88, { duration: 850, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));
}

export function SkeletonCard() {
  const animatedStyle = usePulseOpacity();

  return (
    <Animated.View
      style={animatedStyle}
      className="mb-3 rounded-3xl border border-hairline bg-surface p-5"
    >
      <View className="flex-row items-center justify-between">
        <View className="h-3 w-28 rounded bg-surface-elevated" />
        <View className="h-5 w-20 rounded-md bg-surface-elevated" />
      </View>
      <View className="mt-3 h-9 w-36 rounded-lg bg-surface-elevated" />
      <View className="mt-2.5 h-5 w-28 rounded-md bg-surface-elevated" />
      <View className="mt-4 flex-row justify-between border-t border-hairline pt-3.5">
        <View className="gap-1.5">
          <View className="h-2.5 w-14 rounded bg-surface-elevated" />
          <View className="h-4 w-16 rounded bg-surface-elevated" />
        </View>
        <View className="items-center gap-1.5">
          <View className="h-2.5 w-14 rounded bg-surface-elevated" />
          <View className="h-4 w-14 rounded bg-surface-elevated" />
        </View>
        <View className="items-end gap-1.5">
          <View className="h-2.5 w-14 rounded bg-surface-elevated" />
          <View className="h-4 w-16 rounded bg-surface-elevated" />
        </View>
      </View>
    </Animated.View>
  );
}

export function SkeletonRow() {
  const animatedStyle = usePulseOpacity();

  return (
    <Animated.View
      style={animatedStyle}
      className="flex-row items-center justify-between px-1 py-3.5"
    >
      {/* Left: Circular Monogram + Symbol + Subtitle */}
      <View className="flex-1 flex-row items-center gap-3.5 pr-3">
        <View className="h-11 w-11 rounded-full bg-surface-elevated" />
        <View className="gap-2">
          <View className="h-4 w-20 rounded bg-surface-elevated" />
          <View className="h-3 w-32 rounded bg-surface" />
        </View>
      </View>

      {/* Right: Price + Spread */}
      <View className="items-end gap-2">
        <View className="h-4 w-16 rounded bg-surface-elevated" />
        <View className="h-3 w-12 rounded bg-surface" />
      </View>
    </Animated.View>
  );
}

export function SkeletonSpreadGauge() {
  const animatedStyle = usePulseOpacity();

  return (
    <Animated.View
      style={animatedStyle}
      className="mb-3.5 rounded-3xl border border-hairline bg-surface p-4"
    >
      <View className="flex-row items-center justify-between">
        <View className="gap-2">
          <View className="h-2.5 w-28 rounded bg-surface-elevated" />
          <View className="h-7 w-36 rounded-lg bg-surface-elevated" />
          <View className="h-3 w-44 rounded bg-surface-elevated" />
        </View>
        <View className="h-9 w-20 rounded-full bg-surface-elevated" />
      </View>

      <View className="mt-5 h-1.5 w-full rounded-full bg-surface-elevated" />
      <View className="mt-2 flex-row justify-between">
        <View className="h-2 w-14 rounded bg-surface-elevated" />
        <View className="h-2 w-14 rounded bg-surface-elevated" />
        <View className="h-2 w-14 rounded bg-surface-elevated" />
      </View>

      <View className="mt-4 flex-row gap-2">
        <View className="h-7 w-20 rounded-full bg-surface-elevated" />
        <View className="h-7 w-20 rounded-full bg-surface-elevated" />
        <View className="h-7 w-20 rounded-full bg-surface-elevated" />
        <View className="h-7 w-20 rounded-full bg-surface-elevated" />
      </View>
    </Animated.View>
  );
}

export function SkeletonStockDetail() {
  const animatedStyle = usePulseOpacity();

  return (
    <View className="flex-1">
      <Animated.View style={animatedStyle} className="flex-1 px-4 pt-2">
        {/* Clean Price Hero */}
        <View className="mb-4 flex-row items-baseline gap-3">
          <View className="h-9 w-40 rounded-lg bg-surface-elevated" />
          <View className="h-3.5 w-20 rounded bg-surface-elevated" />
        </View>

        {/* Fair-Price Guard Card + SpreadMeter */}
        <View className="mb-5 rounded-3xl border border-hairline bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <View className="h-3 w-28 rounded bg-surface-elevated" />
            <View className="h-5 w-24 rounded-md bg-surface-elevated" />
          </View>

          <View className="mt-3 flex-row justify-between border-t border-hairline pt-3">
            <View className="gap-1.5">
              <View className="h-2.5 w-16 rounded bg-surface-elevated" />
              <View className="h-4 w-20 rounded bg-surface-elevated" />
            </View>
            <View className="items-center gap-1.5">
              <View className="h-2.5 w-16 rounded bg-surface-elevated" />
              <View className="h-4 w-16 rounded bg-surface-elevated" />
            </View>
            <View className="items-end gap-1.5">
              <View className="h-2.5 w-16 rounded bg-surface-elevated" />
              <View className="h-4 w-20 rounded bg-surface-elevated" />
            </View>
          </View>

          <View className="mt-5 h-2 w-full rounded-full bg-surface-elevated" />
          <View className="mt-2.5 flex-row justify-between">
            <View className="h-2.5 w-10 rounded bg-surface-elevated" />
            <View className="h-2.5 w-24 rounded bg-surface-elevated" />
            <View className="h-2.5 w-10 rounded bg-surface-elevated" />
          </View>
        </View>

        {/* Chart Header + 24H/7D Switch */}
        <View className="mb-2 flex-row items-center justify-between">
          <View className="h-4 w-36 rounded bg-surface-elevated" />
          <View className="h-7 w-20 rounded-lg bg-surface-elevated" />
        </View>

        {/* Chart Box */}
        <View className="mb-5 h-60 rounded-3xl border border-hairline bg-surface p-4 justify-between">
          <View className="flex-row justify-between">
            <View className="h-3 w-28 rounded bg-surface-elevated" />
            <View className="h-3 w-20 rounded bg-surface-elevated" />
          </View>
          <View className="h-24 w-full rounded-xl bg-surface-subtle" />
          <View className="flex-row justify-between border-t border-hairline pt-2">
            <View className="h-2.5 w-32 rounded bg-surface-elevated" />
            <View className="h-2.5 w-24 rounded bg-surface-elevated" />
          </View>
        </View>

        {/* Issuer Routing Card */}
        <View className="mb-2 flex-row items-center justify-between">
          <View className="h-4 w-32 rounded bg-surface-elevated" />
          <View className="h-3 w-24 rounded bg-surface-elevated" />
        </View>
        <View className="rounded-2xl border border-hairline bg-surface p-3.5 gap-2">
          <View className="flex-row justify-between">
            <View className="h-4 w-36 rounded bg-surface-elevated" />
            <View className="h-4 w-16 rounded bg-surface-elevated" />
          </View>
          <View className="flex-row justify-between">
            <View className="h-3 w-28 rounded bg-surface-elevated" />
            <View className="h-3 w-20 rounded bg-surface-elevated" />
          </View>
        </View>
      </Animated.View>

      {/* Sticky Bottom Execution Dock Skeleton */}
      <Animated.View
        style={animatedStyle}
        className="flex-row gap-3 border-t border-hairline bg-canvas px-4 pb-3 pt-3"
      >
        <View className="h-12 flex-1 rounded-2xl bg-surface-elevated" />
        <View className="h-12 flex-1 rounded-2xl bg-surface" />
      </Animated.View>
    </View>
  );
}

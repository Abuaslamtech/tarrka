import * as Haptics from 'expo-haptics';
import { ChevronsRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  PanResponder,
  Text,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { COLORS } from '@/constants/colors';

interface SlideToTradeProps {
  label: string;
  accentColor: string;
  softColor: string;
  borderColor: string;
  disabled?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onSlideStateChange?: (sliding: boolean) => void;
}

const THUMB_SIZE = 48;
const TRACK_PADDING = 4;

export function SlideToTrade({
  label,
  accentColor,
  softColor,
  borderColor,
  disabled = false,
  loading = false,
  onConfirm,
  onSlideStateChange,
}: SlideToTradeProps) {
  const [trackWidth, setTrackWidth] = useState(300);
  const translateX = useSharedValue(0);
  const halfwayFired = useSharedValue(false);

  const enabled = !disabled && !loading;
  const maxSlide = Math.max(trackWidth - THUMB_SIZE - TRACK_PADDING * 2, 1);

  useEffect(() => {
    if (!loading) {
      halfwayFired.set(false);
      translateX.set(withSpring(0, { damping: 18, stiffness: 220 }));
    }
  }, [loading, label, translateX, halfwayFired]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 0 && w !== trackWidth) {
      setTrackWidth(w);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => enabled,
        onMoveShouldSetPanResponder: (_, gesture) => enabled && Math.abs(gesture.dx) > 2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          onSlideStateChange?.(true);
          void Haptics.selectionAsync();
        },
        onPanResponderMove: (_, gesture) => {
          if (!enabled) return;
          const clamped = Math.max(0, Math.min(maxSlide, gesture.dx));
          translateX.set(clamped);

          if (clamped >= maxSlide * 0.5 && !halfwayFired.get()) {
            halfwayFired.set(true);
            void Haptics.selectionAsync();
          } else if (clamped < maxSlide * 0.35 && halfwayFired.get()) {
            halfwayFired.set(false);
          }
        },
        onPanResponderRelease: () => {
          onSlideStateChange?.(false);
          if (translateX.get() >= maxSlide * 0.78) {
            translateX.set(withSpring(maxSlide, { damping: 18, stiffness: 260 }));
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            onConfirm();
          } else {
            halfwayFired.set(false);
            translateX.set(withSpring(0, { damping: 16, stiffness: 220 }));
          }
        },
        onPanResponderTerminate: () => {
          onSlideStateChange?.(false);
          halfwayFired.set(false);
          translateX.set(withSpring(0, { damping: 16, stiffness: 220 }));
        },
      }),
    [enabled, maxSlide, translateX, halfwayFired, onConfirm, onSlideStateChange],
  );

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: translateX.value + THUMB_SIZE + TRACK_PADDING,
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, maxSlide * 0.55], [1, 0.15]),
  }));

  return (
    <View
      onLayout={handleLayout}
      className="relative h-14 w-full justify-center overflow-hidden rounded-full border"
      style={{
        backgroundColor: disabled ? COLORS.surface : softColor,
        borderColor: disabled ? COLORS.hairline : borderColor,
        opacity: disabled ? 0.5 : 1,
        padding: TRACK_PADDING,
      }}
      {...panResponder.panHandlers}
    >
      {/* Progressive Fill Track */}
      <Animated.View
        pointerEvents="none"
        className="absolute bottom-0 left-0 top-0 rounded-full"
        style={[fillStyle, { backgroundColor: accentColor, opacity: 0.24 }]}
      />

      {/* Centered Label */}
      <Animated.View
        pointerEvents="none"
        style={labelStyle}
        className="absolute inset-0 items-center justify-center px-14"
      >
        <Text
          className="font-display text-xs tracking-wide"
          style={{ color: disabled ? COLORS.muted : COLORS.primary }}
          numberOfLines={1}
        >
          {loading ? 'Awaiting Wallet Signature...' : label}
        </Text>
      </Animated.View>

      {/* Draggable Thumb */}
      <Animated.View
        pointerEvents="none"
        style={[
          thumbStyle,
          {
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: THUMB_SIZE / 2,
            backgroundColor: disabled ? COLORS.surfaceElevated : accentColor,
          },
        ]}
        className="items-center justify-center"
      >
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.canvas} />
        ) : (
          <ChevronsRight
            size={22}
            color={disabled ? COLORS.muted : COLORS.canvas}
            strokeWidth={2.6}
          />
        )}
      </Animated.View>
    </View>
  );
}

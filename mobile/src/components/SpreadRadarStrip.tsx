import * as Haptics from 'expo-haptics';
import { ArrowUpRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { COLORS } from '@/constants/colors';
import { StockSummary } from '@/types/api';
import { formatSignedPct, formatUsd } from '@/utils/format';

interface SpreadRadarStripProps {
  stocks: StockSummary[];
  onSelectStock: (symbol: string) => void;
  onQuickBuy: (symbol: string) => void;
}

const MAX_SPREAD = 3.0;
const TICK_POSITIONS = [0, 16.6, 33.3, 50, 66.6, 83.3, 100];

export function SpreadRadarStrip({
  stocks,
  onSelectStock,
  onQuickBuy,
}: SpreadRadarStripProps) {
  const candidates = useMemo(() => {
    const withSpread = stocks.filter(
      (s): s is StockSummary & { spreadPct: number } =>
        s.spreadPct !== null && Number.isFinite(s.spreadPct),
    );
    // Sharpest discounts first, plus top markup at the end for contrast
    const sorted = [...withSpread].sort((a, b) => a.spreadPct - b.spreadPct);
    const discounts = sorted.slice(0, 4);
    const topMarkup = sorted[sorted.length - 1];
    if (topMarkup && !discounts.some((d) => d.symbol === topMarkup.symbol)) {
      return [...discounts, topMarkup];
    }
    return discounts;
  }, [stocks]);

  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [barWidth, setBarWidth] = useState(296);

  const activeStock =
    candidates.find((c) => c.symbol === selectedSymbol) ?? candidates[0] ?? null;

  const spreadPct = activeStock?.spreadPct ?? 0;
  const clamped = Math.max(-MAX_SPREAD, Math.min(MAX_SPREAD, spreadPct));
  const targetRatio = (clamped + MAX_SPREAD) / (MAX_SPREAD * 2);

  const needleRatio = useSharedValue(targetRatio);

  useEffect(() => {
    needleRatio.set(withSpring(targetRatio, { damping: 18, stiffness: 210 }));
  }, [targetRatio, needleRatio]);

  const handleBarLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 0 && w !== barWidth) setBarWidth(w);
  };

  const isDiscount = spreadPct <= -0.35;
  const isMarkup = spreadPct >= 0.75;
  const toneColor = isDiscount ? COLORS.emerald : isMarkup ? COLORS.crimson : COLORS.primary;

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: needleRatio.value * barWidth - 6 }],
  }));

  const fillStyle = useAnimatedStyle(() => {
    const center = barWidth / 2;
    const pos = needleRatio.value * barWidth;
    return {
      left: Math.min(center, pos),
      width: Math.max(Math.abs(pos - center), 2),
    };
  });

  if (!activeStock) {
    return null;
  }

  return (
    <View className="relative mb-5 overflow-hidden rounded-3xl border border-hairline bg-surface p-5">
      {/* Subtle reactive ambient corner glow */}
      <View pointerEvents="none" className="absolute inset-0">
        <Svg width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="instrumentGlow" cx="12%" cy="0%" r="65%">
              <Stop offset="0%" stopColor={toneColor} stopOpacity="0.09" />
              <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="360" height="200" fill="url(#instrumentGlow)" />
        </Svg>
      </View>

      {/* Top Hero Row: Selected Ticker + Spread + 1-Tap Action */}
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            onSelectStock(activeStock.symbol);
          }}
          className="flex-1 pr-3 active:opacity-75"
        >
          <Text className="font-sans-medium text-[12px] text-secondary">
            {isDiscount ? 'After-Hours Discount' : isMarkup ? 'After-Hours Markup' : 'Near Parity'}
          </Text>
          <View className="mt-1 flex-row items-baseline gap-2.5">
            <Text className="font-sans-bold text-[26px] tracking-tight text-primary">
              {activeStock.primaryTokenSymbol}
            </Text>
            <Text
              className="font-sans-semibold text-[20px] tabular-nums"
              style={{ color: toneColor }}
            >
              {formatSignedPct(activeStock.spreadPct)}
            </Text>
          </View>
          <Text className="mt-1 font-sans text-[13px] text-secondary tabular-nums">
            Solana {formatUsd(activeStock.onchainPriceUsd)}{' '}
            <Text className="text-muted">vs Wall St {formatUsd(activeStock.referencePriceUsd)}</Text>
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onQuickBuy(activeStock.symbol);
          }}
          className="flex-row items-center gap-1 rounded-full px-4 py-2.5 active:scale-[0.95]"
          style={{
            backgroundColor: isDiscount ? COLORS.emerald : COLORS.surfaceElevated,
            borderWidth: isDiscount ? 0 : 1,
            borderColor: COLORS.hairline,
          }}
        >
          <Text
            className="font-sans-semibold text-[13px]"
            style={{ color: isDiscount ? COLORS.canvas : COLORS.primary }}
          >
            {isDiscount ? 'Buy' : 'Trade'}
          </Text>
          <ArrowUpRight size={14} color={isDiscount ? COLORS.canvas : COLORS.primary} />
        </Pressable>
      </View>

      {/* Calibrated Interactive Parity Ruler */}
      <View className="mt-5">
        <View
          onLayout={handleBarLayout}
          className="relative h-5 w-full justify-center"
        >
          {/* Base Precision Track */}
          <View className="h-[3px] w-full rounded-full bg-surface-elevated" />

          {/* Subtle Ruler Tick Marks */}
          {TICK_POSITIONS.map((pos) => (
            <View
              key={pos}
              pointerEvents="none"
              className="absolute w-[1px]"
              style={{
                left: `${pos}%`,
                height: pos === 50 ? 12 : 6,
                backgroundColor: pos === 50 ? COLORS.hairlineBright : COLORS.hairline,
              }}
            />
          ))}

          {/* Animated Filled Delta Bar from 0% Wall St Parity */}
          <Animated.View
            pointerEvents="none"
            className="absolute h-[3px] rounded-full"
            style={[fillStyle, { backgroundColor: toneColor }]}
          />

          {/* Animated Precision Needle */}
          <Animated.View
            pointerEvents="none"
            className="absolute h-3 w-3 rounded-full border-2"
            style={[
              needleStyle,
              {
                backgroundColor: toneColor,
                borderColor: COLORS.canvas,
              },
            ]}
          />
        </View>

        <View className="mt-1.5 flex-row items-center justify-between">
          <Text className="font-sans text-[11px] text-muted">-3% Discount</Text>
          <Text className="font-sans-medium text-[11px] text-secondary">Wall St 0%</Text>
          <Text className="font-sans text-[11px] text-muted">+3% Markup</Text>
        </View>
      </View>

      {/* Selectable Ticker Switcher Rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-4"
        contentContainerStyle={{ gap: 8 }}
      >
        {candidates.map((item) => {
          const selected = item.symbol === activeStock.symbol;
          const itemColor =
            item.spreadPct <= -0.35
              ? COLORS.emerald
              : item.spreadPct >= 0.75
                ? COLORS.crimson
                : COLORS.secondary;

          return (
            <Pressable
              key={item.symbol}
              onPress={() => {
                void Haptics.selectionAsync();
                setSelectedSymbol(item.symbol);
              }}
              className="flex-row items-center gap-1.5 rounded-full border px-3.5 py-1.5 active:scale-[0.96]"
              style={{
                backgroundColor: selected ? COLORS.surfaceElevated : COLORS.surfaceSubtle,
                borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
              }}
            >
              <Text
                className="font-sans-semibold text-[12px]"
                style={{ color: selected ? COLORS.primary : COLORS.secondary }}
              >
                {item.symbol}
              </Text>
              <Text className="font-sans-medium text-[12px] tabular-nums" style={{ color: itemColor }}>
                {formatSignedPct(item.spreadPct, 1)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

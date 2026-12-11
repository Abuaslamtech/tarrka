import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS } from '@/constants/colors';
import { OhlcvPoint } from '@/types/api';
import { formatSignedPct, formatUsd } from '@/utils/format';

interface SparklineChartProps {
  points: OhlcvPoint[];
  referencePriceUsd?: number | null;
  livePriceUsd?: number | null;
  height?: number;
}

function formatCandleTime(timestampSec: number): string {
  const ms = timestampSec > 1e12 ? timestampSec : timestampSec * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function SparklineChart({
  points,
  referencePriceUsd = null,
  livePriceUsd = null,
  height = 192,
}: SparklineChartProps) {
  const [chartWidth, setChartWidth] = useState(328);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== chartWidth) {
      setChartWidth(nextWidth);
    }
  };

  const geometry = useMemo(() => {
    if (points.length < 2) return null;

    const closes = points.map((p) => p.close);
    const hasRef = referencePriceUsd !== null && Number.isFinite(referencePriceUsd);
    const allValues = hasRef ? [...closes, referencePriceUsd] : closes;
    const min = Math.min(...allValues);
    const max = Math.max(...allValues);
    const range = max - min || 1;
    const paddingX = 10;
    const paddingY = 20;
    const innerWidth = Math.max(chartWidth - paddingX * 2, 1);
    const innerHeight = height - paddingY * 2;

    const toY = (price: number) =>
      paddingY + innerHeight - ((price - min) / range) * innerHeight;

    const coords = closes.map((price, idx) => ({
      x: paddingX + (idx / (closes.length - 1)) * innerWidth,
      y: toY(price),
      price,
      timestamp: points[idx].timestamp,
    }));

    const linePath = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const refY = hasRef ? toY(referencePriceUsd) : null;
    const baselineY = refY !== null ? refY : height;
    const lastX = coords[coords.length - 1].x;
    const firstX = coords[0].x;
    const areaPath = `${linePath} L ${lastX.toFixed(1)} ${baselineY.toFixed(1)} L ${firstX.toFixed(1)} ${baselineY.toFixed(1)} Z`;

    const lastClose = closes[closes.length - 1];
    const effectivePrice =
      livePriceUsd !== null && Number.isFinite(livePriceUsd) ? livePriceUsd : lastClose;
    const isDiscounted = hasRef ? effectivePrice <= referencePriceUsd : lastClose >= closes[0];
    const strokeColor = isDiscounted ? COLORS.emerald : COLORS.crimson;

    return {
      coords,
      linePath,
      areaPath,
      refY,
      strokeColor,
      high: Math.max(...closes),
      low: Math.min(...closes),
    };
  }, [points, referencePriceUsd, livePriceUsd, height, chartWidth]);

  const coordsCount = geometry?.coords.length ?? 0;

  const panGesture = useMemo(() => {
    const scrub = (x: number) => {
      if (coordsCount < 2) return;
      const ratio = Math.max(0, Math.min(1, x / chartWidth));
      const idx = Math.round(ratio * (coordsCount - 1));
      setActiveIndex((prev) => {
        if (prev !== idx) {
          void Haptics.selectionAsync();
        }
        return idx;
      });
    };

    return Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-5, 5])
      .failOffsetY([-14, 14])
      .onBegin((e) => scrub(e.x))
      .onUpdate((e) => scrub(e.x))
      .onFinalize(() => setActiveIndex(null));
  }, [coordsCount, chartWidth]);

  if (!geometry) {
    return (
      <View className="h-48 items-center justify-center rounded-3xl border border-hairline bg-surface-subtle px-6">
        <Text className="text-center font-sans text-xs text-muted">
          Live OHLCV history appears when CoinGecko pool candles are available.
        </Text>
      </View>
    );
  }

  const scrubbedPoint = activeIndex !== null ? geometry.coords[activeIndex] : null;
  const lastPoint = geometry.coords[geometry.coords.length - 1];
  const focusPoint = scrubbedPoint ?? lastPoint;

  const scrubbedSpreadPct =
    scrubbedPoint && referencePriceUsd && referencePriceUsd > 0
      ? ((scrubbedPoint.price - referencePriceUsd) / referencePriceUsd) * 100
      : null;

  return (
    <View className="overflow-hidden rounded-3xl border border-hairline-bright bg-surface-subtle pt-3">
      {/* Live / Scrubbed Telemetry Bar */}
      <View className="flex-row items-center justify-between px-4 pb-1.5">
        {scrubbedPoint ? (
          <View className="flex-row items-center gap-2">
            <Text className="font-mono-bold text-xs text-primary tabular-nums">
              {formatUsd(scrubbedPoint.price)}
            </Text>
            {scrubbedSpreadPct !== null ? (
              <Text
                className="font-mono-bold text-[10px] tabular-nums"
                style={{
                  color: scrubbedSpreadPct <= 0 ? COLORS.emerald : COLORS.crimson,
                }}
              >
                {formatSignedPct(scrubbedSpreadPct)} vs Wall St
              </Text>
            ) : null}
          </View>
        ) : (
          <Text className="font-mono text-[10px] text-muted tabular-nums">
            H {formatUsd(geometry.high)} · L {formatUsd(geometry.low)}
          </Text>
        )}

        {scrubbedPoint ? (
          <Text className="font-mono text-[10px] text-secondary">
            {formatCandleTime(scrubbedPoint.timestamp)}
          </Text>
        ) : geometry.refY !== null ? (
          <View className="flex-row items-center gap-1.5">
            <View className="h-[1.5px] w-3" style={{ backgroundColor: COLORS.secondary }} />
            <Text className="font-mono text-[10px] text-secondary tabular-nums">
              Wall St {formatUsd(referencePriceUsd)}
            </Text>
          </View>
        ) : (
          <Text className="font-mono text-[10px] text-muted">Drag to scrub</Text>
        )}
      </View>

      <GestureDetector gesture={panGesture}>
        <View onLayout={handleLayout}>
          <Svg width={chartWidth} height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
            <Defs>
              <LinearGradient id="tarkkaSpreadGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={geometry.strokeColor} stopOpacity="0.28" />
                <Stop offset="100%" stopColor={geometry.strokeColor} stopOpacity="0.02" />
              </LinearGradient>
            </Defs>

            {/* Dashed Wall St Parity Reference Line */}
            {geometry.refY !== null ? (
              <Line
                x1="0"
                y1={geometry.refY.toFixed(1)}
                x2={chartWidth}
                y2={geometry.refY.toFixed(1)}
                stroke={COLORS.hairlineBright}
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
            ) : null}

            {/* Spread Band Fill (between Solana price and Wall St parity) */}
            <Path d={geometry.areaPath} fill="url(#tarkkaSpreadGrad)" />

            {/* Solana Price Curve */}
            <Path
              d={geometry.linePath}
              stroke={geometry.strokeColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />

            {/* Vertical Scrub Crosshair */}
            {scrubbedPoint ? (
              <Line
                x1={scrubbedPoint.x.toFixed(1)}
                y1="6"
                x2={scrubbedPoint.x.toFixed(1)}
                y2={height - 6}
                stroke={COLORS.hairlineBright}
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            ) : null}

            {/* Ambient Halo + Focus Dot */}
            <Circle
              cx={focusPoint.x.toFixed(1)}
              cy={focusPoint.y.toFixed(1)}
              r="9"
              fill={geometry.strokeColor}
              opacity="0.22"
            />
            <Circle
              cx={focusPoint.x.toFixed(1)}
              cy={focusPoint.y.toFixed(1)}
              r="4.2"
              fill={geometry.strokeColor}
              stroke={COLORS.canvas}
              strokeWidth="2"
            />
          </Svg>
        </View>
      </GestureDetector>

      <View className="flex-row items-center justify-between border-t border-hairline px-4 py-2">
        <Text className="font-mono text-[9px] uppercase tracking-wider text-muted">
          Shaded Band = Fair-Price Spread
        </Text>
        <Text className="font-mono text-[9px] text-secondary">
          {scrubbedPoint ? 'Scrubbing live' : 'Drag chart to inspect'}
        </Text>
      </View>
    </View>
  );
}

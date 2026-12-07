import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS } from '@/constants/colors';
import { OhlcvPoint } from '@/types/api';

interface SparklineChartProps {
  points: OhlcvPoint[];
  height?: number;
  width?: number;
}

export function SparklineChart({
  points,
  height = 140,
  width = 320,
}: SparklineChartProps) {
  if (points.length < 2) {
    return (
      <View className="h-36 items-center justify-center rounded-2xl border border-hairline bg-surface">
        <Text className="text-xs text-muted">
          Chart history will appear when CoinGecko pool OHLCV data is available.
        </Text>
      </View>
    );
  }

  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const paddingY = 12;
  const innerHeight = height - paddingY * 2;

  const coords = closes.map((price, idx) => {
    const x = (idx / (closes.length - 1)) * width;
    const y = paddingY + innerHeight - ((price - min) / range) * innerHeight;
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  const isPositive = closes[closes.length - 1] >= closes[0];
  const strokeColor = isPositive ? COLORS.emerald : COLORS.crimson;

  return (
    <View className="overflow-hidden rounded-2xl border border-hairline bg-surface p-3">
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <Stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>
        <Path d={areaPath} fill="url(#chartGrad)" />
        <Path d={linePath} stroke={strokeColor} strokeWidth="2.2" fill="none" />
      </Svg>
    </View>
  );
}

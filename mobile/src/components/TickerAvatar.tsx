import { Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { StockSummary } from '@/types/api';

interface TickerAvatarProps {
  symbol: string;
  category?: StockSummary['category'];
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: { box: 'h-9 w-9 rounded-full', text: 'text-xs' },
  md: { box: 'h-11 w-11 rounded-full', text: 'text-[13px]' },
  lg: { box: 'h-12 w-12 rounded-full', text: 'text-sm' },
} as const;

export function TickerAvatar({ symbol, size = 'md' }: TickerAvatarProps) {
  const dims = SIZE_CLASSES[size];
  const clean = symbol.replace(/(X|ON)$/i, '').toUpperCase();
  const label = clean.slice(0, 2);

  return (
    <View
      className={`items-center justify-center border ${dims.box}`}
      style={{
        backgroundColor: COLORS.surfaceElevated,
        borderColor: COLORS.hairline,
      }}
    >
      <Text
        className={`font-sans-semibold tracking-tight ${dims.text}`}
        style={{ color: COLORS.primary }}
      >
        {label}
      </Text>
    </View>
  );
}

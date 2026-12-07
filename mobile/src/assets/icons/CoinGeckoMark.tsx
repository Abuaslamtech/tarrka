import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS } from '@/constants/colors';

interface CoinGeckoMarkProps {
  size?: number;
}

export function CoinGeckoMark({ size = 16 }: CoinGeckoMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" fill={COLORS.emerald} opacity={0.18} />
      <Circle cx="12" cy="12" r="9" stroke={COLORS.emerald} strokeWidth="1.75" />
      <Path
        d="M8.5 14.5C9.4 16 11 16.8 12.8 16.5C15.1 16.1 16.5 14.1 16.5 11.8C16.5 9.2 14.4 7.5 12 7.5C9.6 7.5 7.8 9.2 7.8 11.4C7.8 12.2 8.1 13 8.6 13.5"
        stroke={COLORS.emerald}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <Circle cx="13.5" cy="10.5" r="1.2" fill={COLORS.emerald} />
    </Svg>
  );
}

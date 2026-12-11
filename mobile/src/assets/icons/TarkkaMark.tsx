import Svg, { Path, Polygon } from 'react-native-svg';
import { COLORS } from '@/constants/colors';

interface TarkkaMarkProps {
  size?: number;
  ringColor?: string;
  accentColor?: string;
}

const RETICLE_PATHS_REGULAR = [
  'M 154.92 27.54 A 104 104 0 0 1 228.46 101.08 L 197.55 109.37 A 72 72 0 0 0 146.63 58.45 Z',
  'M 228.46 154.92 A 104 104 0 0 1 154.92 228.46 L 146.63 197.55 A 72 72 0 0 0 197.55 146.63 Z',
  'M 101.08 228.46 A 104 104 0 0 1 27.54 154.92 L 58.45 146.63 A 72 72 0 0 0 109.37 197.55 Z',
  'M 27.54 101.08 A 104 104 0 0 1 101.08 27.54 L 109.37 58.45 A 72 72 0 0 0 58.45 109.37 Z',
];

const RETICLE_PATHS_SMALL = [
  'M 169.33 28.22 A 108 108 0 0 1 227.78 86.67 L 190.82 101.98 A 68 68 0 0 0 154.02 65.18 Z',
  'M 227.78 169.33 A 108 108 0 0 1 169.33 227.78 L 154.02 190.82 A 68 68 0 0 0 190.82 154.02 Z',
  'M 86.67 227.78 A 108 108 0 0 1 28.22 169.33 L 65.18 154.02 A 68 68 0 0 0 101.98 190.82 Z',
  'M 28.22 86.67 A 108 108 0 0 1 86.67 28.22 L 101.98 65.18 A 68 68 0 0 0 65.18 101.98 Z',
];

export function TarkkaMark({
  size = 24,
  ringColor = COLORS.primary,
  accentColor = COLORS.emerald,
}: TarkkaMarkProps) {
  const isSmallCut = size <= 24;
  const paths = isSmallCut ? RETICLE_PATHS_SMALL : RETICLE_PATHS_REGULAR;

  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" fill="none">
      {paths.map((d, index) => (
        <Path key={index} fill={ringColor} d={d} />
      ))}
      <Polygon
        fill={accentColor}
        points={isSmallCut ? '128,88 168,128 128,168 88,128' : '128,92 164,128 128,164 92,128'}
      />
    </Svg>
  );
}

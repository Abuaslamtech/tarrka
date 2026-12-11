import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { COLORS } from '@/constants/colors';

interface ReticleFrameProps {
  size?: number;
  locked?: boolean;
}

export function ReticleFrame({ size = 220, locked = false }: ReticleFrameProps) {
  const stroke = locked ? COLORS.emerald : COLORS.primary;
  const cornerStrokeWidth = 3.5;

  return (
    <Svg width={size} height={size} viewBox="0 0 220 220" fill="none">
      {/* Top-Left Corner */}
      <Path
        d="M 16 54 L 16 28 Q 16 16 28 16 L 54 16"
        stroke={stroke}
        strokeWidth={cornerStrokeWidth}
        strokeLinecap="round"
      />
      {/* Top-Right Open Quadrant Beacon (echoing Eclipse Reticle 270° opening) */}
      <Circle cx={196} cy={24} r={5.5} fill={COLORS.emerald} />
      {/* Bottom-Left Corner */}
      <Path
        d="M 16 166 L 16 192 Q 16 204 28 204 L 54 204"
        stroke={stroke}
        strokeWidth={cornerStrokeWidth}
        strokeLinecap="round"
      />
      {/* Bottom-Right Corner */}
      <Path
        d="M 204 166 L 204 192 Q 204 204 192 204 L 166 204"
        stroke={stroke}
        strokeWidth={cornerStrokeWidth}
        strokeLinecap="round"
      />
      {/* Center Fair-Price Scan Diamond */}
      <Polygon
        points="110,97 123,110 110,123 97,110"
        stroke={COLORS.emerald}
        strokeWidth={2}
        fill={locked ? COLORS.emeraldSoft : COLORS.transparent}
      />
    </Svg>
  );
}

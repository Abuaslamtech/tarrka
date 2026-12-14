import { Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { ExitGrade } from '@/types/api';

type BadgeTone = 'emerald' | 'amber' | 'crimson';

const GRADE_META: Record<ExitGrade, { label: string; tone: BadgeTone }> = {
  HEALTHY: { label: 'HEALTHY', tone: 'emerald' },
  CAUTION: { label: 'CAUTION', tone: 'amber' },
  TRAPPED: { label: 'TRAPPED', tone: 'crimson' },
  NO_EXIT: { label: 'NO EXIT', tone: 'crimson' },
};

const TONE_STYLES: Record<BadgeTone, { bg: string; border: string; text: string }> = {
  emerald: { bg: COLORS.emeraldDeep, border: COLORS.emeraldBorder, text: COLORS.emerald },
  amber: { bg: COLORS.amberSoft, border: COLORS.amberBorder, text: COLORS.amber },
  crimson: { bg: COLORS.crimsonDeep, border: COLORS.crimsonBorder, text: COLORS.crimson },
};

interface ExitGradeBadgeProps {
  grade: ExitGrade;
  haircutPct?: number | null;
  compact?: boolean;
}

export function ExitGradeBadge({ grade, haircutPct, compact = false }: ExitGradeBadgeProps) {
  const meta = GRADE_META[grade];
  const palette = TONE_STYLES[meta.tone];

  return (
    <View
      className="flex-row items-center gap-1.5 rounded-full border px-2.5 py-1"
      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
    >
      <Text className="font-sans-semibold text-[11px]" style={{ color: palette.text }}>
        {meta.label}
      </Text>
      {!compact && haircutPct !== null && haircutPct !== undefined && Number.isFinite(haircutPct) ? (
        <Text
          className="font-sans-medium text-[11px] tabular-nums"
          style={{ color: palette.text }}
        >
          {haircutPct >= 0.05 ? '−' : ''}{haircutPct.toFixed(1)}%
        </Text>
      ) : null}
    </View>
  );
}

import { Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { BuyFairPriceStatus, SellFairPriceStatus } from '@/types/api';

export type FairPriceTone = 'emerald' | 'neutral' | 'amber' | 'crimson';

export interface FairPriceBadgeMeta {
  label: string;
  spreadText: string;
  tone: FairPriceTone;
}

export function getFairPriceBadgeMeta(
  status: BuyFairPriceStatus | SellFairPriceStatus,
  spreadPct: number | null,
): FairPriceBadgeMeta {
  const spreadText =
    spreadPct !== null && Number.isFinite(spreadPct)
      ? `${spreadPct > 0 ? '+' : ''}${spreadPct.toFixed(2)}%`
      : '—';

  switch (status) {
    case 'ON_SALE':
      return { label: 'ON SALE', spreadText, tone: 'emerald' };
    case 'SELL_PREMIUM':
      return { label: 'SELL PREMIUM', spreadText, tone: 'emerald' };
    case 'OVERPRICED':
      return { label: 'MARKUP', spreadText, tone: 'crimson' };
    case 'DISCOUNT_WARNING':
      return { label: 'DISCOUNT', spreadText, tone: 'amber' };
    case 'FAIR_PRICE':
      return { label: 'FAIR PRICE', spreadText, tone: 'neutral' };
    default:
      return { label: 'LIVE QUOTE', spreadText, tone: 'neutral' };
  }
}

interface FairPriceBadgeProps {
  status: BuyFairPriceStatus | SellFairPriceStatus;
  spreadPct: number | null;
  compact?: boolean;
}

const TONE_STYLES: Record<FairPriceTone, { bg: string; border: string; text: string }> = {
  emerald: { bg: COLORS.emeraldDeep, border: COLORS.emeraldBorder, text: COLORS.emerald },
  neutral: { bg: COLORS.surfaceElevated, border: COLORS.hairline, text: COLORS.secondary },
  amber: { bg: COLORS.amberSoft, border: COLORS.hairline, text: COLORS.amber },
  crimson: { bg: COLORS.crimsonDeep, border: COLORS.hairline, text: COLORS.crimson },
};

export function FairPriceBadge({
  status,
  spreadPct,
  compact = false,
}: FairPriceBadgeProps) {
  const meta = getFairPriceBadgeMeta(status, spreadPct);
  const palette = TONE_STYLES[meta.tone];

  return (
    <View
      className="flex-row items-center gap-1.5 rounded-full border px-2.5 py-1"
      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
    >
      <Text
        className="font-sans-semibold text-[11px]"
        style={{ color: palette.text }}
      >
        {meta.label}
      </Text>
      {!compact && meta.spreadText !== '—' ? (
        <Text
          className="font-sans-medium text-[11px] tabular-nums"
          style={{ color: palette.text }}
        >
          {meta.spreadText}
        </Text>
      ) : null}
    </View>
  );
}

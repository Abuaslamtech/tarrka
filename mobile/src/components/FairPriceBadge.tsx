import { Text, View } from 'react-native';
import { BuyFairPriceStatus, SellFairPriceStatus } from '@/types/api';

export type FairPriceTone = 'emerald' | 'accent' | 'amber' | 'crimson';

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
      return { label: 'OVERPRICED', spreadText, tone: 'crimson' };
    case 'DISCOUNT_WARNING':
      return { label: 'DISCOUNT WARN', spreadText, tone: 'amber' };
    case 'FAIR_PRICE':
      return { label: 'FAIR PRICE', spreadText, tone: 'accent' };
    default:
      return { label: 'LIVE QUOTE', spreadText, tone: 'accent' };
  }
}

interface FairPriceBadgeProps {
  status: BuyFairPriceStatus | SellFairPriceStatus;
  spreadPct: number | null;
  compact?: boolean;
}

const TONE_CONTAINER: Record<FairPriceTone, string> = {
  emerald: 'border-brand-emerald/40 bg-brand-emerald/15',
  accent: 'border-brand-accent/40 bg-brand-accent/15',
  amber: 'border-brand-amber/40 bg-brand-amber/15',
  crimson: 'border-brand-crimson/40 bg-brand-crimson/15',
};

const TONE_TEXT: Record<FairPriceTone, string> = {
  emerald: 'text-brand-emerald',
  accent: 'text-brand-accent',
  amber: 'text-brand-amber',
  crimson: 'text-brand-crimson',
};

export function FairPriceBadge({
  status,
  spreadPct,
  compact = false,
}: FairPriceBadgeProps) {
  const meta = getFairPriceBadgeMeta(status, spreadPct);

  return (
    <View
      className={`flex-row items-center gap-1.5 rounded-lg border px-2 py-1 ${TONE_CONTAINER[meta.tone]}`}
    >
      <Text className={`text-[11px] font-bold tracking-wide ${TONE_TEXT[meta.tone]}`}>
        {meta.label}
      </Text>
      {!compact ? (
        <Text className={`text-[11px] font-semibold tabular-nums ${TONE_TEXT[meta.tone]}`}>
          {meta.spreadText}
        </Text>
      ) : null}
    </View>
  );
}

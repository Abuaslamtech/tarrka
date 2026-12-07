import { Text, View } from 'react-native';
import { UsMarketSession } from '@/types/api';

interface MarketSessionPillProps {
  session: UsMarketSession;
}

const SESSION_CONFIG: Record<
  UsMarketSession,
  { label: string; dotClass: string; textClass: string }
> = {
  OPEN: {
    label: 'US Market Open',
    dotClass: 'bg-brand-emerald',
    textClass: 'text-brand-emerald',
  },
  AFTER_HOURS: {
    label: 'After-Hours 24/7',
    dotClass: 'bg-brand-amber',
    textClass: 'text-brand-amber',
  },
  WEEKEND: {
    label: 'Weekend 24/7 Mode',
    dotClass: 'bg-brand-accent',
    textClass: 'text-brand-accent',
  },
};

export function MarketSessionPill({ session }: MarketSessionPillProps) {
  const config = SESSION_CONFIG[session];

  return (
    <View className="flex-row items-center gap-2 self-start rounded-full border border-hairline bg-surface px-3 py-1.5">
      <View className={`h-2 w-2 rounded-full ${config.dotClass}`} />
      <Text className={`text-xs font-semibold ${config.textClass}`}>{config.label}</Text>
    </View>
  );
}

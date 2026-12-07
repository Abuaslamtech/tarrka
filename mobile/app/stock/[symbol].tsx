import { useLocalSearchParams } from 'expo-router';
import { StockDetailScreen } from '@/screens/StockDetailScreen';

export default function StockDetailRoute() {
  const { symbol } = useLocalSearchParams<{ symbol: string }>();
  return <StockDetailScreen symbol={typeof symbol === 'string' ? symbol : 'NVDA'} />;
}

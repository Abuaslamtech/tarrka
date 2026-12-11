import { Tabs } from 'expo-router';
import { FloatingNavDock } from '@/components/FloatingNavDock';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingNavDock {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Markets' }} />
      <Tabs.Screen name="alerts" options={{ title: 'Radar' }} />
      <Tabs.Screen name="portfolio" options={{ title: 'Portfolio' }} />
    </Tabs>
  );
}

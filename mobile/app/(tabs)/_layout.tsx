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
      <Tabs.Screen name="index" options={{ title: 'Exit' }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alerts' }} />
      <Tabs.Screen name="park" options={{ title: 'Markets' }} />
    </Tabs>
  );
}

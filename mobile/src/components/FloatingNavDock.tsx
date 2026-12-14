import * as Haptics from 'expo-haptics';
import { Tabs, useRouter } from 'expo-router';
import { Bell, DoorOpen, Landmark, ScanLine } from 'lucide-react-native';
import { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/colors';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_META: Record<
  string,
  { label: string; href: '/' | '/alerts' | '/park'; Icon: typeof DoorOpen }
> = {
  index: { label: 'Exit', href: '/', Icon: DoorOpen },
  alerts: { label: 'Alerts', href: '/alerts', Icon: Bell },
  park: { label: 'Markets', href: '/park', Icon: Landmark },
};

export function FloatingNavDock({ state, descriptors }: TabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      className="flex-row items-center justify-center gap-3 bg-canvas px-4 pt-2"
      style={{ paddingBottom: bottomOffset }}
    >
      {/* Floating 3-Tab Glass Pill */}
      <View
        className="flex-1 flex-row items-center rounded-full border p-1"
        style={{
          backgroundColor: COLORS.dockGlass,
          borderColor: COLORS.dockBorder,
        }}
      >
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;

          const isFocused = state.index === index;
          const { options } = descriptors[route.key];
          const IconComponent = meta.Icon;

          const onPress = () => {
            void Haptics.selectionAsync();
            if (!isFocused) {
              router.navigate(meta.href);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? meta.label}
              onPress={onPress}
              className="flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 active:scale-[0.97]"
              style={{
                backgroundColor: isFocused ? COLORS.dockActive : COLORS.transparent,
              }}
            >
              <IconComponent
                size={19}
                color={isFocused ? COLORS.emerald : COLORS.secondary}
                strokeWidth={isFocused ? 2.2 : 1.8}
              />
              <Text
                className="font-sans-medium text-[11px]"
                style={{ color: isFocused ? COLORS.primary : COLORS.secondary }}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Clearly labeled scanner action */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan a token for exit value and risk"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/scan');
        }}
        className="min-h-14 min-w-14 items-center justify-center rounded-full border px-2 active:scale-[0.94]"
        style={{
          backgroundColor: COLORS.emeraldDeep,
          borderColor: COLORS.emeraldBorder,
        }}
      >
        <ScanLine size={19} color={COLORS.emerald} strokeWidth={2} />
        <Text className="mt-0.5 font-sans-semibold text-[11px] text-primary">Scan</Text>
      </Pressable>
    </View>
  );
}

import * as Haptics from 'expo-haptics';
import { Tabs, useRouter } from 'expo-router';
import { Briefcase, Radar, ScanLine, TrendingUp } from 'lucide-react-native';
import { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { COLORS } from '@/constants/colors';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_META: Record<
  string,
  { label: string; href: '/' | '/alerts' | '/portfolio'; Icon: typeof TrendingUp }
> = {
  index: { label: 'Markets', href: '/', Icon: TrendingUp },
  alerts: { label: 'Radar', href: '/alerts', Icon: Radar },
  portfolio: { label: 'Portfolio', href: '/portfolio', Icon: Briefcase },
};

export function FloatingNavDock({ state, descriptors }: TabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      className="absolute bottom-0 left-0 right-0 flex-row items-center justify-center gap-3 px-4 pt-6"
      style={{ paddingBottom: bottomOffset }}
    >
      {/* Subtle Obsidian Scroll Fade Behind Dock */}
      <View pointerEvents="none" className="absolute inset-0">
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="dockFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={COLORS.canvas} stopOpacity="0" />
              <Stop offset="45%" stopColor={COLORS.canvas} stopOpacity="0.82" />
              <Stop offset="100%" stopColor={COLORS.canvas} stopOpacity="0.98" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#dockFade)" />
        </Svg>
      </View>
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

      {/* Detached Dark Neutral Scan-to-Own Action Orb */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open Scan-to-Own Camera"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/scan');
        }}
        className="h-14 w-14 items-center justify-center rounded-full border active:scale-[0.94]"
        style={{
          backgroundColor: COLORS.surfaceElevated,
          borderColor: COLORS.dockBorder,
        }}
      >
        <ScanLine size={21} color={COLORS.primary} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

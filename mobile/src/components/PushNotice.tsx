import { Linking, Pressable, Text, View } from 'react-native'
import { refreshPushRegistration, usePushNotifications } from '@/hooks/usePushNotifications'

export function PushNotice() {
  const { status } = usePushNotifications()
  if (status === 'ready') return null
  const prompt = status === 'prompt'
  const denied = status === 'denied'
  return (
    <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-surface-elevated px-3">
      <Text className="flex-1 py-3 font-sans text-xs leading-5 text-secondary" accessibilityLiveRegion="polite">
        {status === 'checking'
          ? 'Checking notifications…'
          : denied || prompt
            ? 'Allow notifications to receive alerts.'
            : 'This device can’t receive alerts right now.'}
      </Text>
      {status !== 'checking' && (
        <Pressable
          accessibilityRole="button"
          onPress={() => (denied ? void Linking.openSettings() : void refreshPushRegistration(prompt))}
          className="px-2 py-4"
        >
          <Text className="font-sans-semibold text-xs text-brand-emerald">{denied ? 'Settings' : prompt ? 'Enable' : 'Retry'}</Text>
        </Pressable>
      )}
    </View>
  )
}

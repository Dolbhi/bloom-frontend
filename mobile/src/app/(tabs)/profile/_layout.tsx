import { Stack } from 'expo-router';

import { colors } from '@/theme/colors';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function ProfileStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.purple,
        headerStyle: { backgroundColor: colors.petalWhite },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="review" options={{ title: 'Community review' }} />
      <Stack.Screen name="sightings" options={{ title: 'Your sightings' }} />
    </Stack>
  );
}

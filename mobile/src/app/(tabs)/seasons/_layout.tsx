import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

// Keep plant details inside the Seasons tab so leaving details returns to the
// Seasons screen with its selection and scroll position intact.
export default function SeasonsStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

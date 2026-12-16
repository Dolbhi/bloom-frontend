import { useEffect, useState } from 'react';
import { Keyboard, Linking, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { router, useGlobalSearchParams, useLocalSearchParams } from 'expo-router';
import { confirmPasswordReset } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value;
  return value?.[0] ?? null;
}

function readBrowserResetParams(): { uid: string | null; token: string | null } {
  if (typeof globalThis === 'undefined' || !('location' in globalThis)) {
    return { uid: null, token: null };
  }
  const location = (globalThis as typeof globalThis & {
    location: { search: string; hash: string; href: string };
  }).location;
  const queryPart = (location.search
    || (location.hash.includes('?') ? location.hash.split('?')[1] : '')
  ).replace(/&amp;/gi, '&');
  const fromHref = (() => {
    try {
      return new URL(location.href.replace(/&amp;/gi, '&')).searchParams;
    } catch {
      return null;
    }
  })();
  const query = new URLSearchParams(queryPart);
  return {
    uid: query.get('uid') ?? fromHref?.get('uid') ?? null,
    token: query.get('token') ?? fromHref?.get('token') ?? null,
  };
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ uid?: string | string[]; token?: string | string[] }>();
  const globalParams = useGlobalSearchParams<{ uid?: string | string[]; token?: string | string[] }>();
  const routeUid = firstParam(params.uid);
  const routeToken = firstParam(params.token);
  const globalUid = firstParam(globalParams.uid);
  const globalToken = firstParam(globalParams.token);
  const [initialUrlParams, setInitialUrlParams] = useState(readBrowserResetParams);
  const liveUrlParams = readBrowserResetParams();
  const uid = routeUid ?? globalUid ?? liveUrlParams.uid ?? initialUrlParams.uid;
  const token = routeToken ?? globalToken ?? liveUrlParams.token ?? initialUrlParams.token;

  useEffect(() => {
    let active = true;
    void Linking.getInitialURL().then((url) => {
      if (!active || !url) return;
      try {
        const parsed = new URL(url);
        setInitialUrlParams({
          uid: parsed.searchParams.get('uid'),
          token: parsed.searchParams.get('token'),
        });
      } catch {
        setInitialUrlParams({ uid: null, token: null });
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const passwordError = !password
    ? 'Enter a new password.'
    : password.length < 8
      ? 'Passwords must be at least 8 characters.'
      : undefined;
  const confirmationError = !confirmation
    ? 'Confirm your new password.'
    : password !== confirmation
      ? 'The passwords do not match.'
      : undefined;

  const submit = async () => {
    Keyboard.dismiss();
    setAttempted(true);
    setFeedback(null);
    const pageParams = readBrowserResetParams();
    const submitUid = routeUid ?? globalUid ?? pageParams.uid ?? initialUrlParams.uid;
    const submitToken = routeToken ?? globalToken ?? pageParams.token ?? initialUrlParams.token;
    if (!submitUid || !submitToken) {
      setFeedback('This password reset link is incomplete or invalid.');
      return;
    }
    if (passwordError || confirmationError) return;

    setBusy(true);
    try {
      const result = await confirmPasswordReset(submitUid, submitToken, password);
      setSucceeded(true);
      setFeedback(result.message || 'Password reset successfully.');
      setPassword('');
      setConfirmation('');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'This password reset link is invalid or has expired.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BloomScreen
      botanical
      insetHorizontal
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>
            Choose a new password
          </Text>
        </View>
      }
    >
      {succeeded ? (
        <View style={styles.form}>
          <View style={styles.success}>
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.noticeText}>
              {feedback}
            </Text>
          </View>
          <BloomButton
            label="Back to sign in"
            width="100%"
            onPress={() => router.replace('/profile/account')}
          />
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>New password</Text>
            <TextInput
              mode="outlined"
              accessibilityLabel="New password, required"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              error={attempted && Boolean(passwordError)}
              outlineStyle={styles.outline}
              style={styles.input}
            />
            {attempted && passwordError && <Text style={styles.error}>{passwordError}</Text>}
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Confirm new password</Text>
            <TextInput
              mode="outlined"
              accessibilityLabel="Confirm new password, required"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              value={confirmation}
              onChangeText={setConfirmation}
              placeholder="Re-enter your password"
              error={attempted && Boolean(confirmationError)}
              outlineStyle={styles.outline}
              style={styles.input}
            />
            {attempted && confirmationError && <Text style={styles.error}>{confirmationError}</Text>}
          </View>
          {feedback && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
              {feedback}
            </Text>
          )}
          <BloomButton
            label="Reset password"
            width="100%"
            disabled={busy}
            onPress={() => void submit()}
          />
        </View>
      )}
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  form: { gap: Spacing.three, marginTop: Spacing.four },
  field: { gap: Spacing.two },
  label: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  outline: { borderRadius: Radii[16] },
  input: { minHeight: ControlSize.minimumTouch, backgroundColor: colors.white },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21 },
  success: {
    backgroundColor: colors.paleGreen,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[16],
    padding: Spacing.three,
  },
  noticeText: { color: colors.deepPlum, fontSize: 15, lineHeight: 22 },
});

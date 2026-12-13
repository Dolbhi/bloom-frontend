import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router, useGlobalSearchParams, useLocalSearchParams } from 'expo-router';
import { verifyEmail } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value;
  return value?.[0] ?? null;
}

function readBrowserVerificationParams(): { uid: string | null; token: string | null } {
  if (typeof globalThis === 'undefined' || !('location' in globalThis)) {
    return { uid: null, token: null };
  }
  const location = (globalThis as typeof globalThis & {
    location: { search: string; hash: string; href: string };
  }).location;
  const queryPart = (location.search
    || (location.hash.includes('?') ? location.hash.split('?')[1] : '')
  ).replace(/&amp;/gi, '&');
  try {
    const query = new URL(location.href.replace(/&amp;/gi, '&')).searchParams;
    return {
      uid: query.get('uid') ?? new URLSearchParams(queryPart).get('uid'),
      token: query.get('token') ?? new URLSearchParams(queryPart).get('token'),
    };
  } catch {
    const query = new URLSearchParams(queryPart);
    return { uid: query.get('uid'), token: query.get('token') };
  }
}

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ uid?: string | string[]; token?: string | string[] }>();
  const globalParams = useGlobalSearchParams<{ uid?: string | string[]; token?: string | string[] }>();
  const started = useRef<string | null>(null);
  const [initialUrlParams, setInitialUrlParams] = useState(readBrowserVerificationParams);
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    const browserParams = readBrowserVerificationParams();
    const uid =
      firstParam(params.uid)
      ?? firstParam(globalParams.uid)
      ?? browserParams.uid
      ?? initialUrlParams.uid;
    const token =
      firstParam(params.token)
      ?? firstParam(globalParams.token)
      ?? browserParams.token
      ?? initialUrlParams.token;
    if (!uid || !token) {
      setBusy(false);
      setFeedback('This verification link is incomplete or invalid.');
      return;
    }

    const verificationKey = `${uid}:${token}`;
    if (started.current === verificationKey) return;
    started.current = verificationKey;
    setBusy(true);
    setFeedback(null);

    void verifyEmail(uid, token)
      .then((result) => {
        setSucceeded(true);
        setFeedback(result.message || 'Email verified successfully.');
      })
      .catch((error) => {
        setFeedback(error instanceof Error ? error.message : 'This verification link is invalid or has expired.');
      })
      .finally(() => setBusy(false));
  }, [params.token, params.uid, globalParams.token, globalParams.uid, initialUrlParams.uid, initialUrlParams.token]);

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
        // Leave the route and browser fallbacks intact.
      }
    });
    return () => { active = false; };
  }, []);

  return (
    <BloomScreen
      botanical
      insetHorizontal
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>
            Verify your email
          </Text>
        </View>
      }
    >
      <View style={styles.form}>
        <View style={succeeded ? styles.success : styles.notice}>
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.noticeText}>
            {busy ? 'Verifying your email address...' : feedback}
          </Text>
        </View>
        <BloomButton
          label="Back to sign in"
          width="100%"
          disabled={busy}
          onPress={() => router.replace('/profile/account')}
        />
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  form: { gap: Spacing.three, marginTop: Spacing.four },
  notice: {
    backgroundColor: colors.pollenBackground,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  success: {
    backgroundColor: colors.paleGreen,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  noticeText: { color: colors.deepPlum, fontSize: 15, lineHeight: 22 },
});

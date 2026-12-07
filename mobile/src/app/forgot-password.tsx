import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { requestPasswordReset } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

const confirmationFallback =
  'If an account exists for this address, a password reset email has been sent.';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const emailError = !email.trim()
    ? 'Enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter an email address in the form name@example.com.'
      : undefined;

  const submit = async () => {
    Keyboard.dismiss();
    setAttempted(true);
    setFeedback(null);
    if (emailError) return;

    setBusy(true);
    try {
      const result = await requestPasswordReset(email.trim());
      setSent(true);
      setFeedback(result.message || confirmationFallback);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'The password reset request failed.');
    } finally {
      setBusy(false);
    }
  };

  const backToSignIn = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile/account');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'ios'} behavior="padding">
      <BloomScreen
        botanical
        insetHorizontal
        contentContainerStyle={styles.content}
        header={
          <View style={styles.header}>
            <BloomLogo />
            <Text accessibilityRole="header" style={displayTypography.screenHeading}>
              Reset your password
            </Text>
          </View>
        }
      >
        <View style={styles.form}>
          <Text style={styles.body}>
            Enter the email address linked to your Bloom account and we will send you a link to
            choose a new password.
          </Text>
          {sent ? (
            <View style={styles.notice}>
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.noticeText}>
                {feedback}
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>Email address</Text>
                <TextInput
                  mode="outlined"
                  accessibilityLabel="Email address, required"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    setFeedback(null);
                  }}
                  placeholder="name@example.com"
                  error={attempted && Boolean(emailError)}
                  outlineStyle={styles.outline}
                  style={styles.input}
                />
                {attempted && emailError && <Text style={styles.error}>{emailError}</Text>}
              </View>
              <BloomButton
                label="Send reset link"
                width="100%"
                disabled={busy}
                onPress={() => void submit()}
              />
            </>
          )}
          <BloomButton variant="secondary" label="Back to sign in" width="100%" onPress={backToSignIn} />
        </View>
        {!sent && feedback && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.feedback}>
            {feedback}
          </Text>
        )}
      </BloomScreen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  form: { gap: Spacing.three, marginTop: Spacing.four },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  field: { gap: Spacing.two },
  label: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  outline: { borderRadius: Radii[16] },
  input: { minHeight: ControlSize.minimumTouch, backgroundColor: colors.white },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21 },
  notice: {
    backgroundColor: colors.paleGreen,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[16],
    padding: Spacing.three,
  },
  noticeText: { color: colors.deepPlum, fontSize: 15, lineHeight: 23 },
  feedback: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21, marginTop: Spacing.three },
});

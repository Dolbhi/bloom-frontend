import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { login, resendVerification, signup, updateDisplayName } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomFilterChip } from '@/components/BloomFilterChip';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { useAuth } from '@/context/AuthContext';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

const modes = ['Sign in', 'Create account'] as const;
type Mode = (typeof modes)[number];

export default function AccountScreen() {
  const { status, user, refresh, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>('Sign in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const registering = mode === 'Create account';
  const authenticated = status === 'authenticated';

  const emailError = !email.trim()
    ? 'Enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter an email address in the form name@example.com.'
      : undefined;
  const passwordError = !password
    ? 'Enter your password.'
    : registering && password.length < 8
      ? 'Passwords must be at least 8 characters.'
      : undefined;
  const confirmationError = registering
    ? !confirmation
      ? 'Confirm your password.'
      : password !== confirmation
        ? 'The passwords do not match.'
        : undefined
    : undefined;

  const submit = async () => {
    Keyboard.dismiss();
    setAttempted(true);
    setFeedback(null);
    if (emailError || passwordError || confirmationError) return;
    if (registering && displayName.trim().length > 50) {
      setFeedback('Display name must be 50 characters or fewer.');
      return;
    }

    setBusy(true);
    try {
      if (registering) {
        await signup(email.trim(), password, displayName.trim());
        setFeedback('Account created. Check your email to verify the account before write actions.');
        await refresh();
      } else {
        await login(email.trim(), password);
        setFeedback('Signed in successfully.');
        await refresh();
      }
      setPassword('');
      setConfirmation('');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'The account request failed.');
    } finally {
      setBusy(false);
    }
  };

  const resendEmail = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await resendVerification(email.trim());
      setFeedback(result.message);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not resend the verification email.');
    } finally {
      setBusy(false);
    }
  };

  const saveDisplayName = async () => {
    const nextDisplayName = (displayName.trim() || user?.display_name || '').trim();
    if (!nextDisplayName) {
      setFeedback('Enter a display name.');
      return;
    }
    if (nextDisplayName.length > 50) {
      setFeedback('Display name must be 50 characters or fewer.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await updateDisplayName(nextDisplayName);
      await refresh();
      setFeedback('Display name updated.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not update the display name.');
    } finally {
      setBusy(false);
    }
  };

  const exploreAsGuest = () => {
    router.dismissAll();
    router.navigate('/');
  };

  return (
    <KeyboardAvoidingView style={styles.screen} enabled={Platform.OS === 'ios'} behavior="padding">
      <BloomScreen
        botanical
        insetTop={false}
        insetHorizontal
        contentContainerStyle={styles.content}
        header={
          <View style={styles.header}>
            <BloomLogo />
            <Text accessibilityRole="header" style={displayTypography.screenHeading}>
              {authenticated ? 'Account' : mode}
            </Text>
          </View>
        }
      >
        {authenticated && user ? (
          <View style={styles.form}>
            <View style={styles.userCard}>
              <Text style={styles.cardHeading}>{user.display_name || user.email}</Text>
              <Text style={styles.body}>{user.email}</Text>
              <Text style={styles.body}>
                {user.is_email_verified ? 'Email verified' : 'Email verification required'}
              </Text>
              <Text style={styles.helper}>
                Reputation {user.reputation} · {user.role}
              </Text>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Display name</Text>
              <TextInput
                mode="outlined"
                value={displayName || user.display_name}
                onChangeText={setDisplayName}
                maxLength={50}
                outlineStyle={styles.outline}
                style={styles.input}
              />
            </View>
            <BloomButton label="Save display name" width="100%" disabled={busy} onPress={() => void saveDisplayName()} />
            <BloomButton
              variant="secondary"
              label="Sign out"
              width="100%"
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                await signOut();
                setBusy(false);
              }}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <View style={styles.modes}>
              {modes.map((item) => (
                <BloomFilterChip
                  key={item}
                  label={mode === item ? `✓ ${item}` : item}
                  accessibilityLabel={item}
                  selected={mode === item}
                  selectedTreatment="solid"
                  onPress={() => {
                    setMode(item);
                    setAttempted(false);
                    setFeedback(null);
                  }}
                />
              ))}
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Email address</Text>
              <TextInput
                mode="outlined"
                accessibilityLabel="Email address, required"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                value={email}
                onChangeText={(value) => { setEmail(value); setFeedback(null); }}
                placeholder="name@example.com"
                error={attempted && Boolean(emailError)}
                outlineStyle={styles.outline}
                style={styles.input}
              />
              {attempted && emailError && <Text style={styles.error}>{emailError}</Text>}
            </View>
            {registering && (
              <View style={styles.field}>
                <Text style={styles.label}>Display name</Text>
                <TextInput
                  mode="outlined"
                  value={displayName}
                  onChangeText={setDisplayName}
                  maxLength={50}
                  outlineStyle={styles.outline}
                  style={styles.input}
                />
              </View>
            )}
            <PasswordField
              label="Password"
              value={password}
              visible={passwordVisible}
              error={attempted ? passwordError : undefined}
              onChangeText={(value) => { setPassword(value); setFeedback(null); }}
              onToggle={() => setPasswordVisible((current) => !current)}
            />
            {!registering && (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Forgot password?"
                onPress={() => router.push('/forgot-password')}
                style={styles.forgotPassword}
              >
                <Text style={styles.forgotPasswordLabel}>Forgot password?</Text>
              </Pressable>
            )}
            {registering && (
              <PasswordField
                label="Confirm password"
                value={confirmation}
                visible={confirmationVisible}
                error={attempted ? confirmationError : undefined}
                onChangeText={(value) => { setConfirmation(value); setFeedback(null); }}
                onToggle={() => setConfirmationVisible((current) => !current)}
              />
            )}
            <BloomButton
              label={registering ? 'Create account' : 'Sign in'}
              width="100%"
              disabled={busy}
              onPress={() => void submit()}
            />
            {!registering && (
              <BloomButton
                variant="secondary"
                label="Resend verification email"
                width="100%"
                disabled={busy || Boolean(emailError)}
                onPress={() => void resendEmail()}
              />
            )}
            <BloomButton variant="secondary" label="Explore the map as a guest" width="100%" onPress={exploreAsGuest} />
          </View>
        )}
        {feedback && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.feedback}>
            {feedback}
          </Text>
        )}
      </BloomScreen>
    </KeyboardAvoidingView>
  );
}

function PasswordField({ label, value, visible, error, onChangeText, onToggle }: {
  label: string;
  value: string;
  visible: boolean;
  error?: string;
  onChangeText: (value: string) => void;
  onToggle: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.passwordRow}>
        <TextInput
          mode="outlined"
          accessibilityLabel={`${label}, required`}
          autoCapitalize="none"
          autoComplete="password"
          secureTextEntry={!visible}
          value={value}
          onChangeText={onChangeText}
          error={Boolean(error)}
          outlineStyle={styles.outline}
          style={[styles.input, styles.passwordInput]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          onPress={onToggle}
          style={styles.visibility}
        >
          <MaterialCommunityIcons name={visible ? 'eye-off-outline' : 'eye-outline'} size={23} color={colors.leafGreen} aria-hidden />
        </Pressable>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  form: { gap: Spacing.three, marginTop: Spacing.four },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  field: { gap: Spacing.two },
  label: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  outline: { borderRadius: Radii[16] },
  input: { minHeight: ControlSize.minimumTouch, backgroundColor: colors.white },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  passwordInput: { flex: 1, minWidth: 0 },
  visibility: {
    width: ControlSize.minimumTouch, minHeight: ControlSize.minimumTouch, borderRadius: Radii[24],
    backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21 },
  forgotPassword: { alignSelf: 'flex-start', minHeight: ControlSize.minimumTouch, justifyContent: 'center' },
  forgotPasswordLabel: { color: colors.purple, fontFamily: 'NotoSans_700Bold', fontSize: 15, lineHeight: 21 },
  feedback: { color: colors.leafGreen, fontSize: 14, lineHeight: 22, marginTop: Spacing.three },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  cardHeading: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 18, lineHeight: 24 },
  userCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.two,
  },
});

import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';
import { BloomScreen } from '../components/BloomScreen';
import { useAuth } from '../auth/AuthProvider';
import { colors } from '../theme/colors';

type AccountMode = 'Sign in' | 'Create account';

export default function AccountScreen() {
  const { status, user, sessionError, signIn, signUp, signOut, resendVerification } = useAuth();
  const [mode, setMode] = useState<AccountMode>('Sign in');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'Sign in') {
        await signIn(email.trim(), password);
        setNotice('You are signed in.');
      } else {
        await signUp(email.trim(), password, displayName.trim());
        setNotice('Account created. Check your email to verify your address.');
      }
      setPassword('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to complete the request.');
    } finally {
      setBusy(false);
    }
  };

  const resendEmail = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await resendVerification(user?.email ?? email.trim()));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to resend the verification email.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signOut();
      setNotice('You are signed out.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Signed out locally, but the server could not revoke the session.');
    } finally {
      setBusy(false);
    }
  };

  const canResendAfterLoginError = Boolean(email.trim()) && /verify/i.test(error ?? '');

  return (
    <BloomScreen
      title={status === 'authenticated' ? 'Your account' : 'Welcome to Bloom'}
      eyebrow="YOUR GARDEN COMMUNITY"
      subtitle={status === 'authenticated'
        ? 'Manage your Bloom account and email verification.'
        : 'Sign in or create an account to see notifications linked to you.'}
    >
      {status === 'loading' ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.purple} />
          <Text style={styles.body}>Restoring your secure session…</Text>
        </View>
      ) : status === 'authenticated' && user ? (
        <>
          <View style={styles.hero}>
            <Text style={styles.flower}>✿</Text>
            <View style={styles.accountDetails}>
              <Text style={styles.heroText}>{user.display_name || user.email}</Text>
              <Text style={styles.body}>{user.email}</Text>
              <Text style={styles.body}>
                {user.is_email_verified ? 'Email verified' : 'Email verification required'}
              </Text>
            </View>
          </View>
          {sessionError ? <Text style={styles.error}>{sessionError}</Text> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {!user.is_email_verified && (
            <Button mode="outlined" disabled={busy} loading={busy} onPress={resendEmail}>
              Resend verification email
            </Button>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button mode="contained" disabled={busy} loading={busy} onPress={logout} style={styles.button}>
            Sign out
          </Button>
        </>
      ) : (
        <>
          <View style={styles.tabs}>
            {(['Sign in', 'Create account'] as const).map((value) => (
              <Chip
                key={value}
                style={styles.tab}
                textStyle={styles.tabText}
                selected={mode === value}
                onPress={() => {
                  setMode(value);
                  setError(null);
                  setNotice(null);
                }}
              >
                {value}
              </Chip>
            ))}
          </View>
          {mode === 'Create account' ? (
            <>
              <Text style={styles.label}>Display name (optional)</Text>
              <TextInput
                mode="outlined"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="How should we address you?"
                accessibilityLabel="Display name"
                maxLength={50}
                style={styles.input}
              />
            </>
          ) : null}
          <Text style={styles.label}>Email address</Text>
          <TextInput
            mode="outlined"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            accessibilityLabel="Email address"
            style={styles.input}
          />
          <Text style={styles.label}>Password</Text>
          <TextInput
            mode="outlined"
            secureTextEntry
            autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            accessibilityLabel="Password"
            style={styles.input}
          />
          <Text style={styles.helper}>
            {mode === 'Create account'
              ? 'Use at least 8 characters. Bloom will send an email verification link.'
              : 'Your session tokens are protected using device secure storage.'}
          </Text>
          {sessionError ? <Text style={styles.error}>{sessionError}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {canResendAfterLoginError ? (
            <Button mode="outlined" disabled={busy} loading={busy} onPress={resendEmail}>
              Resend verification email
            </Button>
          ) : null}
          <Button
            mode="contained"
            contentStyle={{ minHeight: 54 }}
            style={styles.button}
            disabled={busy || !email.trim() || !password}
            loading={busy}
            onPress={submit}
          >
            {mode}
          </Button>
        </>
      )}
      <Text style={styles.footer}>Public plant and map browsing remains available without signing in.</Text>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  hero: { backgroundColor: colors.paleGreen, borderRadius: 23, padding: 20, flexDirection: 'row', gap: 13, alignItems: 'center' },
  flower: { fontSize: 55, color: colors.purple },
  accountDetails: { flex: 1, minWidth: 0 },
  heroText: { fontSize: 20, lineHeight: 30, color: colors.leafGreen, fontFamily: 'NotoSans_700Bold' },
  tabs: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  tab: { backgroundColor: colors.white, minHeight: 48, justifyContent: 'center' },
  tabText: { color: colors.deepPlum, fontSize: 16 },
  label: { fontSize: 16, color: colors.deepPlum, fontFamily: 'NotoSans_700Bold' },
  input: { backgroundColor: colors.white, marginTop: -8 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 25, marginTop: 5 },
  helper: { fontSize: 14, color: colors.leafGreen, lineHeight: 22 },
  error: { color: colors.purple, fontSize: 15, lineHeight: 23 },
  notice: { color: colors.leafGreen, fontSize: 15, lineHeight: 23 },
  button: { borderRadius: 18 },
  footer: { color: colors.deepPlum, fontSize: 16, lineHeight: 25 },
});

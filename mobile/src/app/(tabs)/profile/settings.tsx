import { useState } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { requestPasswordReset, updatePersonalDetails, type User } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { BloomSettingsRow } from '@/components/BloomSettingsRow';
import { useAuth } from '@/context/AuthContext';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

type BusyAction = 'personalDetails' | 'password' | null;
type Feedback = { tone: 'success' | 'error'; message: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfileSettingsScreen() {
  const { status, user } = useAuth();

  if (status !== 'authenticated' || !user) {
    return (
      <BloomScreen
        botanical
        insetTop={false}
        insetHorizontal
        contentContainerStyle={styles.content}
        header={
          <View style={styles.header}>
            <BloomLogo />
            <Text accessibilityRole="header" style={displayTypography.screenHeading}>Settings</Text>
            <Text style={styles.headerBody}>Manage how you appear and how you sign in.</Text>
          </View>
        }
      >
        <View style={styles.card}>
          <Text style={styles.body}>
            {status === 'loading'
              ? 'Loading your account.'
              : 'Sign in to manage your profile picture, display name, email and password.'}
          </Text>
          {status !== 'loading' && (
            <BloomButton
              label="Sign in or create account"
              width="100%"
              onPress={() => router.push('/profile/account')}
            />
          )}
        </View>
      </BloomScreen>
    );
  }

  return <AuthenticatedSettings user={user} />;
}

function AuthenticatedSettings({ user }: { user: User }) {
  const { refresh } = useAuth();
  const [displayName, setDisplayName] = useState(user.display_name);
  const [email, setEmail] = useState(user.email);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [resetConfirmationVisible, setResetConfirmationVisible] = useState(false);
  const nextDisplayName = displayName.trim();
  const nextEmail = email.trim();
  const displayNameChanged = nextDisplayName !== user.display_name;
  const emailChanged = nextEmail !== user.email;
  const personalDetailsChanged = displayNameChanged || emailChanged;

  const pickProfilePicture = async () => {
    if (picking) return;
    setPicking(true);
    setFeedback(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setAvatarUri(result.assets[0].uri);
        setFeedback({
          tone: 'success',
          message: 'Profile picture selected for this screen. Account photo upload is not available yet.',
        });
      }
    } catch {
      setFeedback({
        tone: 'error',
        message: 'Could not open the photo library. Check photo access and try again.',
      });
    } finally {
      setPicking(false);
    }
  };

  const removeProfilePicture = () => {
    setAvatarUri(null);
    setFeedback({ tone: 'success', message: 'Profile picture removed from this screen.' });
  };

  const confirmPersonalDetails = () => {
    Keyboard.dismiss();
    if (displayNameChanged && !nextDisplayName) {
      setFeedback({ tone: 'error', message: 'Enter a display name.' });
      return;
    }
    if (displayNameChanged && nextDisplayName.length > 50) {
      setFeedback({ tone: 'error', message: 'Display name must be 50 characters or fewer.' });
      return;
    }
    if (emailChanged && !emailPattern.test(nextEmail)) {
      setFeedback({ tone: 'error', message: 'Enter an email address in the form name@example.com.' });
      return;
    }
    setFeedback(null);
    setConfirmationVisible(true);
  };

  const savePersonalDetails = async () => {
    if (!personalDetailsChanged || busy) return;
    setConfirmationVisible(false);
    setBusy('personalDetails');
    setFeedback(null);
    try {
      const updated = await updatePersonalDetails({
        ...(displayNameChanged ? { display_name: nextDisplayName } : {}),
        ...(emailChanged ? { email: nextEmail } : {}),
      });
      setDisplayName(updated.display_name);
      setEmail(updated.email);
      await refresh();
      setFeedback({
        tone: 'success',
        message: emailChanged
          ? 'Personal details updated. Check your inbox if email verification is required.'
          : 'Display name updated.',
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Could not update personal details.',
      });
    } finally {
      setBusy(null);
    }
  };

  const sendPasswordReset = async () => {
    if (busy) return;
    setResetConfirmationVisible(false);
    Keyboard.dismiss();
    setBusy('password');
    setFeedback(null);
    try {
      const result = await requestPasswordReset(user.email);
      setFeedback({
        tone: 'success',
        message: result.message || `Password reset email sent to ${user.email}.`,
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Could not send the password reset email.',
      });
    } finally {
      setBusy(null);
    }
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
            <Text accessibilityRole="header" style={displayTypography.screenHeading}>Settings</Text>
            <Text style={styles.headerBody}>Manage how you appear and how you sign in.</Text>
          </View>
        }
      >
        <View style={styles.sections}>
          {feedback && (
            <View style={feedback.tone === 'error' ? styles.errorNotice : styles.successNotice}>
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={feedback.tone === 'error' ? styles.errorText : styles.successText}
              >
                {feedback.message}
              </Text>
            </View>
          )}

          <View style={styles.section}>
            <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Profile picture</Text>
            <View style={styles.card}>
              <View style={styles.avatarRow}>
                <View style={styles.avatar}>
                  {avatarUri ? (
                    <Image
                      source={{ uri: avatarUri }}
                      style={styles.avatarImage}
                      accessibilityLabel="Selected profile picture"
                    />
                  ) : (
                    <MaterialCommunityIcons name="account" size={36} color={colors.leafGreen} aria-hidden />
                  )}
                </View>
                <View style={styles.avatarCopy}>
                  <Text style={styles.cardHeading}>Your photo</Text>
                  <Text style={styles.helper}>
                    {avatarUri ? 'Selected on this device.' : 'Choose a square photo from your library.'}
                  </Text>
                </View>
              </View>
              <BloomButton
                variant="secondary"
                label={avatarUri ? 'Choose a different photo' : 'Choose profile picture'}
                width="100%"
                disabled={picking}
                onPress={() => void pickProfilePicture()}
              />
              {avatarUri && (
                <BloomButton
                  variant="secondary"
                  label="Remove photo"
                  width="100%"
                  disabled={picking}
                  onPress={removeProfilePicture}
                />
              )}
              <Text style={styles.helper}>
                Profile photo upload is not available in the account API yet, so this preview is not saved to your account.
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Personal details</Text>
            <View style={styles.card}>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Display name</Text>
                <TextInput
                  mode="outlined"
                  value={displayName}
                  onChangeText={(value) => { setDisplayName(value); setFeedback(null); }}
                  maxLength={50}
                  accessibilityLabel="Display name"
                  outlineStyle={styles.outline}
                  style={styles.input}
                />
                <Text style={styles.helper}>Shown with your sightings and reviews.</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Email address</Text>
                <TextInput
                  mode="outlined"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={(value) => { setEmail(value); setFeedback(null); }}
                  accessibilityLabel="Email address"
                  placeholder="name@example.com"
                  outlineStyle={styles.outline}
                  style={styles.input}
                />
                <Text style={styles.helper}>Used to sign in and receive account email.</Text>
              </View>
              <BloomButton
                label="Save personal details"
                width="100%"
                disabled={busy !== null || !personalDetailsChanged}
                onPress={confirmPersonalDetails}
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Password</Text>
            <View style={styles.settingsCard}>
              <BloomSettingsRow
                icon="lock-reset"
                label="Send password reset email"
                description={`Send a reset link to ${user.email}.`}
                accessibilityLabel="Send password reset email"
                onPress={() => {
                  if (!busy) setResetConfirmationVisible(true);
                }}
              />
            </View>
            <Text style={styles.helper}>Password changes are completed from the link sent to your email.</Text>
          </View>
        </View>
      </BloomScreen>
      <Portal>
        <Dialog
          visible={confirmationVisible}
          onDismiss={() => setConfirmationVisible(false)}
        >
          <Dialog.Title>Save personal details?</Dialog.Title>
          <Dialog.Content>
            <Text>
              Save your {[
                displayNameChanged ? 'display name' : null,
                emailChanged ? 'email address' : null,
              ].filter(Boolean).join(' and ')}?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmationVisible(false)}>Cancel</Button>
            <Button
              mode="contained"
              disabled={busy !== null}
              onPress={() => void savePersonalDetails()}
            >
              Save
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog
          visible={resetConfirmationVisible}
          onDismiss={() => setResetConfirmationVisible(false)}
        >
          <Dialog.Title>Send password reset email?</Dialog.Title>
          <Dialog.Content>
            <Text>A password reset link will be sent to {user.email}.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setResetConfirmationVisible(false)}>Cancel</Button>
            <Button
              mode="contained"
              disabled={busy !== null}
              onPress={() => void sendPasswordReset()}
            >
              Send email
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  headerBody: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  sections: { gap: Spacing.four, marginTop: Spacing.four },
  section: { gap: Spacing.twelve },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },
  settingsCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    overflow: 'hidden',
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve },
  avatar: {
    width: 72,
    height: 72,
    flexShrink: 0,
    borderRadius: 36,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarCopy: { flex: 1, minWidth: 0, gap: Spacing.one },
  cardHeading: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24 },
  field: { gap: Spacing.two },
  fieldLabel: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  outline: { borderRadius: Radii[16] },
  input: { minHeight: ControlSize.minimumTouch, backgroundColor: colors.white },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: Spacing.one },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  successNotice: { backgroundColor: colors.paleGreen, borderRadius: Radii[20], padding: Spacing.three },
  errorNotice: { backgroundColor: colors.pollenBackground, borderRadius: Radii[20], padding: Spacing.three },
  successText: { color: colors.deepPlum, fontSize: 15, lineHeight: 23 },
  errorText: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 15, lineHeight: 23 },
});

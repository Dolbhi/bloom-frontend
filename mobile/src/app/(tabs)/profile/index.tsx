import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { BloomSettingsRow } from '@/components/BloomSettingsRow';
import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import { useAuth } from '@/context/AuthContext';
import { openCreditLink } from '@/components/PhotoCredit';
import { ReviewerEligibility } from '@/components/ReviewerEligibility';

export default function ProfileScreen() {
  const { status, user, signOut } = useAuth();
  const guest = status !== 'authenticated';

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <View style={styles.identity}>
            <View style={styles.avatar} aria-hidden>
              <MaterialCommunityIcons
                name={guest ? 'account-outline' : 'account'}
                size={32}
                color={colors.leafGreen}
              />
            </View>
            <View style={styles.identityCopy}>
              <Text accessibilityRole="header" style={displayTypography.screenHeading}>Your profile</Text>
              <Text style={styles.guest}>
                {status === 'loading' ? 'Loading' : guest ? 'Guest' : user?.display_name || user?.email}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>
            {guest
              ? 'Sign in or create an account to submit and manage your sightings.'
              : `Reputation ${user?.reputation ?? 0} · ${user?.role ?? 'user'}`}
          </Text>
        </View>
      }
    >
      <View style={styles.sections}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardHeading}>Account</Text>
          <Text style={styles.body}>
            {guest
              ? 'Sign in or create a verified Bloom account.'
              : user?.is_email_verified
                ? 'Your account is signed in and email verified.'
                : 'Your account is signed in, but email verification is required before verified write actions.'}
          </Text>
          {guest ? (
            <BloomButton label="Sign in or create account" width="100%" onPress={() => router.push('/profile/account')} />
          ) : (
            <BloomButton variant="secondary" label="Sign out" width="100%" onPress={() => void signOut()} />
          )}
        </View>

        {!guest && (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Settings</Text>
            <View style={styles.settingsCard}>
              <BloomSettingsRow
                icon="cog-outline"
                label="Account settings"
                description="Change your profile picture, display name, email or password"
                onPress={() => router.push('/profile/settings')}
              />
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Your sightings</Text>
          <View style={styles.card}>
            <Text style={styles.cardHeading}>
              {guest ? 'No saved sightings' : 'Your submission history'}
            </Text>
            <Text style={styles.body}>
              {guest
                ? 'Sign in to submit a sighting and view your own submissions.'
                : 'View your own submissions, publication status and reviewer comments.'}
            </Text>
            {!guest && user && <BloomButton variant="secondary" label="My sightings" width="100%" onPress={() => router.push('/profile/sightings')} />}
            {!guest && user?.id && <BloomButton variant="secondary" label="View public profile" width="100%"
              onPress={() => router.push({ pathname: '/contributors/[id]', params: { id: user.id } })} />}
            <BloomButton variant="secondary" label="Submit a sighting" width="100%" onPress={() => router.navigate('/submit')} />
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Community</Text>
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Review contributions</Text>
            {!guest && user ? <ReviewerEligibility user={user} /> : <Text style={styles.body}>Sign in to view your community reviewer eligibility.</Text>}
            <BloomButton
              variant="secondary"
              label="Open moderation queue"
              width="100%"
              disabled={!user?.can_moderate}
              onPress={() => router.push('/profile/review')}
            />
          </View>
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>About / Credits</Text>
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Botanical data sources</Text>
            <Text style={styles.body}>iNaturalist provides imported plant observations and photographs. Individual photograph credits and licences are shown in plant details.</Text>
            <BloomButton variant="secondary" label="Visit iNaturalist" width="100%" onPress={() => void openCreditLink('https://www.inaturalist.org/')} />
            <Text style={styles.body}>AusTraits 8.0.0 (CC-BY 4.0). Falster, Gallagher et al. (2021) AusTraits, a curated plant trait database for the Australian flora. Scientific Data 8: 254.</Text>
            <BloomButton variant="secondary" label="AusTraits dataset" width="100%" onPress={() => void openCreditLink('https://doi.org/10.5281/zenodo.24543275')} />
            <BloomButton variant="secondary" label="AusTraits licence" width="100%" onPress={() => void openCreditLink('https://creativecommons.org/licenses/by/4.0/')} />
            <Text style={styles.body}>Thank you to Bloom community contributors and the original observers and photographers.</Text>
          </View>
        </View>
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve, marginTop: Spacing.two },
  avatar: {
    width: 64,
    height: 64,
    flexShrink: 0,
    borderRadius: 32,
    backgroundColor: colors.paleGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  identityCopy: { flex: 1, minWidth: 0, gap: Spacing.one },
  guest: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 20 },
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
  cardHeading: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
});

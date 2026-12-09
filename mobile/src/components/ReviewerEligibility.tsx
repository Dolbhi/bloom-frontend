import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { User } from '@/api/authApi';
import { colors } from '@/theme/colors';

const reasons: Record<string, string> = {
  eligible: 'You meet the community reviewer requirements.',
  role: 'Your assigned moderator or administrator role grants review access.',
  superuser: 'Your administrator privileges grant review access.',
  inactive: 'This account is inactive.',
  disabled: 'Reviewer access has been disabled by a moderator.',
  reputation_gate_disabled: 'Reputation-based reviewer access is currently disabled.',
  reputation_too_low: 'You need more community reputation to qualify.',
  not_enough_submissions: 'You need more completed submissions to qualify.',
  too_many_declined_submissions: 'Your declined submission percentage is too high.',
};
export function ReviewerEligibility({ user }: { user: User }) {
  const metrics = user.reviewer_eligibility;
  return <View style={styles.container}>
    <Text style={[styles.heading, { color: user.can_moderate ? colors.leafGreen : colors.deepPlum }]}>{user.can_moderate ? 'Eligible to review' : 'Not currently eligible to review'}</Text>
    {metrics ? <>
      <Text style={styles.body}>{reasons[metrics.reason] ?? 'Review access is determined by the server.'}</Text>
      <Text style={styles.heading}>Community reviewer requirements</Text>
      <Text style={styles.body}>Reputation: {metrics.reputation} / {metrics.reputation_required > 0 ? metrics.reputation_required : 'Disabled'}</Text>
      <Text style={styles.body}>Completed submissions: {metrics.submissions} / {metrics.submissions_required}</Text>
      <Text style={styles.body}>Declined submissions: {metrics.declined_submissions} ({metrics.declined_percent}%)</Text>
      <Text style={styles.body}>{metrics.max_declined_percent > 0 ? `Required decline rate: below ${metrics.max_declined_percent}%` : 'No decline-rate threshold configured.'}</Text>
      <Text style={styles.body}>Completed submissions include approved, rejected and removed sightings. Assigned roles may qualify independently of these metrics.</Text>
    </> : <Text style={styles.body}>Eligibility details are not available. Access is determined by the server.</Text>}
  </View>;
}
const styles = StyleSheet.create({
  container:{ gap:8 },
  heading:{ fontFamily:'NotoSans_700Bold', fontSize:17, lineHeight:24, color:colors.deepPlum },
  body:{ fontSize:16, lineHeight:24, color:colors.deepPlum },
});

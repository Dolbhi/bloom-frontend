import { useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Button, RadioButton, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { reportSubmission } from '../api/reportApi';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

const reasons = [
  'Incorrect plant identification', 'Incorrect location', 'Incorrect flowering information',
  'Inappropriate photograph', 'Spam or misleading content', 'Other',
];

export function ReportSubmissionDialog({ submissionId }: { submissionId: string }) {
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reportedBy, setReportedBy] = useState<string | null>(null);
  const locked = useRef(false);
  const verified = status === 'authenticated' && user?.is_email_verified === true;
  const reported = Boolean(user && reportedBy === user.id);
  const payload = [reason, details.trim()].filter(Boolean).join(': ');
  const length = [...payload].length;
  const valid = Boolean(reason && (reason !== 'Other' || details.trim()) && length <= 1000);

  function close() {
    if (!locked.current) setOpen(false);
  }

  async function submit() {
    if (locked.current || !verified || !valid || !user) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await reportSubmission(submissionId, payload, user.id);
      setReportedBy(user.id);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not confirm report. Check your connection before retrying.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <View>
      {reported ? <Text accessibilityLiveRegion="polite" style={styles.body}>Report received. Thank you for helping Bloom.</Text> : (
        <Button mode="outlined" icon="flag-outline" textColor={colors.purple}
          accessibilityLabel="Report this sighting" onPress={() => {
            setError(''); setOpen(true);
          }}>Report sighting</Button>
      )}
      {open && <Modal visible animationType="slide" onRequestClose={close}>
        <SafeAreaView style={styles.screen}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>Report this sighting</Text>
            <Text style={styles.body}>Help keep Bloom’s community information accurate and respectful.</Text>
            {!verified ? <Text style={styles.body}>{status === 'loading' ? 'Checking your account…' : 'Sign in with a verified email account through Profile to submit a report.'}</Text> : <>
              <Text style={styles.body}>Choose a reason.</Text>
              <RadioButton.Group value={reason} onValueChange={setReason}>
                {reasons.map(item => <RadioButton.Item key={item} label={item} value={item} disabled={busy} color={colors.purple} />)}
              </RadioButton.Group>
              <TextInput mode="outlined" label={reason === 'Other' ? 'Additional information (required)' : 'Additional information (optional)'}
                value={details} onChangeText={setDetails} multiline maxLength={1000} editable={!busy} />
              <Text style={styles.body}>{length}/1000 characters including reason</Text>
              <Text style={styles.body}>Your report will be submitted for moderation.</Text>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <Button mode="contained" buttonColor={colors.purple} textColor={colors.white} loading={busy}
                disabled={!valid || busy} onPress={() => void submit()}>Submit report</Button>
            </>}
            <Button mode="outlined" textColor={colors.purple} disabled={busy} onPress={close}>Cancel</Button>
          </ScrollView>
        </SafeAreaView>
      </Modal>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { padding: 20, gap: 16 },
  title: { fontSize: 24, fontFamily: 'NotoSans_700Bold', color: colors.deepPlum },
  body: { fontSize: 16, lineHeight: 24, color: colors.deepPlum },
  error: { fontSize: 16, color: colors.deepPlum, fontFamily: 'NotoSans_700Bold' },
});

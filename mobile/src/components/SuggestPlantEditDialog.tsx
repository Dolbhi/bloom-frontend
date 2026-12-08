import { useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Button, RadioButton, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { editLimits, suggestPlantEdit, type EditablePlantField } from '../api/plantEditApi';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import type { Plant } from '../types/plant';

const fields: { key: EditablePlantField; label: string }[] = [
  { key: 'common_name', label: 'Common name' },
  { key: 'scientific_name', label: 'Scientific name' },
  { key: 'description', label: 'Description' },
];

export function SuggestPlantEditDialog({ plant }: { plant: Plant }) {
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<EditablePlantField>('common_name');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const locked = useRef(false);
  const verified = status === 'authenticated' && user?.is_email_verified === true;
  const current = field === 'common_name' ? plant.name : field === 'scientific_name' ? plant.scientificName : plant.description;
  const clean = value.trim();
  const length = [...value].length;
  const validationMessage = !clean
    ? 'Enter a proposed correction.'
    : clean === current.trim()
      ? 'The proposed correction must differ from the current information.'
      : [...clean].length < (field === 'common_name' ? 2 : 1)
        ? 'The proposed correction is too short.'
        : length > editLimits[field]
          ? 'The proposed correction exceeds the character limit.'
          : '';

  const valid = validationMessage === '';
  function close() { if (!locked.current) setOpen(false); }
  async function submit() {
    if (locked.current || !verified || !valid || !user) return;
    locked.current = true; setBusy(true); setError('');
    try {
      await suggestPlantEdit(plant.id, field, value, reason, user.id);
      setSuccess('Suggestion received. Awaiting moderator review.');
      setValue(''); setReason(''); setOpen(false);
    } catch (e) {
      setError((e instanceof Error ? e.message : 'Could not confirm suggestion.') + ' If the outcome is uncertain, check with a moderator before retrying.');
    } finally { locked.current = false; setBusy(false); }
  }
  return (
    <View>
      {!!success && <Text accessibilityLiveRegion="polite" style={styles.body}>{success}</Text>}
      <Button mode="outlined" icon="pencil-outline" textColor={colors.purple} onPress={() => { setError(''); setSuccess(''); setOpen(true); }}>Suggest an edit</Button>
      {open && <Modal visible animationType="slide" onRequestClose={close}>
        <SafeAreaView style={styles.screen}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>Suggest a plant edit</Text>
            <Text style={styles.body}>Help improve botanical information for {plant.name}.</Text>
            {!verified ? <Text style={styles.body}>{status === 'loading' ? 'Checking your account…' : 'Sign in with a verified email account through Profile to suggest an edit.'}</Text> : <>
              <RadioButton.Group value={field} onValueChange={next => { const selected = fields.find(item => item.key === next); if (selected && !locked.current) { setField(selected.key); setValue(''); setError(''); } }}>
                {fields.map(item => <RadioButton.Item key={item.key} label={item.label} value={item.key} disabled={busy} color={colors.purple} />)}
              </RadioButton.Group>
              <View style={styles.current}><Text style={styles.body}>Current information</Text><Text style={styles.body}>{current}</Text></View>
              <TextInput mode="outlined" label="Proposed correction" value={value} onChangeText={setValue} multiline={field === 'description'} maxLength={editLimits[field]} editable={!busy} />
              <Text style={styles.body}>{length}/{editLimits[field]} characters</Text>
              {!!validationMessage && <Text accessibilityLiveRegion="polite" style={styles.error}>{validationMessage}</Text>}
              <TextInput mode="outlined" label="Reason and source (optional)" value={reason} onChangeText={setReason} multiline maxLength={1000} editable={!busy} />
              <Text style={styles.body}>Your suggestion will be reviewed before approved plant information is changed.</Text>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <Button mode="contained" buttonColor={colors.purple} textColor={colors.white} loading={busy} disabled={!valid || busy} onPress={() => void submit()}>Submit suggestion</Button>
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
  current: { backgroundColor: colors.paleGreen, padding: 12, borderRadius: 12, gap: 4 },
  error: { fontSize: 16, color: colors.deepPlum, fontFamily: 'NotoSans_700Bold' },
});

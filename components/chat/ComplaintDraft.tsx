import React, { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import * as Clipboard from 'expo-clipboard';
import { COLORS, GRADIENTS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

import { Complaint, saveComplaint } from '../../utils/complaints';

type Props = {
  userId?: string;
  initialText: string;
  original?: Complaint;
  onClose: () => void;
  onSaved?: () => void;
};

export default function ComplaintDraft({ userId, initialText, original, onClose, onSaved }: Props) {
  const { colors } = useTheme();
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [ujuriName,        setUjuriName]        = useState(original?.name ?? '');
  const [ujuriPhone,       setUjuriPhone]       = useState(original?.phone ?? '');
  const [ujuriAddress,     setUjuriAddress]     = useState(original?.address ?? '');
  const [ujuriAgainst,     setUjuriAgainst]     = useState(original?.against ?? '');
  const [ujuriIncident,    setUjuriIncident]    = useState(original?.incident ?? initialText);
  const [ujuriDate,        setUjuriDate]        = useState(original?.date ?? '');
  const [ujuriPlace,       setUjuriPlace]       = useState(original?.place ?? '');

  const [saving, setSaving] = useState(false);
  const [createdAt] = useState(() => original?.createdAt ?? Date.now());
  const save = async () => {
    if (saving) return;
    if (!userId) return setError('Sign in to save a draft.');
    const values = {
      name: ujuriName, phone: ujuriPhone, address: ujuriAddress, against: ujuriAgainst,
      incident: ujuriIncident, date: ujuriDate, place: ujuriPlace,
    };
    if (!Object.values(values).some(value => value.trim())) {
      return setError('Add at least one detail before saving.');
    }
    setSaving(true);
    try {
      await saveComplaint(userId, values, createdAt, original);
    } catch {
      setSaving(false);
      setError('Could not save. Check device storage or copy your details before closing.');
      return;
    }
    (onSaved ?? onClose)();
  };

  const buildUjuriText = (): string => {
    const draftDate = new Date(createdAt).toLocaleDateString('en-NP', { year: 'numeric', month: 'long', day: 'numeric' });
    return `उजुरी फाराम / COMPLAINT DRAFT
Nepal Police — Ujuri / Gunaso
===============================

मिति / Date         : ${draftDate}

उजुरीकर्ताको विवरण / COMPLAINANT DETAILS
------------------------------------------
नाम / Name          : ${ujuriName || '________________________'}
ठेगाना / Address    : ${ujuriAddress || '________________________'}
सम्पर्क / Phone     : ${ujuriPhone || '________________________'}

उजुरी विरुद्ध / COMPLAINT AGAINST
------------------------------------
व्यक्ति / Person    : ${ujuriAgainst || '________________________'}

घटनाको विवरण / INCIDENT DETAILS
----------------------------------
घटना मिति / Date    : ${ujuriDate || '________________________'}
घटनास्थल / Place   : ${ujuriPlace || '________________________'}

घटनाको विस्तृत विवरण / DESCRIPTION OF INCIDENT:
${ujuriIncident || '(Describe the incident in detail)'}

माग / RELIEF SOUGHT:
उपर्युक्त घटनाको सम्बन्धमा कानुनबमोजिम आवश्यक कारबाही गरिपाउँ भनी यो उजुरी दिएको छु।
(I hereby request appropriate legal action to be taken as per the law.)

घोषणा / DECLARATION:
माथि उल्लिखित सबै कुरा साँचो हो भनी म घोषणा गर्दछु।
(I declare that the above information is true and correct.)

दस्तखत / Signature : _______________________
नाम / Name          : ${ujuriName || '________________________'}
मिति / Date         : ${draftDate}

---
Draft only. Review all details before use. Nothing has been submitted.`;
  };

  const [downloading, setDownloading] = useState(false);
  const downloadComplaint = async () => {
    setDownloading(true);
    const ujuriText = buildUjuriText();
    setError('');
    const safeName = `Nepal_Ujuri_${Date.now()}`;
    try {
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([ujuriText], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeName}.txt`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      if (Platform.OS === 'android') {
        // ── Android: use Storage Access Framework — opens the system FOLDER
        //    PICKER (Downloads, Documents, SD card …) — NO share sheet at all ──
        const SAF = FileSystem.StorageAccessFramework;

        // Ask the user to pick a destination folder
        const dirResult = await SAF.requestDirectoryPermissionsAsync();
        if (!dirResult.granted) {
          // User pressed Back — silently abort
          setDownloading(false);
          return;
        }

        // Write as plain text (universally readable, no app compatibility issues)
        const fileUri = await SAF.createFileAsync(
          dirResult.directoryUri,
          `${safeName}.txt`,
          'text/plain',
        );
        await SAF.writeAsStringAsync(fileUri, ujuriText, {
          encoding: FileSystem.EncodingType.UTF8,
        });

        Alert.alert(
          '✅ Saved!',
          'Your complaint has been saved as a text file in the folder you selected.',
        );

      } else {
        // ── iOS: write to Documents then open the native "Save to Files" sheet ─
        const destUri = `${FileSystem.documentDirectory}${safeName}.txt`;
        await FileSystem.writeAsStringAsync(destUri, ujuriText, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(destUri, {
            mimeType:    'text/plain',
            dialogTitle: 'Save Complaint to Files',
            UTI:         'public.plain-text',
          });
        } else {
          Alert.alert('Saved', `File saved to:\n${destUri}`);
        }
      }
    } catch {
      setError('Could not save the draft. Try Copy Text.');
    } finally {
      setDownloading(false);
    }
  };

  // ── Copy ujuri text to clipboard ─────────────────────────────────────────
  const [copied, setCopied] = useState(false);
  const copyToClipboard = async () => {
    const text = buildUjuriText();
    setError('');
    try {
      await Clipboard.setStringAsync(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setError('Could not copy. Select the text above to copy it manually.');
    }
  };

  const feedback = error ? <Text accessibilityRole="alert" style={{ color: '#DC2626' }}>{error}</Text> : null;
  const saveButton = (
    <TouchableOpacity accessibilityRole="button" disabled={saving} onPress={save}
      style={[styles.complaintBtnPrimary, { flex: preview ? 2 : undefined, backgroundColor: '#047857' }]}>
      <Text style={styles.complaintBtnPrimaryText}>{saving ? 'Saving…' : 'Save & Close'}</Text>
    </TouchableOpacity>
  );
  const saveNotice = (
    <Text style={[styles.complaintNote, { color: colors.textSecond }]}>
      Find saved drafts under My Complaints on this device. Avoid saving sensitive details on a shared device.
    </Text>
  );
  return (
    <Modal transparent visible animationType="slide" onRequestClose={() => { if (!saving) onClose(); }}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!preview ? (
          <View key="form" style={[styles.complaintModal, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <LinearGradient colors={GRADIENTS.primary as any} style={styles.complaintHeader}>
              <MaterialCommunityIcons name="shield-account" size={32} color="#fff" />
              <Text style={styles.complaintHeaderTitle}>उजुरी / Complaint Form</Text>
              <Text style={styles.complaintHeaderSub}>Draft only. Nothing is sent to police.</Text>
            </LinearGradient>

            <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.complaintBody}>

                {/* Section: Complainant */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>उजुरीकर्ता / Complainant</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>नाम / Full Name *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriName} onChangeText={setUjuriName} placeholder="Your full name" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>ठेगाना / Address *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriAddress} onChangeText={setUjuriAddress} placeholder="District, Municipality, Ward No." placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>सम्पर्क नं / Phone *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriPhone} onChangeText={setUjuriPhone} placeholder="98XXXXXXXX" keyboardType="phone-pad" placeholderTextColor={colors.placeholder} />

                {/* Section: Against whom */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>उजुरी विरुद्ध / Complaint Against</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>व्यक्ति / Name of accused / party</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriAgainst} onChangeText={setUjuriAgainst} placeholder="Name of person / organisation" placeholderTextColor={colors.placeholder} />

                {/* Section: Incident */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>घटनाको विवरण / Incident Details</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटना मिति / Date of Incident</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriDate} onChangeText={setUjuriDate} placeholder="e.g. 2081-03-15" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटनास्थल / Place of Incident</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriPlace} onChangeText={setUjuriPlace} placeholder="Location where incident occurred" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटनाको विस्तृत विवरण / Description *</Text>
                <TextInput
                  style={[styles.ujuriInput, styles.ujuriTextArea, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriIncident} onChangeText={setUjuriIncident}
                  placeholder="Describe the incident in detail…"
                  placeholderTextColor={colors.placeholder}
                  multiline numberOfLines={5} textAlignVertical="top"
                />

                <Text style={[styles.complaintNote, { color: colors.textMuted }]}>
                  Fields marked * are required for preview. You can save an incomplete draft.
                  {initialText ? ' Review your chat messages and remove anything unrelated.' : ''}
                </Text>
                {saveNotice}
                {feedback}
                {saveButton}
                <View style={[styles.complaintActions, { marginTop: 10 }]}>
                  <TouchableOpacity style={[styles.complaintBtnSecondary, { borderColor: colors.border }]}
                    disabled={saving} onPress={onClose} activeOpacity={0.8}>
                    <Text style={[styles.complaintBtnSecondaryText, { color: colors.textSecond }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.complaintBtnPrimary}
                    onPress={() => {
                      if (!ujuriName.trim() || !ujuriAddress.trim() || !ujuriPhone.trim() || !ujuriIncident.trim()) {
                        setError('Please fill in Name, Address, Phone and Description.');
                        return;
                      }
                      setError('');
                      setPreview(true);
                    }}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="file-sign" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.complaintBtnPrimaryText}>Preview Complaint</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        ) : (
          <View key="preview" style={[styles.complaintModal, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <LinearGradient colors={['#1E3A8A', '#0F172A']} style={styles.complaintHeader}>
              <MaterialCommunityIcons name="file-sign" size={32} color="#fff" />
              <Text style={styles.complaintHeaderTitle}>उजुरी फाराम / Ujuri Form</Text>
              <Text style={styles.complaintHeaderSub}>Draft only. Nothing is sent to police.</Text>
            </LinearGradient>

            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
              <View style={styles.complaintBody}>

                {/* Document preview */}
                <View style={[styles.formalDocBox, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                  <Text selectable style={[styles.formalDocText, { color: colors.text }]}>
                    {buildUjuriText()}
                  </Text>
                </View>

                <View style={styles.downloadRow}>
                  <TouchableOpacity
                    style={[styles.downloadBtn, downloading && { opacity: 0.7 }]}
                    onPress={downloadComplaint}
                    disabled={downloading}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name={downloading ? 'loading' : 'folder-download'} size={18} color="#fff" />
                    <Text style={styles.downloadBtnText}>{downloading ? 'Saving…' : 'Save .txt'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.copyBtnSmall, copied && styles.copyBtnDone]}
                    onPress={copyToClipboard}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name={copied ? 'check' : 'content-copy'} size={18} color="#fff" />
                    <Text style={styles.downloadBtnText}>{copied ? 'Copied!' : 'Copy Text'}</Text>
                  </TouchableOpacity>
                </View>

                {/* Nepal Police online portal link */}
                <TouchableOpacity
                  style={styles.policePortalBtn}
                  onPress={() => Linking.openURL('https://www.nepalpolice.gov.np/ujuri-gunaso-form/').catch(() => setError('Could not open the portal.'))}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons name="shield-check" size={18} color="#fff" />
                  <Text style={styles.policePortalText}>Open Nepal Police Portal</Text>
                  <MaterialCommunityIcons name="open-in-new" size={15} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>

                {saveNotice}
                {feedback}
                <View style={[styles.complaintActions, { marginTop: 8 }]}>
                  <TouchableOpacity style={[styles.complaintBtnSecondary, { borderColor: colors.border }]}
                    disabled={saving} onPress={() => { setError(''); setPreview(false); }}
                    activeOpacity={0.8}>
                    <Text style={[styles.complaintBtnSecondaryText, { color: colors.textSecond }]}>← Edit</Text>
                  </TouchableOpacity>
                  {saveButton}
                </View>
              </View>
            </ScrollView>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  complaintModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  complaintHeader: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 24,
    gap: 6,
  },
  complaintHeaderTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 6,
  },
  complaintHeaderSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
  },
  complaintBody: {
    padding: 20,
  },
  complaintDesc: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 14,
  },
  complaintPreview: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  complaintPreviewText: {
    fontSize: 11,
    lineHeight: 17,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  complaintNote: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 20,
  },
  complaintActions: {
    flexDirection: 'row',
    gap: 10,
  },
  complaintBtnSecondary: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  complaintBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  complaintBtnPrimary: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  complaintBtnPrimaryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },

  // ── Formal Report ────────────────────────────────────────────────────────────
  formalDocBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  formalDocText: {
    fontSize: 11.5,
    lineHeight: 18,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },

  // ── Ujuri Form fields ────────────────────────────────────────────────────────
  ujuriSection: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ujuriLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  ujuriInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 10,
  },
  ujuriTextArea: {
    minHeight: 90,
    paddingTop: 10,
  },

  // ── Download + Copy row ──────────────────────────────────────────────────────
  downloadRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  downloadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 13,
  },
  copyBtnSmall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
  },
  copyBtnDone: {
    backgroundColor: '#059669',
  },
  downloadBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },

  // ── Nepal Police portal button ───────────────────────────────────────────────
  policePortalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  policePortalText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
});

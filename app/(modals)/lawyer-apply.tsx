import { localMode } from '../../utils/development';
/**
 * Lawyer Registration Form — Nepal Legal Adviser
 *
 * Flow:
 *  1. Lawyer fills in personal + professional details
 *  2. Uploads photo of each required document via camera/gallery
 *  3. On submit:
 *     a. Each document image is read via expo-file-system (base64) and
 *        uploaded to Supabase Storage bucket: "lawyer-documents"
 *     b. Application row is inserted into `lawyer_applications` table
 *     c. Admin sees the row in the Applications tab with document URLs
 *  4. Success screen shown (no ambiguity); errors shown with reason
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../../utils/supabase';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

// ── Constants ─────────────────────────────────────────────────────────────────

const REQUIRED_DOCS: { key: string; label: string; icon: string }[] = [
  { key: 'bar_certificate',  label: 'Bar Council Certificate',    icon: 'certificate' },
  { key: 'citizenship_id',   label: 'Citizenship ID / Passport',  icon: 'card-account-details' },
  { key: 'law_degree',       label: 'Law Degree Certificate',     icon: 'school' },
];

const SPECIALIZATIONS = [
  'Civil Law', 'Criminal Law', 'Family Law', 'Property & Land Law',
  'Employment Law', 'Business & Corporate Law', 'Cyber Law', 'Constitutional Law',
];

const COURTS = [
  'Supreme Court', 'High Court', 'District Court',
  'Labour Court', 'Administrative Court', 'Revenue Tribunal',
];

// ── Types ─────────────────────────────────────────────────────────────────────

type DocUris = Record<string, string>; // key → local file URI

type SubmitState = 'idle' | 'uploading' | 'inserting' | 'success' | 'error';

// ── Helpers ───────────────────────────────────────────────────────────────────

async function pickImage(): Promise<string | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Allow photo library access to attach a document.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.75,
  });
  if (result.canceled || !result.assets?.length) return null;
  return result.assets[0].uri;
}

async function uploadDoc(userId: string, key: string, localUri: string): Promise<string> {
  // Read the local file as base64 using expo-file-system (works reliably on all platforms)
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Decode base64 → Uint8Array
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const filePath = `${userId}/${key}_${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from('lawyer-documents')
    .upload(filePath, bytes, { contentType: 'image/jpeg', upsert: true });

  if (error) throw new Error(`Upload failed for ${key}: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('lawyer-documents')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

// ── Success Screen ────────────────────────────────────────────────────────────

function SuccessScreen({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[sStyles.container, { backgroundColor: colors.bg }]}>
      <View style={sStyles.body}>
        <LinearGradient colors={GRADIENTS.primary as any} style={sStyles.iconCircle}>
          <MaterialCommunityIcons name="check-circle" size={56} color="#fff" />
        </LinearGradient>
        <Text style={[sStyles.title, { color: colors.text }]}>Application Submitted!</Text>
        <Text style={[sStyles.sub, { color: colors.textSecond }]}>
          Your lawyer registration has been sent to the Admin for review.
        </Text>

        <View style={[sStyles.stepsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {[
            { icon: 'clock-check-outline', text: 'Your application is pending review' },
            { icon: 'file-document-check', text: 'Documents uploaded for review' },
            { icon: 'bell-ring-outline',   text: 'Check your profile for a status update' },
            { icon: 'view-dashboard',      text: 'Lawyer Dashboard activates after approval' },
          ].map((s, i) => (
            <View key={i} style={sStyles.stepRow}>
              <MaterialCommunityIcons name={s.icon as any} size={22} color={COLORS.primary} />
              <Text style={[sStyles.stepText, { color: colors.textSecond }]}>{s.text}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity style={sStyles.btn} onPress={onDone} activeOpacity={0.85}>
          <Text style={sStyles.btnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const sStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center' },
  body: { alignItems: 'center', padding: 28 },
  iconCircle: {
    width: 100, height: 100, borderRadius: 50,
    justifyContent: 'center', alignItems: 'center', marginBottom: 20,
  },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  sub: { fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 24 },
  stepsCard: {
    width: '100%', borderRadius: 16, borderWidth: 1, padding: 16, gap: 14, marginBottom: 28,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { flex: 1, fontSize: 13, lineHeight: 18 },
  btn: {
    backgroundColor: COLORS.primary, borderRadius: 14,
    width: '100%', height: 52, justifyContent: 'center', alignItems: 'center',
    ...SHADOWS.small,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function LawyerApplyScreen() {
  const router   = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();

  const submitting = React.useRef(false);
  // Form fields
  const [fullName,       setFullName]       = useState(user?.fullName ?? '');
  const [email,          setEmail]          = useState(user?.primaryEmailAddress?.emailAddress ?? '');
  const [phone,          setPhone]          = useState('');
  const [barId,          setBarId]          = useState('');
  const [experience,     setExperience]     = useState('');
  const [specialization, setSpecialization] = useState('');
  const [court,          setCourt]          = useState('');
  const [fee,            setFee]            = useState('');
  const [location,       setLocation]       = useState('');
  const [bio,            setBio]            = useState('');

  // Document images: key → local URI
  const [docUris, setDocUris] = useState<DocUris>({});

  // Submit state
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [checked, setChecked] = useState(false);
  const [pickerError, setPickerError] = useState('');
  const [errorMsg, setErrorMsg]       = useState('');
  const [uploadProgress, setUploadProgress] = useState('');

  const isLoading = submitState === 'uploading' || submitState === 'inserting';

  const allDocsAttached = REQUIRED_DOCS.every(d => !!docUris[d.key]);

  const handlePickDoc = async (key: string) => {
    setPickerError('');
    try {
      const uri = await pickImage();
      if (uri) setDocUris(prev => ({ ...prev, [key]: uri }));
    } catch (err) {
      setPickerError(err instanceof Error ? err.message : 'Could not open the photo library.');
    }
  };

  const validate = (): string | null => {
    if (!fullName.trim())       return 'Full name is required.';
    if (!email.trim())          return 'Email address is required.';
    if (!phone.trim())          return 'Phone number is required.';
    if (!location.trim())       return 'City / District is required.';
    if (!barId.trim())          return 'Bar Council Registration No. is required.';
    if (!experience.trim())     return 'Years of experience is required.';
    if (!fee.trim())            return 'Consultation fee is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
    if (!/^\+?\d{7,15}$/.test(phone.replace(/[\s()-]/g, ''))) return 'Enter a valid phone number.';
    if (!/^\d{1,2}$/.test(experience.trim())) return 'Experience must be whole years (0–99).';
    if (!/^\d+(\.\d{1,2})?$/.test(fee.trim())) return 'Enter a non-negative amount in rupees.';
    if (!specialization)        return 'Please select a specialization.';
    if (!allDocsAttached && !localMode) return 'Please attach all three required documents.';
    return null;
  };

  const validationError = !user?.id ? 'Please sign in to apply.' : validate();
  const issue = (checked && validationError) || (submitState === 'error' && errorMsg);

  const handleSubmit = async () => {
    if (submitting.current) return;
    setChecked(true);
    setErrorMsg('');
    setSubmitState('idle');
    if (validationError || !user?.id || localMode) return;

    submitting.current = true;
    setSubmitState('uploading');

    try {
      const userId = user.id;
      const { data, error } = await supabase.from('lawyer_applications')
        .select('status').eq('clerk_user_id', userId).in('status', ['pending', 'approved']).limit(1);
      if (error) throw new Error('Could not check application status. Please retry.');
      if (data?.length) throw new Error('Your application is already ' + data[0].status + '.');

      // 1. Upload each document to Supabase Storage
      const docUrls: Record<string, string> = {};
      for (const doc of REQUIRED_DOCS) {
        setUploadProgress(`Uploading ${doc.label}…`);
        docUrls[doc.key] = await uploadDoc(userId, doc.key, docUris[doc.key]);
      }

      // 2. Insert application row into lawyer_applications table
      setSubmitState('inserting');
      setUploadProgress('Saving application…');

      const { error: dbError } = await supabase
        .from('lawyer_applications')
        .insert({
          clerk_user_id:    userId,
          full_name:        fullName.trim(),
          email:            email.trim(),
          phone:            phone.trim(),
          location:         location.trim(),
          bar_council_id:   barId.trim(),
          experience_years: parseInt(experience.trim(), 10) || 0,
          consultation_fee: fee.trim(),
          specialization,
          court_of_practice: court || null,
          bio:              bio.trim() || null,
          doc_bar_cert_url:     docUrls['bar_certificate'],
          doc_citizenship_url:  docUrls['citizenship_id'],
          doc_degree_url:       docUrls['law_degree'],
          status:           'pending',
          applied_at:       new Date().toISOString(),
        });

      if (dbError) throw new Error(dbError.message);

      setSubmitState('success');
    } catch (err: any) {
      submitting.current = false;
      setSubmitState('error');
      setErrorMsg(err?.message ?? 'An unexpected error occurred. Please try again.');
    }
  };

  // ── Success screen
  if (submitState === 'success') {
    return <SuccessScreen onDone={() => router.replace('/(tabs)')} />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Header ── */}
          <LinearGradient colors={GRADIENTS.primary as any} style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.headerIcon}>
              <MaterialCommunityIcons name="account-tie" size={44} color={COLORS.white} />
            </View>
            <Text style={styles.headerTitle}>Lawyer Registration</Text>
            <Text style={styles.headerSub}>
              Join Nepal Legal Adviser as a verified legal professional
            </Text>
          </LinearGradient>

          {/* ── How it Works ── */}
          <View style={[styles.stepsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.stepsTitle, { color: colors.text }]}>How it works</Text>
            {[
              { n: '1', t: 'Fill in your details & attach document photos' },
              { n: '2', t: 'Admin reviews your application & documents' },
              { n: '3', t: 'Check verification status in your profile' },
              { n: '4', t: 'Your Lawyer Dashboard is activated' },
            ].map(step => (
              <View key={step.n} style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{step.n}</Text>
                </View>
                <Text style={[styles.stepText, { color: colors.textSecond }]}>{step.t}</Text>
              </View>
            ))}
          </View>

          <View style={styles.form}>

            {/* ── Personal Information ── */}
            <Text style={[styles.sectionLabel, { color: COLORS.primary }]}>PERSONAL INFORMATION</Text>

            <Field icon="account-outline" placeholder="Full name *" value={fullName} onChangeText={setFullName} autoCapitalize="words" colors={colors} />
            <Field icon="email-outline" placeholder="Email address *" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" colors={colors} />
            <Field icon="phone-outline" placeholder="Phone number *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" colors={colors} />
            <Field icon="map-marker-outline" placeholder="City / District *" value={location} onChangeText={setLocation} colors={colors} />

            {/* ── Professional Details ── */}
            <Text style={[styles.sectionLabel, { color: COLORS.primary, marginTop: 8 }]}>PROFESSIONAL DETAILS</Text>

            <Field icon="identifier" placeholder="Bar Council Registration No. *" value={barId} onChangeText={setBarId} autoCapitalize="characters" colors={colors} />
            <Field icon="briefcase-outline" placeholder="Years of experience *" value={experience} onChangeText={setExperience} keyboardType="numeric" colors={colors} />
            <Field icon="currency-inr" placeholder="Hourly fee in NPR (e.g. 2000) *" value={fee} onChangeText={setFee} colors={colors} />

            {/* Specialization */}
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Specialization *</Text>
            <View style={styles.chipGrid}>
              {SPECIALIZATIONS.map(s => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.chip,
                    { borderColor: specialization === s ? COLORS.primary : colors.border,
                      backgroundColor: specialization === s ? `${COLORS.primary}15` : colors.surface },
                  ]}
                  onPress={() => setSpecialization(s)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.chipText, { color: specialization === s ? COLORS.primary : colors.textSecond }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Court of Practice */}
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Court of Practice</Text>
            <View style={styles.chipGrid}>
              {COURTS.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.chip,
                    { borderColor: court === c ? COLORS.primary : colors.border,
                      backgroundColor: court === c ? `${COLORS.primary}15` : colors.surface },
                  ]}
                  onPress={() => setCourt(c)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.chipText, { color: court === c ? COLORS.primary : colors.textSecond }]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Bio */}
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Professional Bio</Text>
            <View style={[styles.inputWrap, styles.bioWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <TextInput
                style={[styles.input, styles.bioInput, { color: colors.text }]}
                placeholder="Briefly describe your legal expertise…"
                placeholderTextColor={colors.placeholder}
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
              />
            </View>

            {/* ── Document Uploads ── */}
            <Text style={[styles.sectionLabel, { color: COLORS.primary, marginTop: 8 }]}>DOCUMENT UPLOADS *</Text>
            <Text style={[styles.docNote, { color: colors.textSecond }]}>
              {localMode
                ? 'Demo mode · Documents are optional here. Use sample images only. Nothing will be uploaded or submitted.'
                : 'Attach a clear photo of each required document.'}
            </Text>

            {REQUIRED_DOCS.map(doc => {
              const uri = docUris[doc.key];
              const attached = !!uri;
              return (
                <View
                  key={doc.key}
                  style={[
                    styles.docCard,
                    { backgroundColor: colors.surface,
                      borderColor: attached ? '#10B981' : colors.border },
                  ]}
                >
                  {/* Left: icon + label */}
                  <View style={[styles.docIconWrap, { backgroundColor: `${COLORS.primary}15` }]}>
                    <MaterialCommunityIcons name={doc.icon as any} size={22} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.docLabel, { color: colors.text }]}>{doc.label}</Text>
                    {attached ? (
                      <Text style={styles.docAttached}>✓ Document attached</Text>
                    ) : (
                      <Text style={[styles.docRequired, { color: colors.textMuted }]}>{localMode ? 'Optional sample image' : 'Required — tap to attach'}</Text>
                    )}
                  </View>

                  {/* Thumbnail or attach button */}
                  {attached ? (
                    <TouchableOpacity onPress={() => handlePickDoc(doc.key)} activeOpacity={0.8}>
                      <Image source={{ uri }} style={styles.docThumb} />
                      <View style={styles.docThumbEdit}>
                        <MaterialCommunityIcons name="pencil" size={12} color="#fff" />
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.attachBtn, { borderColor: COLORS.primary }]}
                      onPress={() => handlePickDoc(doc.key)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="camera-plus" size={20} color={COLORS.primary} />
                      <Text style={[styles.attachBtnText, { color: COLORS.primary }]}>Attach</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}

            {!!pickerError && <Text accessibilityRole="alert" style={{ color: colors.text }}>{pickerError}</Text>}

            {/* ── Loading Progress ── */}
            {isLoading && (
              <View style={styles.progressBanner}>
                <ActivityIndicator color={COLORS.primary} size="small" />
                <Text style={[styles.progressText, { color: colors.text }]}>{uploadProgress}</Text>
              </View>
            )}

            {!!issue && (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons name="alert-circle" size={20} color="#fff" />
                <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorBannerText}>
                  {issue}
                </Text>
              </View>
            )}
            {checked && localMode && !issue && (
              <Text accessibilityLiveRegion="polite" style={{ color: colors.text, paddingVertical: 12 }}>
                Demo check passed. No application was submitted and no files were uploaded.
              </Text>
            )}

            {/* ── Submit Button ── */}
            <TouchableOpacity
              style={[
                styles.submitBtn,
                isLoading && { opacity: 0.7 },
              ]}
              onPress={handleSubmit}
              activeOpacity={0.85}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="send-check" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Submit Application</Text>
                </>
              )}
            </TouchableOpacity>

            {!localMode && !allDocsAttached && (
              <Text style={[styles.docWarning, { color: '#F59E0B' }]}>
                All three documents are required for submission.
              </Text>
            )}

            <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
              By submitting, you confirm that all information is accurate and consent to verification by Nepal Legal Adviser admins.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Reusable text field ───────────────────────────────────────────────────────

function Field({
  icon, placeholder, value, onChangeText, keyboardType, autoCapitalize, colors,
}: {
  icon: string; placeholder: string; value: string;
  onChangeText: (t: string) => void;
  keyboardType?: any; autoCapitalize?: any; colors: any;
}) {
  return (
    <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
      <MaterialCommunityIcons name={icon as any} size={20} color={colors.textMuted} style={styles.inputIcon} />
      <TextInput
        style={[styles.input, { color: colors.text }]}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 40 },

  header: {
    alignItems: 'center', paddingTop: 16, paddingBottom: 32,
    paddingHorizontal: 24, position: 'relative',
  },
  backBtn: {
    position: 'absolute', top: 16, left: 16,
    width: 40, height: 40, justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20,
  },
  headerIcon: {
    width: 86, height: 86, borderRadius: 43,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 12, marginTop: 8,
  },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  headerSub:   { color: 'rgba(255,255,255,0.82)', fontSize: 13, textAlign: 'center' },

  stepsCard: {
    marginHorizontal: 16, marginTop: -16, borderRadius: 14,
    borderWidth: 1, padding: 16, ...SHADOWS.small,
  },
  stepsTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  stepNum: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center', marginRight: 10,
  },
  stepNumText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  stepText: { flex: 1, fontSize: 13 },

  // Error banner
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginVertical: 12,
    backgroundColor: '#B91C1C', borderRadius: 12, padding: 14,
  },
  errorBannerText: { flex: 1, color: '#fff', fontSize: 13, lineHeight: 18 },

  form: { paddingHorizontal: 16, paddingTop: 20 },

  sectionLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    marginBottom: 12, textTransform: 'uppercase',
  },

  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1.5,
    paddingHorizontal: 14, marginBottom: 14, height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15 },

  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 10 },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { borderRadius: 20, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontSize: 13, fontWeight: '500' },

  bioWrap: { height: 110, alignItems: 'flex-start', paddingVertical: 12 },
  bioInput: { flex: 1, textAlignVertical: 'top', height: 90 },

  // Document upload cards
  docNote: { fontSize: 12, marginBottom: 12, lineHeight: 17 },
  docCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 14, borderWidth: 2,
    padding: 12, marginBottom: 12, gap: 12,
    ...SHADOWS.small,
  },
  docIconWrap: {
    width: 44, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  docLabel:    { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  docAttached: { fontSize: 12, color: '#10B981', fontWeight: '600' },
  docRequired: { fontSize: 11 },

  attachBtn: {
    borderWidth: 1.5, borderRadius: 10,
    paddingVertical: 8, paddingHorizontal: 12,
    alignItems: 'center', gap: 3,
  },
  attachBtnText: { fontSize: 11, fontWeight: '700' },

  docThumb: { width: 52, height: 52, borderRadius: 8 },
  docThumbEdit: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: COLORS.primary, borderRadius: 8,
    padding: 3,
  },

  // Progress
  progressBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: `${COLORS.primary}10`, borderRadius: 10,
    padding: 12, marginBottom: 14,
  },
  progressText: { fontSize: 13 },

  // Warning
  docWarning: { fontSize: 12, textAlign: 'center', marginBottom: 10, fontWeight: '600' },

  submitBtn: {
    backgroundColor: COLORS.primary, borderRadius: 14, height: 54,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginTop: 4, marginBottom: 14, ...SHADOWS.medium,
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  disclaimer: { fontSize: 11, lineHeight: 17, textAlign: 'center', marginBottom: 8 },
});

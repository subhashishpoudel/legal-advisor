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
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

// Each document slot the applicant must declare
const REQUIRED_DOCS = [
  { key: 'barCert',   label: 'Bar Council Certificate', icon: 'certificate' },
  { key: 'citizenId', label: 'Citizenship ID / Passport', icon: 'card-account-details' },
  { key: 'degree',    label: 'Law Degree Certificate', icon: 'school' },
];

const SPECIALIZATIONS = [
  'Civil Law', 'Criminal Law', 'Family Law', 'Property & Land Law',
  'Employment Law', 'Business & Corporate Law', 'Cyber Law', 'Constitutional Law',
];

export default function LawyerApplyScreen() {
  const router  = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();

  const [fullName,       setFullName]       = useState(user?.fullName ?? '');
  const [email,          setEmail]          = useState(user?.primaryEmailAddress?.emailAddress ?? '');
  const [phone,          setPhone]          = useState('');
  const [barId,          setBarId]          = useState('');
  const [experience,     setExperience]     = useState('');
  const [specialization, setSpecialization] = useState('');
  const [location,       setLocation]       = useState('');
  const [bio,            setBio]            = useState('');
  const [docChecked,     setDocChecked]     = useState<Record<string, boolean>>({});
  const [loading,        setLoading]        = useState(false);

  const allDocsChecked = REQUIRED_DOCS.every(d => docChecked[d.key]);

  const toggleDoc = (key: string) =>
    setDocChecked(prev => ({ ...prev, [key]: !prev[key] }));

  const handleSubmit = async () => {
    if (!fullName.trim() || !email.trim() || !phone.trim() || !barId.trim() || !experience.trim() || !specialization || !location.trim()) {
      Alert.alert('Incomplete Form', 'Please fill in all required fields.');
      return;
    }
    if (!allDocsChecked) {
      Alert.alert('Documents Required', 'Please confirm you have all required documents ready to submit.');
      return;
    }

    setLoading(true);
    // Simulate submission — in production: POST to Supabase lawyer_applications table
    await new Promise(r => setTimeout(r, 1500));
    setLoading(false);

    Alert.alert(
      'Application Submitted ✓',
      'Your lawyer registration request has been sent to the admin for review.\n\nYou will be notified once your application is verified (typically within 2–3 business days).',
      [{ text: 'OK', onPress: () => router.back() }],
    );
  };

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
          {/* Header */}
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

          {/* Process Steps */}
          <View style={[styles.stepsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.stepsTitle, { color: colors.text }]}>How it works</Text>
            {[
              { n: '1', t: 'Fill in your details below' },
              { n: '2', t: 'Admin reviews your application' },
              { n: '3', t: 'You receive a verification notification' },
              { n: '4', t: 'Access your Lawyer Dashboard' },
            ].map(step => (
              <View key={step.n} style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{step.n}</Text>
                </View>
                <Text style={[styles.stepText, { color: colors.textSecond }]}>{step.t}</Text>
              </View>
            ))}
          </View>

          {/* Form */}
          <View style={styles.form}>
            <Text style={[styles.sectionLabel, { color: COLORS.primary }]}>PERSONAL INFORMATION</Text>

            {/* Full Name */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="account-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Full name *"
                placeholderTextColor={colors.placeholder}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>

            {/* Email */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="email-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Email address *"
                placeholderTextColor={colors.placeholder}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Phone */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="phone-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Phone number *"
                placeholderTextColor={colors.placeholder}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>

            {/* Location */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="map-marker-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="City / District *"
                placeholderTextColor={colors.placeholder}
                value={location}
                onChangeText={setLocation}
              />
            </View>

            <Text style={[styles.sectionLabel, { color: COLORS.primary, marginTop: 8 }]}>PROFESSIONAL DETAILS</Text>

            {/* Bar Council ID */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="identifier" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Bar Council Registration No. *"
                placeholderTextColor={colors.placeholder}
                value={barId}
                onChangeText={setBarId}
                autoCapitalize="characters"
              />
            </View>

            {/* Experience */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons name="briefcase-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Years of experience *"
                placeholderTextColor={colors.placeholder}
                value={experience}
                onChangeText={setExperience}
                keyboardType="numeric"
              />
            </View>

            {/* Specialization Picker */}
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Specialization *</Text>
            <View style={styles.specGrid}>
              {SPECIALIZATIONS.map(s => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.specChip,
                    specialization === s && styles.specChipActive,
                    { borderColor: specialization === s ? COLORS.primary : colors.border },
                    { backgroundColor: specialization === s ? `${COLORS.primary}15` : colors.surface },
                  ]}
                  onPress={() => setSpecialization(s)}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    styles.specChipText,
                    { color: specialization === s ? COLORS.primary : colors.textSecond },
                  ]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Bio */}
            <Text style={[styles.fieldLabel, { color: colors.text }]}>Professional Bio</Text>
            <View style={[styles.inputWrap, styles.bioWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <TextInput
                style={[styles.input, styles.bioInput, { color: colors.text }]}
                placeholder="Briefly describe your legal expertise and experience…"
                placeholderTextColor={colors.placeholder}
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
              />
            </View>

            {/* Documents Declaration */}
            <Text style={[styles.sectionLabel, { color: COLORS.primary, marginTop: 8 }]}>DOCUMENTS TO SUBMIT</Text>
            <Text style={[styles.docNote, { color: colors.textSecond }]}>
              Please confirm you have these documents ready. You will submit physical copies upon approval.
            </Text>
            {REQUIRED_DOCS.map(doc => (
              <TouchableOpacity
                key={doc.key}
                style={[styles.docRow, { backgroundColor: colors.surface, borderColor: docChecked[doc.key] ? COLORS.primary : colors.border }]}
                onPress={() => toggleDoc(doc.key)}
                activeOpacity={0.8}
              >
                <View style={[styles.docIconWrap, { backgroundColor: colors.iconBg }]}>
                  <MaterialCommunityIcons name={doc.icon as any} size={22} color={COLORS.primary} />
                </View>
                <Text style={[styles.docLabel, { color: colors.text }]}>{doc.label}</Text>
                <View style={[styles.checkbox, { borderColor: docChecked[doc.key] ? COLORS.primary : colors.border, backgroundColor: docChecked[doc.key] ? COLORS.primary : 'transparent' }]}>
                  {docChecked[doc.key] && <MaterialCommunityIcons name="check" size={14} color="#fff" />}
                </View>
              </TouchableOpacity>
            ))}

            {/* Submit */}
            <TouchableOpacity
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
              onPress={handleSubmit}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="send-check" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.submitBtnText}>Submit Application</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
              By submitting, you confirm that all information provided is accurate and you consent to a background verification by Nepal Legal Adviser admins.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 32 },

  header: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 32,
    paddingHorizontal: 24,
    position: 'relative',
  },
  backBtn: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
  },
  headerIcon: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  headerSub:   { color: 'rgba(255,255,255,0.82)', fontSize: 13, textAlign: 'center' },

  stepsCard: {
    marginHorizontal: 16,
    marginTop: -16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    ...SHADOWS.small,
  },
  stepsTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  stepNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 10,
  },
  stepNumText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  stepText: { fontSize: 13 },

  form: { paddingHorizontal: 16, paddingTop: 20 },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 12,
    textTransform: 'uppercase',
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    marginBottom: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15 },

  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 10 },

  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  specChip: {
    borderRadius: 20,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  specChipActive: {},
  specChipText: { fontSize: 13, fontWeight: '500' },

  bioWrap: {
    height: 100,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  bioInput: { flex: 1, textAlignVertical: 'top', height: 80 },

  docNote: { fontSize: 12, marginBottom: 12 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
    marginBottom: 10,
    gap: 12,
    ...SHADOWS.small,
  },
  docIconWrap: {
    width: 42, height: 42, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center',
  },
  docLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  checkbox: {
    width: 24, height: 24, borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center', alignItems: 'center',
  },

  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    height: 54,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
    ...SHADOWS.medium,
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  disclaimer: { fontSize: 11, lineHeight: 17, textAlign: 'center', marginBottom: 8 },
});

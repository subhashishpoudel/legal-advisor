/**
 * edit-lawyer-profile.tsx
 *
 * Lets an approved lawyer update their public listing:
 *  specialization, consultation_fee, experience_years,
 *  court_of_practice, location, phone, bio
 *
 * Reads current values from lawyer_applications WHERE
 *   clerk_user_id = user.id AND status = 'approved'
 * Saves via .update() on the same row.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useUser } from '@clerk/clerk-expo';
import { supabase } from '../../utils/supabase';
import { COLORS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

// ── Picker options (match lawyer-apply.tsx) ────────────────────────────────────
const SPECIALIZATIONS = [
  'Civil Law', 'Criminal Law', 'Family Law', 'Property & Land Law',
  'Employment Law', 'Business & Corporate Law', 'Cyber Law', 'Constitutional Law',
];

const COURTS = [
  'Supreme Court', 'High Court', 'District Court',
  'Labour Court', 'Administrative Court', 'Revenue Tribunal',
];

// ── Small picker modal ─────────────────────────────────────────────────────────
function PickerModal({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  colors,
}: {
  visible: boolean;
  title: string;
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
  onClose: () => void;
  colors: any;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={pmStyles.overlay}>
        <View style={[pmStyles.sheet, { backgroundColor: colors.bg }]}>
          <View style={[pmStyles.header, { borderBottomColor: colors.border }]}>
            <Text style={[pmStyles.title, { color: colors.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialCommunityIcons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={options}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[pmStyles.option, { borderBottomColor: colors.divider }]}
                onPress={() => { onSelect(item); onClose(); }}
                activeOpacity={0.75}
              >
                <Text style={[pmStyles.optionText, { color: colors.text }]}>{item}</Text>
                {item === selected && (
                  <MaterialCommunityIcons name="check" size={18} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const pmStyles = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet:      { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 40, maxHeight: '70%' },
  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1 },
  title:      { fontSize: 16, fontWeight: '700' },
  option:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, borderBottomWidth: 1 },
  optionText: { fontSize: 15 },
});

// ── Main screen ────────────────────────────────────────────────────────────────
export default function EditLawyerProfileScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();

  const [appId, setAppId]                     = useState<string | null>(null);
  const [loadingData, setLoadingData]         = useState(true);
  const [saving, setSaving]                   = useState(false);

  // Form fields
  const [specialization, setSpecialization]   = useState('');
  const [fee, setFee]                         = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [court, setCourt]                     = useState('');
  const [location, setLocation]               = useState('');
  const [phone, setPhone]                     = useState('');
  const [bio, setBio]                         = useState('');

  // Picker visibility
  const [showSpecPicker, setShowSpecPicker]   = useState(false);
  const [showCourtPicker, setShowCourtPicker] = useState(false);

  // ── Load current values ──────────────────────────────────────────────────────
  const loadProfile = useCallback(async () => {
    if (!user?.id) return;
    setLoadingData(true);
    try {
      const { data, error } = await supabase
        .from('lawyer_applications')
        .select('id, specialization, consultation_fee, experience_years, court_of_practice, location, phone, bio')
        .eq('clerk_user_id', user.id)
        .eq('status', 'approved')
        .single();

      if (error || !data) {
        Alert.alert('Error', 'Could not load your lawyer profile. Make sure your application is approved.');
        router.back();
        return;
      }

      setAppId(data.id);
      setSpecialization(data.specialization ?? '');
      setFee(data.consultation_fee ?? '');
      setExperienceYears(String(data.experience_years ?? ''));
      setCourt(data.court_of_practice ?? '');
      setLocation(data.location ?? '');
      setPhone(data.phone ?? '');
      setBio(data.bio ?? '');
    } catch {
      Alert.alert('Error', 'Unexpected error loading profile.');
      router.back();
    } finally {
      setLoadingData(false);
    }
  }, [user?.id]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!appId) return;
    const expNum = parseInt(experienceYears, 10);
    if (!specialization.trim()) {
      Alert.alert('Required', 'Please select a specialization.');
      return;
    }
    if (!fee.trim()) {
      Alert.alert('Required', 'Please enter your consultation fee.');
      return;
    }
    if (isNaN(expNum) || expNum < 0) {
      Alert.alert('Invalid', 'Please enter a valid number of years of experience.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('lawyer_applications')
        .update({
          specialization:   specialization.trim(),
          consultation_fee: fee.trim(),
          experience_years: expNum,
          court_of_practice: court.trim() || null,
          location:          location.trim(),
          phone:             phone.trim(),
          bio:               bio.trim() || null,
        })
        .eq('id', appId);

      if (error) throw error;

      Alert.alert('Saved', 'Your lawyer profile has been updated.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  // ── Loading state ─────────────────────────────────────────────────────────────
  if (loadingData) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={{ color: colors.textSecond, marginTop: 12 }}>Loading profile…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        {/* ── Header ── */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Edit Lawyer Profile</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* ── Specialization (picker) ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Specialization *</Text>
          <TouchableOpacity
            style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}
            onPress={() => setShowSpecPicker(true)}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="gavel" size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
            <Text style={[styles.pickerText, { color: specialization ? colors.text : colors.placeholder }]}>
              {specialization || 'Select specialization'}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* ── Consultation Fee ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Consultation Fee *</Text>
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
            <MaterialCommunityIcons name="currency-inr" size={18} color={COLORS.primary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="e.g. NPR 2,000 / hr"
              placeholderTextColor={colors.placeholder}
              value={fee}
              onChangeText={setFee}
            />
          </View>

          {/* ── Experience Years ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Years of Experience *</Text>
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
            <MaterialCommunityIcons name="briefcase-outline" size={18} color={COLORS.primary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="e.g. 8"
              placeholderTextColor={colors.placeholder}
              value={experienceYears}
              onChangeText={setExperienceYears}
              keyboardType="number-pad"
            />
          </View>

          {/* ── Court of Practice (picker) ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Court of Practice</Text>
          <TouchableOpacity
            style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}
            onPress={() => setShowCourtPicker(true)}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="bank" size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
            <Text style={[styles.pickerText, { color: court ? colors.text : colors.placeholder }]}>
              {court || 'Select court'}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* ── Location ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Location</Text>
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
            <MaterialCommunityIcons name="map-marker-outline" size={18} color={COLORS.primary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="City, District"
              placeholderTextColor={colors.placeholder}
              value={location}
              onChangeText={setLocation}
            />
          </View>

          {/* ── Phone ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Phone</Text>
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
            <MaterialCommunityIcons name="phone-outline" size={18} color={COLORS.primary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="+977 98XXXXXXXX"
              placeholderTextColor={colors.placeholder}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          {/* ── Bio ── */}
          <Text style={[styles.label, { color: colors.textSecond }]}>Bio / About</Text>
          <View style={[styles.inputWrap, styles.textAreaWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
            <TextInput
              style={[styles.input, styles.textArea, { color: colors.text }]}
              placeholder="Briefly describe your practice and expertise…"
              placeholderTextColor={colors.placeholder}
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* ── Save button ── */}
          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.7 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color={COLORS.white} />
              : (
                <>
                  <MaterialCommunityIcons name="content-save-outline" size={18} color={COLORS.white} style={{ marginRight: 8 }} />
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                </>
              )
            }
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Pickers ── */}
      <PickerModal
        visible={showSpecPicker}
        title="Select Specialization"
        options={SPECIALIZATIONS}
        selected={specialization}
        onSelect={setSpecialization}
        onClose={() => setShowSpecPicker(false)}
        colors={colors}
      />
      <PickerModal
        visible={showCourtPicker}
        title="Select Court of Practice"
        options={COURTS}
        selected={court}
        onSelect={setCourt}
        onClose={() => setShowCourtPicker(false)}
        colors={colors}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: { width: 40, alignItems: 'flex-start' },
  headerTitle: { fontSize: 17, fontWeight: '700' },

  body: { padding: 20, paddingBottom: 40 },

  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 16 },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 52,
  },
  textAreaWrap: { height: 110, alignItems: 'flex-start', paddingTop: 14 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15 },
  textArea: { height: 80 },

  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 52,
  },
  pickerText: { flex: 1, fontSize: 15 },

  saveBtn: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
  },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.white },
});

/**
 * Find a Lawyer — Nepal Legal Adviser
 * Displays all admin-approved lawyer profiles fetched live from Supabase.
 * No dummy data.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Linking,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { fetchApprovedLawyers, LawyerProfile } from '../../utils/lawyerData';

const SPECIALIZATION_FILTERS = [
  'All', 'Civil Law', 'Criminal Law', 'Family Law',
  'Property Law', 'Employment Law', 'Business Law', 'Cyber Law',
];

function LawyerCard({
  lawyer,
  onViewProfile,
}: {
  lawyer: LawyerProfile;
  onViewProfile: (l: LawyerProfile) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      {/* Top row — avatar + name + verified badge */}
      <View style={styles.cardHeader}>
        <LinearGradient colors={GRADIENTS.primary as any} style={styles.avatar}>
          <Text style={styles.avatarText}>{lawyer.avatar}</Text>
        </LinearGradient>
        <View style={styles.cardHeaderInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.lawyerName, { color: colors.text }]}>{lawyer.name}</Text>
            <MaterialCommunityIcons name="check-decagram" size={16} color={COLORS.primary} />
          </View>
          <Text style={[styles.lawyerSpec, { color: COLORS.primary }]}>{lawyer.specialization}</Text>
        </View>
      </View>

      {/* Details row */}
      <View style={[styles.detailsRow, { borderTopColor: colors.border }]}>
        <View style={styles.detailItem}>
          <MaterialCommunityIcons name="map-marker-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.detailText, { color: colors.textSecond }]}>{lawyer.location}</Text>
        </View>
        <View style={styles.detailItem}>
          <MaterialCommunityIcons name="briefcase-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.detailText, { color: colors.textSecond }]}>{lawyer.experience}</Text>
        </View>
        <View style={styles.detailItem}>
          <MaterialCommunityIcons name="currency-inr" size={14} color={colors.textMuted} />
          <Text style={[styles.detailText, { color: colors.textSecond }]}>{lawyer.fee}</Text>
        </View>
      </View>

      {/* Action buttons */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnOutline, { borderColor: COLORS.primary }]}
          onPress={() => onViewProfile(lawyer)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="account-details" size={16} color={COLORS.primary} />
          <Text style={[styles.actionBtnText, { color: COLORS.primary }]}>View Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnFilled]}
          onPress={() => Linking.openURL(`tel:${lawyer.phone}`)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="phone" size={16} color={COLORS.white} />
          <Text style={[styles.actionBtnText, { color: COLORS.white }]}>Call Now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function FindLawyerScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams();
  const fromProfile = from === 'profile';
  const { colors } = useTheme();
  const [lawyers, setLawyers]         = useState<LawyerProfile[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [search, setSearch]           = useState('');
  const [filter, setFilter]           = useState('All');
  const [selectedLawyer, setSelectedLawyer] = useState<LawyerProfile | null>(null);

  const loadLawyers = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      setFailed(false);
      setLawyers(await fetchApprovedLawyers());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadLawyers(); }, [loadLawyers]);

  const filtered = lawyers.filter(l => {
    const matchSearch =
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.specialization.toLowerCase().includes(search.toLowerCase()) ||
      l.location.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'All' ||
      l.specialization.toLowerCase().includes(filter.toLowerCase());
    return matchSearch && matchFilter;
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <LinearGradient colors={GRADIENTS.primary as any} style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={fromProfile ? 'Back to Profile' : 'Back to Home'}
          style={styles.backButton}
          onPress={() => router.replace(fromProfile ? '/(tabs)/profile' : '/(tabs)')}
        >
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Find a Lawyer</Text>
          <Text style={styles.headerSub}>Verified legal professionals across Nepal</Text>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLawyers(true)}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: colors.searchBg }]}>
          <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search by name, specialty, location…"
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {SPECIALIZATION_FILTERS.map(f => (
            <TouchableOpacity
              key={f}
              style={[
                styles.filterChip,
                filter === f
                  ? { backgroundColor: COLORS.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
              ]}
              onPress={() => setFilter(f)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterChipText, { color: filter === f ? COLORS.white : colors.textSecond }]}>
                {f}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Loading */}
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={[styles.loadingText, { color: colors.textMuted }]}>Loading verified lawyers…</Text>
          </View>
        ) : failed ? (
          <TouchableOpacity style={styles.empty} onPress={() => loadLawyers()}>
            <Text style={{ color: colors.text }}>Could not load lawyers. Tap to retry.</Text>
          </TouchableOpacity>
        ) : filtered.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="account-search-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {lawyers.length === 0 ? 'No verified lawyers yet' : 'No lawyers match your search'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {lawyers.length === 0
                ? 'Lawyers will appear here once the admin approves their applications.'
                : 'Try a different search term or filter.'}
            </Text>
          </View>
        ) : (
          <>
            <Text style={[styles.countText, { color: colors.textMuted }]}>
              {filtered.length} verified lawyer{filtered.length !== 1 ? 's' : ''} found
            </Text>
            {filtered.map(l => (
              <LawyerCard key={l.id} lawyer={l} onViewProfile={setSelectedLawyer} />
            ))}
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Profile Detail Modal */}
      <Modal
        visible={!!selectedLawyer}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedLawyer(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.bg }]}>
            {selectedLawyer && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Modal header */}
                <LinearGradient colors={GRADIENTS.primary as any} style={styles.modalHeader}>
                  <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedLawyer(null)}>
                    <MaterialCommunityIcons name="close" size={22} color="#fff" />
                  </TouchableOpacity>
                  <View style={styles.modalAvatar}>
                    <Text style={styles.modalAvatarText}>{selectedLawyer.avatar}</Text>
                  </View>
                  <Text style={styles.modalName}>{selectedLawyer.name}</Text>
                  <View style={styles.verifiedBadge}>
                    <MaterialCommunityIcons name="check-decagram" size={14} color={COLORS.primary} />
                    <Text style={styles.verifiedText}>Verified Advocate</Text>
                  </View>
                  <Text style={styles.modalSpec}>{selectedLawyer.specialization}</Text>
                </LinearGradient>

                <View style={styles.modalBody}>
                  {[
                    { icon: 'map-marker-outline', label: 'Location',   value: selectedLawyer.location },
                    { icon: 'briefcase-outline',  label: 'Experience', value: selectedLawyer.experience },
                    { icon: 'currency-inr',       label: 'Fees',       value: selectedLawyer.fee },
                    { icon: 'phone-outline',      label: 'Phone',      value: selectedLawyer.phone },
                    { icon: 'email-outline',      label: 'Email',      value: selectedLawyer.email },
                  ].map(row => (
                    <View key={row.label} style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                      <View style={[styles.infoIcon, { backgroundColor: `${COLORS.primary}15` }]}>
                        <MaterialCommunityIcons name={row.icon as any} size={18} color={COLORS.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{row.label}</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>{row.value}</Text>
                      </View>
                    </View>
                  ))}

                  {selectedLawyer.bio ? (
                    <View style={[styles.infoRow, { borderBottomColor: colors.border, flexDirection: 'column' }]}>
                      <Text style={[styles.infoLabel, { color: colors.textMuted, marginBottom: 4 }]}>Bio</Text>
                      <Text style={[styles.infoValue, { color: colors.text, fontWeight: '400', lineHeight: 20 }]}>
                        {selectedLawyer.bio}
                      </Text>
                    </View>
                  ) : null}

                  {/* Contact buttons */}
                  <TouchableOpacity
                    style={[styles.contactBtn, { backgroundColor: COLORS.primary }]}
                    onPress={() => Linking.openURL(`tel:${selectedLawyer.phone}`)}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="phone" size={20} color="#fff" />
                    <Text style={styles.contactBtnText}>Call Lawyer</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.contactBtn, { backgroundColor: '#059669', marginTop: 10 }]}
                    onPress={() => Linking.openURL(`mailto:${selectedLawyer.email}`)}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="email-outline" size={20} color="#fff" />
                    <Text style={styles.contactBtnText}>Send Email</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.contactBtn, { backgroundColor: '#25D366', marginTop: 10 }]}
                    onPress={() => {
                      const num = selectedLawyer.phone.replace(/[^0-9]/g, '');
                      Linking.openURL(`https://wa.me/${num}`);
                    }}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="whatsapp" size={20} color="#fff" />
                    <Text style={styles.contactBtnText}>WhatsApp</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingTop: 20, paddingBottom: 28, paddingHorizontal: 16,
  },
  backButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 4 },
  headerSub:   { fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  body: { flex: 1, marginTop: -14 },

  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 16, marginTop: 16,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },

  filterScroll: { marginTop: 12, marginBottom: 4 },
  filterChip: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  filterChipText: { fontSize: 13, fontWeight: '600' },

  countText: { marginHorizontal: 16, marginTop: 10, marginBottom: 6, fontSize: 13 },

  centered: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  loadingText: { fontSize: 14, marginTop: 4 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 10, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },

  card: { marginHorizontal: 16, marginBottom: 14, borderRadius: 16, padding: 16, ...SHADOWS.small },
  cardHeader: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  cardHeaderInfo: { flex: 1 },
  lawyerName: { fontSize: 15, fontWeight: '700' },
  lawyerSpec: { fontSize: 13, fontWeight: '600', marginTop: 1 },

  detailsRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
    borderTopWidth: 1, paddingTop: 10, marginBottom: 12,
  },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailText: { fontSize: 12 },

  cardActions: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 10, gap: 6 },
  actionBtnOutline: { borderWidth: 1.5 },
  actionBtnFilled:  { backgroundColor: COLORS.primary },
  actionBtnText:    { fontSize: 13, fontWeight: '700' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%', overflow: 'hidden' },
  modalHeader: { alignItems: 'center', paddingTop: 24, paddingBottom: 28, paddingHorizontal: 20, position: 'relative' },
  modalClose: { position: 'absolute', top: 16, right: 16, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 16, padding: 4 },
  modalAvatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  modalAvatarText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  modalName: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, gap: 4, marginBottom: 4 },
  verifiedText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  modalSpec: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  modalBody: { padding: 20 },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1 },
  infoIcon: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  infoLabel: { fontSize: 11, marginBottom: 1 },
  infoValue: { fontSize: 14, fontWeight: '600' },

  contactBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 14, gap: 10, marginTop: 20, ...SHADOWS.small },
  contactBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

/**
 * Lawyer Case Detail Screen — /(lawyer)/cases/detail/[id]
 * Fetches real case data from the `lawyer_cases` table by UUID.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, SHADOWS, GRADIENTS } from '../../../../utils/theme';
import { supabase } from '../../../../utils/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LawyerCase {
  id: string;
  status: string;
  title: string;
  client_name: string;
  client_phone: string | null;
  filed_at: string;
  case_type: string;
  urgency: string;
  court: string | null;
  next_hearing: string | null;
  case_number: string | null;
  description: string;
  legal_basis: string | null;
  notes: string | null;
  outcome: string | null;
}

const STATUS_CONFIG = {
  pending:  { color: '#D97706', bg: '#FEF3C7', icon: 'clock-outline' as const },
  accepted: { color: '#059669', bg: '#D1FAE5', icon: 'check-circle-outline' as const },
  rejected: { color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle-outline' as const },
  closed:   { color: '#6366F1', bg: '#EEF2FF', icon: 'archive-outline' as const },
};

const InfoRow = ({ icon, label, value }: { icon: string; label: string; value: string }) => (
  <View style={styles.infoRow}>
    <MaterialCommunityIcons name={icon as any} size={18} color={COLORS.primary} style={styles.infoIcon} />
    <View style={styles.infoText}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '—'}</Text>
    </View>
  </View>
);

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CaseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router  = useRouter();
  const caseId  = Array.isArray(id) ? id[0] : id ?? '';

  const [item, setItem]       = useState<LawyerCase | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!caseId) { setLoading(false); return; }
    supabase
      .from('lawyer_cases')
      .select('*')
      .eq('id', caseId)
      .single()
      .then(({ data, error }) => {
        if (!error && data) setItem(data as LawyerCase);
        setLoading(false);
      });
  }, [caseId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.notFound}>
          <MaterialCommunityIcons name="file-alert-outline" size={56} color="#CBD5E1" />
          <Text style={styles.notFoundText}>Case not found.</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backFallback}>
            <Text style={styles.backFallbackText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const statusKey = (item.status as keyof typeof STATUS_CONFIG) in STATUS_CONFIG
    ? (item.status as keyof typeof STATUS_CONFIG)
    : 'pending';
  const cfg = STATUS_CONFIG[statusKey];

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── Gradient Header ── */}
      <LinearGradient colors={GRADIENTS.primary as any} style={styles.gradHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <View style={styles.gradHeaderContent}>
          <View style={[styles.statusChip, { backgroundColor: cfg.bg }]}>
            <MaterialCommunityIcons name={cfg.icon} size={13} color={cfg.color} />
            <Text style={[styles.statusChipText, { color: cfg.color }]}>
              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
            </Text>
          </View>
          <Text style={styles.gradTitle}>{item.title}</Text>
          <Text style={styles.gradCaseNo}>{item.case_number ?? '—'}</Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

        {/* ── Case Meta ── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Case Information</Text>
          <InfoRow icon="account"       label="Client"       value={item.client_name} />
          <View style={styles.divider} />
          <InfoRow icon="phone"         label="Contact"      value={item.client_phone ?? '—'} />
          <View style={styles.divider} />
          <InfoRow icon="briefcase"     label="Case Type"    value={item.case_type} />
          <View style={styles.divider} />
          <InfoRow icon="bank"          label="Court"        value={item.court ?? '—'} />
          <View style={styles.divider} />
          <InfoRow icon="calendar-clock" label="Filed On"    value={item.filed_at ? new Date(item.filed_at).toLocaleDateString() : '—'} />
          <View style={styles.divider} />
          <InfoRow icon="calendar-check" label="Next Hearing" value={item.next_hearing ?? '—'} />
          <View style={styles.divider} />
          <InfoRow icon="flag"          label="Urgency"      value={item.urgency} />
          {item.outcome && (
            <>
              <View style={styles.divider} />
              <InfoRow icon="trophy"    label="Outcome"      value={item.outcome} />
            </>
          )}
        </View>

        {/* ── Description ── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Case Description</Text>
          <Text style={styles.descText}>{item.description || 'No description provided.'}</Text>
        </View>

        {/* ── Legal Basis ── */}
        {item.legal_basis ? (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <MaterialCommunityIcons name="book-open-variant" size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.cardTitle}>Legal Basis</Text>
            </View>
            <Text style={styles.legalText}>{item.legal_basis}</Text>
          </View>
        ) : null}

        {/* ── Notes ── */}
        {item.notes ? (
          <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: COLORS.secondary }]}>
            <View style={styles.cardTitleRow}>
              <MaterialCommunityIcons name="note-text" size={18} color={COLORS.secondary} style={{ marginRight: 8 }} />
              <Text style={[styles.cardTitle, { color: '#92400E' }]}>Lawyer Notes</Text>
            </View>
            <Text style={styles.notesText}>{item.notes}</Text>
          </View>
        ) : null}

        {/* ── Action Buttons ── */}
        {item.status !== 'rejected' && item.status !== 'closed' && (
          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' }]}>
              <MaterialCommunityIcons name="file-document-edit" size={20} color={COLORS.primary} />
              <Text style={[styles.actionText, { color: COLORS.primary }]}>Update Case</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.primary }]}>
              <MaterialCommunityIcons name="message-text" size={20} color={COLORS.white} />
              <Text style={[styles.actionText, { color: COLORS.white }]}>Message Client</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { flex: 1 },

  gradHeader: { paddingTop: 16, paddingBottom: 24, paddingHorizontal: 16 },
  backBtn: { padding: 4, alignSelf: 'flex-start', marginBottom: 12 },
  gradHeaderContent: {},
  statusChip: {
    flexDirection: 'row', alignItems: 'center',
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
    marginBottom: 8,
  },
  statusChipText: { fontSize: 12, fontWeight: '700', marginLeft: 5 },
  gradTitle: { fontSize: 22, fontWeight: '800', color: COLORS.white, lineHeight: 28 },
  gradCaseNo: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 },

  card: {
    backgroundColor: COLORS.white, borderRadius: 14, padding: 16,
    marginHorizontal: 16, marginTop: 16, ...SHADOWS.small,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 8 },

  infoRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  infoIcon: { marginRight: 12, marginTop: 1 },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  infoValue: { fontSize: 14, color: '#334155', fontWeight: '500', marginTop: 2 },

  descText:  { fontSize: 14, color: '#475569', lineHeight: 22 },
  legalText: { fontSize: 14, color: '#334155', lineHeight: 22, fontStyle: 'italic' },
  notesText: { fontSize: 14, color: '#92400E', lineHeight: 21 },

  actionRow: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 20 },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 13, borderRadius: 12, gap: 8,
  },
  actionText: { fontSize: 14, fontWeight: '700' },

  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  notFoundText: { marginTop: 16, fontSize: 16, color: '#94A3B8', textAlign: 'center' },
  backFallback: { marginTop: 20, backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  backFallbackText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
});

/**
 * Lawyer Case List Screen — /(lawyer)/cases/[status]
 * Fetches real cases for the logged-in lawyer from the `lawyer_cases` table.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, SHADOWS } from '../../../utils/theme';
import { supabase } from '../../../utils/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

type CaseStatus = 'pending' | 'accepted' | 'rejected';

interface LawyerCase {
  id: string;
  title: string;
  client_name: string;
  client_phone: string | null;
  filed_at: string;
  case_type: string;
  description: string;
  urgency: 'High' | 'Medium' | 'Low';
  status: CaseStatus;
  case_number: string | null;
  court: string | null;
  next_hearing: string | null;
}

const STATUS_CONFIG: Record<CaseStatus, { color: string; bg: string; icon: any; label: string }> = {
  pending:  { color: '#D97706', bg: '#FEF3C7', icon: 'clock-outline',         label: 'Pending'  },
  accepted: { color: '#059669', bg: '#D1FAE5', icon: 'check-circle-outline',  label: 'Accepted' },
  rejected: { color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle-outline',  label: 'Rejected' },
};

const CATEGORY_ICON: Record<string, string> = {
  Property: 'home-city', Employment: 'briefcase', Family: 'account-group',
  Criminal: 'gavel', Business: 'store', Civil: 'scale-balance',
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaseListScreen() {
  const { status } = useLocalSearchParams<{ status: string }>();
  const router     = useRouter();
  const { user }   = useUser();

  const key: CaseStatus = (Array.isArray(status) ? status[0] : status ?? 'pending') as CaseStatus;
  const cfg = STATUS_CONFIG[key] ?? STATUS_CONFIG.pending;

  const [cases, setCases]         = useState<LawyerCase[]>([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCases = useCallback(async (silent = false) => {
    if (!user?.id) { setLoading(false); return; }
    if (!silent) setLoading(true); else setRefreshing(true);
    const { data, error } = await supabase
      .from('lawyer_cases')
      .select('*')
      .eq('lawyer_clerk_id', user.id)
      .eq('status', key)
      .order('filed_at', { ascending: false });
    if (error) {
      console.warn('[CaseList] fetch error:', error.message);
    } else {
      setCases((data ?? []) as LawyerCase[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, [user?.id, key]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  const renderItem = ({ item }: { item: LawyerCase }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/(lawyer)/cases/detail/${item.id}`)}
      activeOpacity={0.78}
    >
      <View style={[styles.cardAccent, { backgroundColor: cfg.color }]} />
      <View style={styles.cardBody}>
        {/* top row */}
        <View style={styles.cardTopRow}>
          <View style={[styles.typeBadge, { backgroundColor: cfg.bg }]}>
            <MaterialCommunityIcons
              name={(CATEGORY_ICON[item.case_type] ?? 'folder') as any}
              size={13} color={cfg.color}
            />
            <Text style={[styles.typeText, { color: cfg.color }]}>{item.case_type}</Text>
          </View>
          <Text style={styles.caseNo}>{item.case_number ?? '—'}</Text>
        </View>

        <Text style={styles.cardTitle}>{item.title}</Text>

        <View style={styles.cardMetaRow}>
          <MaterialCommunityIcons name="account" size={14} color="#64748B" />
          <Text style={styles.cardMeta}>{item.client_name}</Text>
          <Text style={styles.dot}>·</Text>
          <MaterialCommunityIcons name="calendar" size={14} color="#64748B" />
          <Text style={styles.cardMeta}>
            {item.filed_at ? new Date(item.filed_at).toLocaleDateString() : '—'}
          </Text>
        </View>

        <Text style={styles.cardDesc} numberOfLines={3}>{item.description}</Text>

        {/* footer row */}
        <View style={styles.cardBottomRow}>
          <View style={styles.urgencyRow}>
            <View style={[styles.urgencyDot, {
              backgroundColor: item.urgency === 'High' ? '#DC2626'
                : item.urgency === 'Medium' ? '#D97706' : '#059669',
            }]} />
            <Text style={styles.urgencyText}>{item.urgency}</Text>
          </View>
          {item.court ? (
            <View style={styles.courtRow}>
              <MaterialCommunityIcons name="bank" size={13} color="#94A3B8" />
              <Text style={styles.courtText} numberOfLines={1}>{item.court}</Text>
            </View>
          ) : null}
          <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.primary} />
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.primary} />
        </TouchableOpacity>
        <View style={[styles.statusDot, { backgroundColor: cfg.bg }]}>
          <MaterialCommunityIcons name={cfg.icon} size={20} color={cfg.color} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>{cfg.label} Cases</Text>
          <Text style={styles.headerSub}>{cases.length} case{cases.length !== 1 ? 's' : ''}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.empty}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : cases.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name={cfg.icon} size={56} color="#CBD5E1" />
          <Text style={styles.emptyText}>No {key} cases at this time.</Text>
        </View>
      ) : (
        <FlatList
          data={cases}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchCases(true)}
              colors={[COLORS.primary]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 4, marginRight: 12 },
  statusDot: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 1 },

  list: { padding: 16 },

  card: {
    flexDirection: 'row', backgroundColor: COLORS.white,
    borderRadius: 12, marginBottom: 14, overflow: 'hidden',
    ...SHADOWS.small,
  },
  cardAccent: { width: 4 },
  cardBody: { flex: 1, padding: 14 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  typeBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeText: { fontSize: 11, fontWeight: '600', marginLeft: 4 },
  caseNo: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 6 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' },
  cardMeta: { fontSize: 12, color: '#64748B', marginLeft: 4 },
  dot: { fontSize: 12, color: '#CBD5E1', marginHorizontal: 6 },
  cardDesc: { fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 10 },
  cardBottomRow: { flexDirection: 'row', alignItems: 'center' },
  urgencyRow: { flexDirection: 'row', alignItems: 'center', marginRight: 12 },
  urgencyDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  urgencyText: { fontSize: 12, color: '#64748B' },
  courtRow: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  courtText: { fontSize: 11, color: '#94A3B8', marginLeft: 4, flex: 1 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { marginTop: 16, fontSize: 16, color: '#94A3B8', textAlign: 'center' },
});

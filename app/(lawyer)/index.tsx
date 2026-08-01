import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Animated,
  Pressable,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, SHADOWS, GRADIENTS } from '../../utils/theme';
import { supabase } from '../../utils/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SIDEBAR_WIDTH = SCREEN_WIDTH * 0.78;

// ─── Types ────────────────────────────────────────────────────────────────────

interface LawyerApplication {
  id: string;
  full_name: string;
  bar_council_id: string;
  specialization: string;
  experience_years: number;
  consultation_fee: string;
  phone: string;
  email: string;
  bio: string | null;
  court_of_practice: string | null;
  location: string;
  status: string;
}

interface LawyerCase {
  id: string;
  title: string;
  client_name: string;
  filed_at: string;
  case_type: string;
  description: string;
  urgency: 'High' | 'Medium' | 'Low';
  status: 'pending' | 'accepted' | 'rejected';
  case_number: string | null;
  court: string | null;
  next_hearing: string | null;
  notes: string | null;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  pending:  { color: '#D97706', bg: '#FEF3C7', icon: 'clock-outline' as const },
  accepted: { color: '#059669', bg: '#D1FAE5', icon: 'check-circle-outline' as const },
  rejected: { color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle-outline' as const },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const StatBadge = ({ value, label }: { value: string | number; label: string }) => (
  <View style={styles.statBadge}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const CaseCard = ({
  item,
  onPress,
}: {
  item: LawyerCase;
  onPress: () => void;
}) => {
  const cfg = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending;
  return (
    <TouchableOpacity style={styles.caseCard} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.caseCardAccent, { backgroundColor: cfg.color }]} />
      <View style={styles.caseCardBody}>
        <View style={styles.caseCardRow}>
          <View style={[styles.caseTypeBadge, { backgroundColor: cfg.bg }]}>
            <MaterialCommunityIcons name={cfg.icon} size={13} color={cfg.color} />
            <Text style={[styles.caseTypeText, { color: cfg.color }]}>{item.case_type}</Text>
          </View>
          <Text style={styles.caseDate}>
            {item.filed_at ? new Date(item.filed_at).toLocaleDateString() : ''}
          </Text>
        </View>
        <Text style={styles.caseTitle} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.caseClient}>
          <MaterialCommunityIcons name="account" size={13} color="#64748B" /> {item.client_name}
        </Text>
        <Text style={styles.caseDesc} numberOfLines={2}>{item.description}</Text>
        <View style={styles.caseFooterRow}>
          <View style={[styles.urgencyDot, {
            backgroundColor: item.urgency === 'High' ? '#DC2626'
              : item.urgency === 'Medium' ? '#D97706' : '#059669',
          }]} />
          <Text style={styles.urgencyText}>{item.urgency} priority</Text>
          <MaterialCommunityIcons name="chevron-right" size={18} color={COLORS.primary} style={{ marginLeft: 'auto' }} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function LawyerDashboard() {
  const router = useRouter();
  const { user } = useUser();
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const slideAnim = useState(new Animated.Value(-SIDEBAR_WIDTH))[0];

  // Real data from Supabase
  const [lawyerInfo, setLawyerInfo]   = useState<LawyerApplication | null>(null);
  const [cases, setCases]             = useState<Record<'pending' | 'accepted' | 'rejected', LawyerCase[]>>({
    pending: [], accepted: [], rejected: [],
  });
  const [loading, setLoading]         = useState(true);

  // ── Fetch lawyer profile from lawyer_applications ─────────────────────────
  const fetchLawyerData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('lawyer_applications')
        .select('*')
        .eq('clerk_user_id', user.id)
        .eq('status', 'approved')
        .single();

      if (error) {
        console.warn('[LawyerDashboard] profile fetch:', error.message);
      } else {
        setLawyerInfo(data as LawyerApplication);
      }

      // ── Fetch cases for this lawyer ──────────────────────────────────────
      const { data: casesData, error: casesError } = await supabase
        .from('lawyer_cases')
        .select('*')
        .eq('lawyer_clerk_id', user.id)
        .order('filed_at', { ascending: false });

      if (casesError) {
        // Table may not exist yet — silently ignore
        console.warn('[LawyerDashboard] cases fetch:', casesError.message);
      } else {
        const all = (casesData ?? []) as LawyerCase[];
        setCases({
          pending:  all.filter(c => c.status === 'pending'),
          accepted: all.filter(c => c.status === 'accepted'),
          rejected: all.filter(c => c.status === 'rejected'),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchLawyerData(); }, [fetchLawyerData]);

  const openSidebar = () => {
    setSidebarVisible(true);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
  };

  const closeSidebar = () => {
    Animated.timing(slideAnim, { toValue: -SIDEBAR_WIDTH, duration: 220, useNativeDriver: true }).start(() =>
      setSidebarVisible(false)
    );
  };

  const handleStatusPress = (status: 'pending' | 'accepted' | 'rejected') => {
    router.push(`/(lawyer)/cases/${status}`);
  };

  // ── Derived display values ────────────────────────────────────────────────
  const displayName    = lawyerInfo?.full_name ?? user?.fullName ?? 'Lawyer';
  const displaySpec    = lawyerInfo?.specialization ?? '';
  const displayBarId   = lawyerInfo?.bar_council_id ?? '';
  const displayExp     = lawyerInfo
    ? `${lawyerInfo.experience_years} year${lawyerInfo.experience_years !== 1 ? 's' : ''}`
    : '—';
  const displayFee     = lawyerInfo?.consultation_fee ?? '—';
  const displayPhone   = lawyerInfo?.phone ?? user?.primaryPhoneNumber?.phoneNumber ?? '—';
  const displayEmail   = lawyerInfo?.email ?? user?.primaryEmailAddress?.emailAddress ?? '—';
  const displayBio     = lawyerInfo?.bio ?? 'No bio provided.';
  const displayCourt   = lawyerInfo?.court_of_practice ?? '—';
  const totalCases     = cases.pending.length + cases.accepted.length + cases.rejected.length;

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={{ color: '#64748B', marginTop: 12, fontSize: 14 }}>Loading dashboard…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={openSidebar} style={styles.menuBtn} accessibilityLabel="Open lawyer profile sidebar">
          <MaterialCommunityIcons name="menu" size={26} color={COLORS.primary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerGreeting}>Lawyer Dashboard</Text>
          <Text style={styles.headerSub}>Nepal Legal Adviser</Text>
        </View>
        <TouchableOpacity
          style={styles.profileBtn}
          onPress={() => router.push('/(tabs)/profile')}
          accessibilityLabel="Go to profile"
        >
          <LinearGradient colors={GRADIENTS.primary as any} style={styles.profileGradient}>
            <MaterialCommunityIcons name="account-tie" size={22} color={COLORS.white} />
          </LinearGradient>
          <View style={styles.onlineDot} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

        {/* ── Welcome Banner ── */}
        <LinearGradient colors={GRADIENTS.primary as any} style={styles.banner}>
          <View style={styles.bannerLeft}>
            <Text style={styles.bannerGreeting}>Welcome back,</Text>
            <Text style={styles.bannerName}>{displayName}</Text>
            <Text style={styles.bannerMeta}>{displaySpec}</Text>
          </View>
          <View style={styles.bannerRight}>
            <View style={styles.bannerIcon}>
              <MaterialCommunityIcons name="account-tie" size={52} color="rgba(255,255,255,0.85)" />
            </View>
          </View>
        </LinearGradient>

        {/* ── Stats Row ── */}
        <View style={styles.statsRow}>
          <StatBadge value={totalCases}    label="Total Cases" />
          <View style={styles.statsDivider} />
          <StatBadge value={cases.accepted.length} label="Accepted" />
          <View style={styles.statsDivider} />
          <StatBadge value={cases.pending.length}  label="Pending" />
          <View style={styles.statsDivider} />
          <StatBadge value={displayExp}    label="Experience" />
        </View>

        {/* ── Case Status Section ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Case Overview</Text>

          {(['pending', 'accepted', 'rejected'] as const).map((status) => {
            const cfg   = STATUS_CONFIG[status];
            const count = cases[status].length;
            return (
              <TouchableOpacity
                key={status}
                style={[styles.statusBanner, { borderColor: cfg.color }]}
                onPress={() => handleStatusPress(status)}
                activeOpacity={0.8}
              >
                <View style={[styles.statusIcon, { backgroundColor: cfg.bg }]}>
                  <MaterialCommunityIcons name={cfg.icon} size={26} color={cfg.color} />
                </View>
                <View style={styles.statusContent}>
                  <Text style={styles.statusLabel}>{status.charAt(0).toUpperCase() + status.slice(1)} Cases</Text>
                  <Text style={[styles.statusCount, { color: cfg.color }]}>{count} case{count !== 1 ? 's' : ''}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={cfg.color} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Recent Cases Preview ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent Cases</Text>
            <TouchableOpacity onPress={() => handleStatusPress('pending')}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {cases.pending.length === 0 && cases.accepted.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="briefcase-outline" size={38} color="#CBD5E1" />
              <Text style={styles.emptyStateText}>No cases assigned yet.</Text>
              <Text style={styles.emptyStateSubText}>Cases from users will appear here once assigned.</Text>
            </View>
          ) : (
            [...cases.pending.slice(0, 2), ...cases.accepted.slice(0, 1)].map((item) => (
              <CaseCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(lawyer)/cases/detail/${item.id}`)}
              />
            ))
          )}
        </View>

        {/* ── Consultation Fee Card ── */}
        {lawyerInfo && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Listing</Text>
            <View style={styles.feeCard}>
              <View style={styles.feeRow}>
                <MaterialCommunityIcons name="currency-inr" size={18} color={COLORS.primary} />
                <View style={styles.feeInfo}>
                  <Text style={styles.feeLabel}>Consultation Fee</Text>
                  <Text style={styles.feeValue}>{displayFee}</Text>
                </View>
              </View>
              <View style={[styles.feeRow, { marginTop: 10 }]}>
                <MaterialCommunityIcons name="bank" size={18} color={COLORS.primary} />
                <View style={styles.feeInfo}>
                  <Text style={styles.feeLabel}>Court of Practice</Text>
                  <Text style={styles.feeValue}>{displayCourt}</Text>
                </View>
              </View>
              <View style={[styles.feeRow, { marginTop: 10 }]}>
                <MaterialCommunityIcons name="map-marker-outline" size={18} color={COLORS.primary} />
                <View style={styles.feeInfo}>
                  <Text style={styles.feeLabel}>Location</Text>
                  <Text style={styles.feeValue}>{lawyerInfo.location}</Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ─── Sidebar Modal ─────────────────────────────────────────────────── */}
      <Modal visible={sidebarVisible} transparent animationType="none" onRequestClose={closeSidebar}>
        <View style={styles.overlay}>
          {/* Backdrop */}
          <Pressable style={styles.backdrop} onPress={closeSidebar} />

          {/* Drawer */}
          <Animated.View style={[styles.sidebar, { transform: [{ translateX: slideAnim }] }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Sidebar Header */}
              <LinearGradient colors={GRADIENTS.primary as any} style={styles.sidebarHeader}>
                <TouchableOpacity style={styles.sidebarCloseBtn} onPress={closeSidebar}>
                  <MaterialCommunityIcons name="close" size={22} color={COLORS.white} />
                </TouchableOpacity>
                <View style={styles.sidebarAvatar}>
                  <MaterialCommunityIcons name="account-tie" size={52} color={COLORS.white} />
                </View>
                <Text style={styles.sidebarName}>{displayName}</Text>
                <Text style={styles.sidebarBar}>{displayBarId}</Text>
                <View style={styles.sidebarRatingRow}>
                  <MaterialCommunityIcons name="check-decagram" size={15} color="#fff" />
                  <Text style={styles.sidebarRating}>Verified Advocate</Text>
                </View>
              </LinearGradient>

              {/* Lawyer Info Sections */}
              <View style={styles.sidebarBody}>

                <View style={styles.sidebarGroup}>
                  <Text style={styles.sidebarGroupTitle}>Specialization</Text>
                  <View style={styles.sidebarRow}>
                    <MaterialCommunityIcons name="gavel" size={18} color={COLORS.primary} />
                    <Text style={styles.sidebarValue}>{displaySpec || '—'}</Text>
                  </View>
                </View>

                <View style={styles.sidebarGroup}>
                  <Text style={styles.sidebarGroupTitle}>Experience</Text>
                  <View style={styles.sidebarRow}>
                    <MaterialCommunityIcons name="briefcase" size={18} color={COLORS.primary} />
                    <Text style={styles.sidebarValue}>{displayExp}</Text>
                  </View>
                </View>

                <View style={styles.sidebarGroup}>
                  <Text style={styles.sidebarGroupTitle}>Court of Practice</Text>
                  <View style={styles.sidebarRow}>
                    <MaterialCommunityIcons name="bank" size={18} color={COLORS.primary} />
                    <Text style={styles.sidebarValue}>{displayCourt}</Text>
                  </View>
                </View>

                <View style={styles.sidebarGroup}>
                  <Text style={styles.sidebarGroupTitle}>Contact</Text>
                  <View style={styles.sidebarRow}>
                    <MaterialCommunityIcons name="phone" size={18} color={COLORS.primary} />
                    <Text style={styles.sidebarValue}>{displayPhone}</Text>
                  </View>
                  <View style={[styles.sidebarRow, { marginTop: 6 }]}>
                    <MaterialCommunityIcons name="email" size={18} color={COLORS.primary} />
                    <Text style={styles.sidebarValue}>{displayEmail}</Text>
                  </View>
                </View>

                <View style={styles.sidebarGroup}>
                  <Text style={styles.sidebarGroupTitle}>About</Text>
                  <Text style={styles.sidebarBio}>{displayBio}</Text>
                </View>

                <View style={styles.sidebarStatsRow}>
                  <View style={styles.sidebarStat}>
                    <Text style={styles.sidebarStatVal}>{totalCases}</Text>
                    <Text style={styles.sidebarStatLbl}>Cases</Text>
                  </View>
                  <View style={styles.sidebarStat}>
                    <Text style={styles.sidebarStatVal}>{cases.accepted.length}</Text>
                    <Text style={styles.sidebarStatLbl}>Accepted</Text>
                  </View>
                  <View style={styles.sidebarStat}>
                    <Text style={styles.sidebarStatVal}>{displayExp}</Text>
                    <Text style={styles.sidebarStatLbl}>Experience</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.sidebarEditBtn}
                  onPress={() => { closeSidebar(); setTimeout(() => router.push('/(modals)/edit-lawyer-profile'), 250); }}
                >
                  <MaterialCommunityIcons name="pencil" size={16} color={COLORS.white} />
                  <Text style={styles.sidebarEditText}>Edit Profile</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollView: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  menuBtn: { padding: 4 },
  headerCenter: { flex: 1, marginLeft: 12 },
  headerGreeting: { fontSize: 17, fontWeight: '700', color: '#1E293B' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 1 },
  profileBtn: { marginLeft: 12, position: 'relative' },
  profileGradient: {
    width: 42, height: 42, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center',
  },
  onlineDot: {
    position: 'absolute', bottom: 1, right: 1,
    width: 11, height: 11, borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2, borderColor: COLORS.white,
  },

  // Banner
  banner: {
    margin: 16,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  bannerLeft: { flex: 1 },
  bannerGreeting: { fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  bannerName: { fontSize: 20, fontWeight: '700', color: COLORS.white, marginTop: 2 },
  bannerMeta: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  bannerRight: { justifyContent: 'center', alignItems: 'flex-end', paddingLeft: 8 },
  bannerIcon: { opacity: 0.9 },

  // Stats
  statsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.white,
    marginHorizontal: 16, borderRadius: 14,
    paddingVertical: 14, paddingHorizontal: 10,
    marginBottom: 4,
    ...SHADOWS.small,
  },
  statsDivider: { width: 1, height: 36, backgroundColor: '#E2E8F0' },
  statBadge: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  statLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },

  // Section
  section: { marginTop: 16, paddingHorizontal: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  seeAll: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },

  // Status banners
  statusBanner: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12, borderWidth: 1.5,
    padding: 14, marginBottom: 10,
    ...SHADOWS.small,
  },
  statusIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  statusContent: { flex: 1 },
  statusLabel: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  statusCount: { fontSize: 13, fontWeight: '700', marginTop: 2 },

  // Case cards
  caseCard: {
    flexDirection: 'row', backgroundColor: COLORS.white,
    borderRadius: 12, marginBottom: 12, overflow: 'hidden',
    ...SHADOWS.small,
  },
  caseCardAccent: { width: 4 },
  caseCardBody: { flex: 1, padding: 12 },
  caseCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  caseTypeBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  caseTypeText: { fontSize: 11, fontWeight: '600', marginLeft: 4 },
  caseDate: { fontSize: 11, color: '#94A3B8' },
  caseTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 3 },
  caseClient: { fontSize: 12, color: '#64748B', marginBottom: 5 },
  caseDesc: { fontSize: 13, color: '#475569', lineHeight: 18, marginBottom: 8 },
  caseFooterRow: { flexDirection: 'row', alignItems: 'center' },
  urgencyDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  urgencyText: { fontSize: 12, color: '#64748B' },

  // Fee card
  feeCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12, padding: 16,
    ...SHADOWS.small,
  },
  feeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  feeInfo: { flex: 1 },
  feeLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  feeValue: { fontSize: 14, fontWeight: '600', color: '#1E293B', marginTop: 1 },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 6 },
  emptyStateText: { fontSize: 15, fontWeight: '600', color: '#94A3B8' },
  emptyStateSubText: { fontSize: 13, color: '#CBD5E1', textAlign: 'center' },

  // Sidebar
  overlay: { flex: 1, flexDirection: 'row' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sidebar: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: SIDEBAR_WIDTH,
    backgroundColor: COLORS.white,
    shadowColor: '#000', shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.2, shadowRadius: 12,
    elevation: 12,
  },
  sidebarHeader: {
    paddingTop: 40, paddingBottom: 28, paddingHorizontal: 20,
    alignItems: 'center',
  },
  sidebarCloseBtn: {
    position: 'absolute', top: 14, right: 14,
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 16, padding: 4,
  },
  sidebarAvatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  sidebarName: { fontSize: 18, fontWeight: '800', color: COLORS.white, textAlign: 'center' },
  sidebarBar: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 4, textAlign: 'center' },
  sidebarRatingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 },
  sidebarRating: { fontSize: 13, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },

  sidebarBody: { padding: 16 },
  sidebarGroup: { marginBottom: 16 },
  sidebarGroupTitle: { fontSize: 11, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  sidebarRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sidebarValue: { fontSize: 14, color: '#334155', fontWeight: '500', flex: 1 },
  sidebarBio: { fontSize: 13, color: '#475569', lineHeight: 20 },

  sidebarStatsRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 16, marginTop: 8 },
  sidebarStat: { flex: 1, alignItems: 'center' },
  sidebarStatVal: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  sidebarStatLbl: { fontSize: 11, color: '#64748B', marginTop: 2 },

  sidebarEditBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primary, borderRadius: 12,
    paddingVertical: 13, marginTop: 20, gap: 8,
  },
  sidebarEditText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
});

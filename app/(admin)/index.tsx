/**
 * Admin Dashboard — Nepal Legal Adviser
 * Access: Clerk publicMetadata.role === 'admin'
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  Linking,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { supabase } from '../../utils/supabase';

// ── Types ──────────────────────────────────────────────────────────────────────

interface SupabaseApplication {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  bar_council_id: string;
  experience_years: number;
  consultation_fee: string;
  specialization: string;
  court_of_practice: string | null;
  bio: string | null;
  doc_bar_cert_url: string;
  doc_citizenship_url: string;
  doc_degree_url: string;
  status: 'pending' | 'approved' | 'declined';
  applied_at: string;
  clerk_user_id: string;
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface PlatformUser {
  id: string;
  clerk_user_id: string;
  email: string;
  full_name: string;
  joined_at: string;
  consultation_count: number;
  status: 'active' | 'suspended';
}

interface ApprovedLawyer {
  id: string;
  full_name: string;
  specialization: string;
  location: string;
  experience_years: number;
  consultation_fee: string;
  status: 'active' | 'suspended';
  clerk_user_id: string;
  applied_at: string;
}

// ── Local types ───────────────────────────────────────────────────────────────
type Tab = 'overview' | 'applications' | 'users' | 'lawyers';
type AppStatus = 'pending' | 'approved' | 'declined';

// ── Stat Card ──────────────────────────────────────────────────────────────────
function StatCard({ icon, value, label, color }: { icon: string; value: string | number; label: string; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={[statStyles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[statStyles.iconWrap, { backgroundColor: `${color}18` }]}>
        <MaterialCommunityIcons name={icon as any} size={24} color={color} />
      </View>
      <Text style={[statStyles.value, { color: colors.text }]}>{value}</Text>
      <Text style={[statStyles.label, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}
const statStyles = StyleSheet.create({
  card: {
    flex: 1, borderRadius: 14, borderWidth: 1,
    padding: 14, alignItems: 'center', margin: 5,
    ...SHADOWS.small,
  },
  iconWrap: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  value: { fontSize: 22, fontWeight: '800', marginBottom: 2 },
  label: { fontSize: 11, textAlign: 'center' },
});

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const router  = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const isAdmin = user?.publicMetadata?.role === 'admin';

  // Dashboard state
  const [activeTab, setActiveTab]             = useState<Tab>('overview');
  const [appFilter, setAppFilter]             = useState<AppStatus | 'all'>('all');
  const [applications, setApplications]       = useState<SupabaseApplication[]>([]);
  const [appsLoading, setAppsLoading]         = useState(false);
  const [appsRefreshing, setAppsRefreshing]   = useState(false);
  const [users, setUsers]                     = useState<PlatformUser[]>([]);
  const [usersLoading, setUsersLoading]       = useState(false);
  const [lawyers, setLawyers]                 = useState<ApprovedLawyer[]>([]);
  const [lawyersLoading, setLawyersLoading]   = useState(false);
  const [selectedItem, setSelectedItem]       = useState<SupabaseApplication | null>(null);
  const [detailModalVisible, setDetailModal]  = useState(false);

  // ── Fetch applications from Supabase ────────────────────────────────────────
  const fetchApplications = useCallback(async (refreshing = false) => {
    if (refreshing) setAppsRefreshing(true);
    else setAppsLoading(true);

    const { data, error } = await supabase
      .from('lawyer_applications')
      .select('*')
      .order('applied_at', { ascending: false });

    if (error) {
      console.warn('[Admin] Could not fetch applications:', error.message);
    } else {
      setApplications((data ?? []) as SupabaseApplication[]);
    }

    if (refreshing) setAppsRefreshing(false);
    else setAppsLoading(false);
  }, []);

  // ── Fetch users from Supabase ───────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    const { data, error } = await supabase
      .from('platform_users')
      .select('*')
      .order('joined_at', { ascending: false });
    if (error) {
      console.warn('[Admin] Could not fetch users:', error.message);
    } else {
      setUsers((data ?? []) as PlatformUser[]);
    }
    setUsersLoading(false);
  }, []);

  // ── Fetch approved lawyers from Supabase ────────────────────────────────────
  const fetchLawyers = useCallback(async () => {
    setLawyersLoading(true);
    const { data, error } = await supabase
      .from('lawyer_applications')
      .select('id, full_name, specialization, location, experience_years, consultation_fee, clerk_user_id, applied_at')
      .eq('status', 'approved')
      .order('applied_at', { ascending: false });
    if (error) {
      console.warn('[Admin] Could not fetch lawyers:', error.message);
    } else {
      const mapped = (data ?? []).map((r: any) => ({
        ...r,
        status: 'active' as const,
      }));
      setLawyers(mapped as ApprovedLawyer[]);
    }
    setLawyersLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchApplications();
      fetchUsers();
      fetchLawyers();
    }
  }, [isAdmin, fetchApplications, fetchUsers, fetchLawyers]);

  // ── Role gate ────────────────────────────────────────────────────────────────
  if (!isAdmin) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
        <Stack.Screen options={{ headerShown: false }} />
        <MaterialCommunityIcons name="shield-off" size={52} color="#EF4444" />
        <Text style={{ fontSize: 18, fontWeight: '700', marginTop: 16, color: '#EF4444' }}>
          Access Denied
        </Text>
        <Text style={{ color: '#64748B', marginTop: 8, textAlign: 'center', paddingHorizontal: 32 }}>
          You do not have admin privileges.
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          style={{ marginTop: 24, backgroundColor: '#1E3A8A', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>Go Home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── Application actions (write to Supabase) ────────────────────────────────
  const handleApprove = async (appId: string) => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

    // 1. Update application status
    const { error: appError } = await supabase
      .from('lawyer_applications')
      .update({ status: 'approved', reviewed_at: new Date().toISOString() })
      .eq('id', appId).select('id').single();

    if (appError) {
      Alert.alert('Error', `Could not approve: ${appError.message}`);
      return;
    }

    // 2a. Try to UPDATE existing platform_users row (most common — user already signed in)
    const { data: existingRows, error: lookupError } = await supabase
      .from('platform_users')
      .select('id')
      .eq('clerk_user_id', app.clerk_user_id)
      .limit(1);

    const incomplete = () => {
      fetchApplications();
      fetchLawyers();
      Alert.alert('Approval incomplete', 'The application was approved but the account role could not be confirmed. Check the account before continuing.');
    };
    if (lookupError) return incomplete();
    if (existingRows && existingRows.length > 0) {
      // Row exists — just update the role
      const { error: updateErr } = await supabase
        .from('platform_users')
        .update({ role: 'lawyer', status: 'active' })
        .eq('clerk_user_id', app.clerk_user_id).select('id').single();
      if (updateErr) return incomplete();
    } else {
      // 2b. Row doesn't exist yet — insert fresh
      const { error: insertErr } = await supabase
        .from('platform_users')
        .insert({
          clerk_user_id: app.clerk_user_id,
          email:         app.email,
          full_name:     app.full_name,
          role:          'lawyer',
          status:        'active',
          joined_at:     new Date().toISOString(),
        });
      if (insertErr) return incomplete();
    }

    setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: 'approved' } : a));
    fetchLawyers();
    setDetailModal(false);
    Alert.alert('✅ Approved', 'The lawyer has been approved and will appear in the Lawyers tab and public list.');
  };

  const handleDecline = async (appId: string) => {
    const { error } = await supabase
      .from('lawyer_applications')
      .update({ status: 'declined', reviewed_at: new Date().toISOString() })
      .eq('id', appId).select('id').single();

    if (error) {
      Alert.alert('Error', `Could not decline: ${error.message}`);
      return;
    }
    setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: 'declined' } : a));
    setDetailModal(false);
    Alert.alert('❌ Declined', 'The lawyer application has been declined.');
  };

  // ── User actions ────────────────────────────────────────────────────────────
  const handleUserAction = async (userId: string, action: 'suspend' | 'activate' | 'delete') => {
    if (action === 'delete') {
      Alert.alert('Remove platform record', 'This removes the platform record only. It does not delete the Clerk login.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive', onPress: async () => {
            const { error } = await supabase.from('platform_users').delete().eq('id', userId).select('id').single();
            if (error) return Alert.alert('Change not saved', 'Please reload and retry.');
            setUsers(prev => prev.filter(u => u.id !== userId));
          },
        },
      ]);
    } else {
      const newStatus = action === 'suspend' ? 'suspended' : 'active';
      const { error } = await supabase.from('platform_users').update({ status: newStatus }).eq('id', userId).select('id').single();
      if (error) return Alert.alert('Change not saved', 'Please reload and retry.');
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: newStatus } : u));
    }
  };

  const handleLawyerAction = async (lawyerId: string, action: 'suspend' | 'activate' | 'revoke') => {
    if (action === 'revoke') {
      Alert.alert('Revoke Verification', "Move this listing to pending? This does not reset the account role.", [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke', style: 'destructive', onPress: async () => {
            const { error } = await supabase.from('lawyer_applications').update({ status: 'pending' }).eq('id', lawyerId).select('id').single();
            if (error) return Alert.alert('Change not saved', 'Please reload and retry.');
            fetchLawyers();
            fetchApplications();
          },
        },
      ]);
    } else {
      Alert.alert('Unavailable', 'Lawyer suspension and reactivation are not connected yet.');
    }
  };

  const pendingCount  = applications.filter(a => a.status === 'pending').length;
  const filteredApps  = appFilter === 'all' ? applications : applications.filter(a => a.status === appFilter);
  const totalUsers    = users.length;
  const totalLawyers  = lawyers.length;

  const STATUS_COLOR: Record<string, string> = {
    pending:   '#F59E0B',
    approved:  '#10B981',
    declined:  '#EF4444',
    active:    '#10B981',
    suspended: '#EF4444',
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── Top Header ────────────────────────────────────────────────────── */}
      <LinearGradient colors={GRADIENTS.primary as any} style={styles.topHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.topHeaderTitle}>Admin Dashboard</Text>
          <Text style={styles.topHeaderSub}>Nepal Legal Adviser</Text>
        </View>
        {pendingCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{pendingCount} pending</Text>
          </View>
        )}
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={{ marginLeft: 8 }}>
          <MaterialCommunityIcons name="logout" size={22} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>
      </LinearGradient>

      {/* ── Pull-to-refresh loader ────────────────────────────────────────── */}
      {appsLoading && activeTab === 'applications' && (
        <View style={{ paddingVertical: 8, alignItems: 'center' }}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      )}

      {/* ── Tab Bar ───────────────────────────────────────────────────────── */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {([
          { key: 'overview',      icon: 'view-dashboard', label: 'Overview' },
          { key: 'applications',  icon: 'account-clock',  label: 'Applications' },
          { key: 'users',         icon: 'account-group',  label: 'Users' },
          { key: 'lawyers',       icon: 'account-tie',    label: 'Lawyers' },
        ] as { key: Tab; icon: string; label: string }[]).map(t => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabItem, activeTab === t.key && styles.tabItemActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <MaterialCommunityIcons
              name={t.icon as any}
              size={20}
              color={activeTab === t.key ? COLORS.primary : colors.textMuted}
            />
            <Text style={[styles.tabLabel, { color: activeTab === t.key ? COLORS.primary : colors.textMuted }]}>
              {t.label}
            </Text>
            {t.key === 'applications' && pendingCount > 0 && (
              <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{pendingCount}</Text></View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          activeTab === 'applications'
            ? <RefreshControl refreshing={appsRefreshing} onRefresh={() => fetchApplications(true)} colors={[COLORS.primary]} />
            : undefined
        }
      >

        {/* ══ OVERVIEW TAB ══════════════════════════════════════════════════ */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Platform Overview</Text>
            <View style={styles.statsGrid}>
              <StatCard icon="account-group"       value={totalUsers}    label="Total Users"   color="#3B82F6" />
              <StatCard icon="account-tie"          value={totalLawyers}  label="Lawyers"       color="#10B981" />
              <StatCard icon="account-clock"        value={pendingCount}  label="Pending Apps"  color="#F59E0B" />
              <StatCard icon="chat-processing"      value={applications.length} label="Total Apps"  color="#8B5CF6" />
            </View>
            <View style={styles.statsGrid}>
              <StatCard icon="check-circle-outline" value={applications.filter(a => a.status === 'approved').length} label="Approved" color="#10B981" />
              <StatCard icon="close-circle-outline" value={applications.filter(a => a.status === 'declined').length} label="Declined"  color="#EF4444" />
              <StatCard icon="account-cancel"       value={users.filter(u => u.status === 'suspended').length} label="Suspended" color="#EF4444" />
              <StatCard icon="check-decagram"       value={totalLawyers} label="Verified Lawyers" color="#10B981" />
            </View>

            {/* Recent Applications */}
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 16 }]}>Recent Applications</Text>
            {applications.filter(a => a.status === 'pending').slice(0, 3).map(app => (
              <TouchableOpacity
                key={app.id}
                style={[styles.appRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => { setSelectedItem(app); setDetailModal(true); }}
                activeOpacity={0.8}
              >
                <View style={[styles.appAvatar, { backgroundColor: `${COLORS.primary}20` }]}>
                  <MaterialCommunityIcons name="account-tie" size={22} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.appName, { color: colors.text }]}>{app.full_name}</Text>
                  <Text style={[styles.appMeta, { color: colors.textMuted }]}>{app.specialization} · {app.location}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[app.status]}22` }]}>
                  <Text style={[styles.statusBadgeText, { color: STATUS_COLOR[app.status] }]}>{app.status}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ══ APPLICATIONS TAB ══════════════════════════════════════════════ */}
        {activeTab === 'applications' && (
          <View style={styles.tabContent}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Lawyer Applications</Text>

            {/* Filter chips */}
            <View style={styles.filterRow}>
              {(['all', 'pending', 'approved', 'declined'] as const).map(f => (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, appFilter === f && styles.filterChipActive, { borderColor: appFilter === f ? COLORS.primary : colors.border }]}
                  onPress={() => setAppFilter(f)}
                >
                  <Text style={[styles.filterChipText, { color: appFilter === f ? COLORS.primary : colors.textSecond }]}>
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {filteredApps.map(app => (
              <TouchableOpacity
                key={app.id}
                style={[styles.appRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => { setSelectedItem(app); setDetailModal(true); }}
                activeOpacity={0.8}
              >
                <View style={[styles.appAvatar, { backgroundColor: `${COLORS.primary}20` }]}>
                  <MaterialCommunityIcons name="account-tie" size={22} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.appName, { color: colors.text }]}>{app.full_name}</Text>
                  <Text style={[styles.appMeta, { color: colors.textMuted }]}>{app.specialization} · {app.location}</Text>
                  <Text style={[styles.appDate, { color: colors.textMuted }]}>Applied: {app.applied_at?.slice(0, 10)}</Text>
                </View>
                <View>
                  <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[app.status]}22` }]}>
                    <Text style={[styles.statusBadgeText, { color: STATUS_COLOR[app.status] }]}>{app.status}</Text>
                  </View>
                  {app.status === 'pending' && (
                    <View style={styles.actionRow}>
                      <TouchableOpacity style={styles.approveBtn} onPress={() => handleApprove(app.id)}>
                        <MaterialCommunityIcons name="check" size={14} color="#fff" />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.declineBtn} onPress={() => handleDecline(app.id)}>
                        <MaterialCommunityIcons name="close" size={14} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ══ USERS TAB ════════════════════════════════════════════════════ */}
        {activeTab === 'users' && (
          <View style={styles.tabContent}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>User Management ({totalUsers})</Text>
            {usersLoading ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
            ) : totalUsers === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                No users registered yet. Users appear here automatically when they sign up.
              </Text>
            ) : null}
            {users.map(u => (
              <View
                key={u.id}
                style={[styles.userRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={[styles.appAvatar, { backgroundColor: `${COLORS.primary}20` }]}>
                  <MaterialCommunityIcons name="account" size={22} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.appName, { color: colors.text }]}>{u.full_name}</Text>
                  <Text style={[styles.appMeta, { color: colors.textMuted }]}>{u.email}</Text>
                  <Text style={[styles.appDate, { color: colors.textMuted }]}>
                    Joined {u.joined_at?.slice(0, 10)} · {u.consultation_count ?? 0} consultations
                  </Text>
                </View>
                <View style={styles.userActions}>
                  <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[u.status]}22`, marginBottom: 6 }]}>
                    <Text style={[styles.statusBadgeText, { color: STATUS_COLOR[u.status] }]}>{u.status}</Text>
                  </View>
                  <View style={styles.actionRow}>
                    {u.status === 'active' ? (
                      <TouchableOpacity
                        style={[styles.iconActionBtn, { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' }]}
                        onPress={() => handleUserAction(u.id, 'suspend')}
                      >
                        <MaterialCommunityIcons name="account-off" size={14} color="#F59E0B" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.iconActionBtn, { backgroundColor: '#10B98122', borderColor: '#10B981' }]}
                        onPress={() => handleUserAction(u.id, 'activate')}
                      >
                        <MaterialCommunityIcons name="account-check" size={14} color="#10B981" />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.iconActionBtn, { backgroundColor: '#EF444422', borderColor: '#EF4444' }]}
                      onPress={() => handleUserAction(u.id, 'delete')}
                    >
                      <MaterialCommunityIcons name="delete" size={14} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ══ LAWYERS TAB ══════════════════════════════════════════════════ */}
        {activeTab === 'lawyers' && (
          <View style={styles.tabContent}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Lawyer Management ({totalLawyers})</Text>
            {lawyersLoading ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
            ) : totalLawyers === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                No approved lawyers yet. Approve applications in the Applications tab to add lawyers here.
              </Text>
            ) : null}
            {lawyers.map(l => (
              <View
                key={l.id}
                style={[styles.userRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={[styles.appAvatar, { backgroundColor: `${COLORS.primary}20` }]}>
                  <MaterialCommunityIcons name="account-tie" size={22} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.appName, { color: colors.text }]}>{l.full_name}</Text>
                    <MaterialCommunityIcons name="check-decagram" size={14} color="#10B981" />
                  </View>
                  <Text style={[styles.appMeta, { color: colors.textMuted }]}>{l.specialization} · {l.location}</Text>
                  <Text style={[styles.appDate, { color: colors.textMuted }]}>
                    {l.experience_years} yrs exp · {l.consultation_fee}
                  </Text>
                </View>
                <View style={styles.userActions}>
                  <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[l.status]}22`, marginBottom: 6 }]}>
                    <Text style={[styles.statusBadgeText, { color: STATUS_COLOR[l.status] }]}>{l.status}</Text>
                  </View>
                  <View style={styles.actionRow}>
                    {l.status === 'active' ? (
                      <TouchableOpacity
                        style={[styles.iconActionBtn, { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' }]}
                        onPress={() => handleLawyerAction(l.id, 'suspend')}
                      >
                        <MaterialCommunityIcons name="account-off" size={14} color="#F59E0B" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.iconActionBtn, { backgroundColor: '#10B98122', borderColor: '#10B981' }]}
                        onPress={() => handleLawyerAction(l.id, 'activate')}
                      >
                        <MaterialCommunityIcons name="account-check" size={14} color="#10B981" />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.iconActionBtn, { backgroundColor: '#EF444422', borderColor: '#EF4444' }]}
                      onPress={() => handleLawyerAction(l.id, 'revoke')}
                    >
                      <MaterialCommunityIcons name="shield-remove" size={14} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

      </ScrollView>

      {/* ── Application Detail Modal ────────────────────────────────────── */}
      <Modal
        visible={detailModalVisible && !!selectedItem}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailModal(false)}
      >
        {selectedItem && (
          <View style={styles.modalOverlay}>
            <ScrollView style={[styles.detailModal, { backgroundColor: colors.surface }]} showsVerticalScrollIndicator={false}>
              <LinearGradient colors={GRADIENTS.primary as any} style={styles.detailHeader}>
                <MaterialCommunityIcons name="account-tie" size={36} color="#fff" />
                <Text style={styles.detailName}>{selectedItem.full_name}</Text>
                <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[selectedItem.status]}33`, marginTop: 6 }]}>
                  <Text style={[styles.statusBadgeText, { color: '#fff' }]}>{selectedItem.status?.toUpperCase()}</Text>
                </View>
              </LinearGradient>

              <View style={styles.detailBody}>
                {/* Info rows */}
                {[
                  { label: 'Email',           value: selectedItem.email },
                  { label: 'Phone',           value: selectedItem.phone },
                  { label: 'Specialization',  value: selectedItem.specialization },
                  { label: 'Location',        value: selectedItem.location },
                  { label: 'Bar Council ID',  value: selectedItem.bar_council_id },
                  { label: 'Experience',      value: `${selectedItem.experience_years} years` },
                  { label: 'Consultation Fee',value: selectedItem.consultation_fee },
                  { label: 'Court',           value: selectedItem.court_of_practice ?? '—' },
                  { label: 'Applied On',      value: selectedItem.applied_at?.slice(0, 10) },
                ].map(row => (
                  <View key={row.label} style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{row.label}</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{row.value}</Text>
                  </View>
                ))}

                {/* Bio */}
                {selectedItem.bio ? (
                  <View style={[styles.detailRow, { borderBottomColor: colors.border, flexDirection: 'column', gap: 4 }]}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Bio</Text>
                    <Text style={[{ color: colors.text, fontSize: 13, lineHeight: 18 }]}>{selectedItem.bio}</Text>
                  </View>
                ) : null}

                {/* Documents */}
                <Text style={[styles.detailLabel, { color: colors.textMuted, marginTop: 14, marginBottom: 8 }]}>SUBMITTED DOCUMENTS</Text>
                {[
                  { label: 'Bar Council Certificate', url: selectedItem.doc_bar_cert_url },
                  { label: 'Citizenship ID',          url: selectedItem.doc_citizenship_url },
                  { label: 'Law Degree',              url: selectedItem.doc_degree_url },
                ].map(doc => (
                  <TouchableOpacity
                    key={doc.label}
                    style={[
                      styles.docLinkRow,
                      { backgroundColor: doc.url ? `${COLORS.primary}10` : `${colors.border}50`,
                        borderColor: doc.url ? COLORS.primary : colors.border },
                    ]}
                    onPress={() => doc.url ? Linking.openURL(doc.url) : Alert.alert('No file', 'This document was not uploaded.')}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name={doc.url ? 'file-check' : 'file-alert'}
                      size={18}
                      color={doc.url ? COLORS.primary : colors.textMuted}
                    />
                    <Text style={[styles.docLinkLabel, { color: doc.url ? COLORS.primary : colors.textMuted }]}>
                      {doc.label}
                    </Text>
                    <MaterialCommunityIcons
                      name={doc.url ? 'open-in-new' : 'close-circle-outline'}
                      size={14}
                      color={doc.url ? COLORS.primary : colors.textMuted}
                    />
                  </TouchableOpacity>
                ))}

                {selectedItem.status === 'pending' && (
                  <View style={styles.detailActions}>
                    <TouchableOpacity
                      style={[styles.detailBtn, styles.approveFullBtn]}
                      onPress={() => handleApprove(selectedItem.id)}
                    >
                      <MaterialCommunityIcons name="check-circle" size={18} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.detailBtnText}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.detailBtn, styles.declineFullBtn]}
                      onPress={() => handleDecline(selectedItem.id)}
                    >
                      <MaterialCommunityIcons name="close-circle" size={18} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.detailBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.closeBtn, { borderColor: colors.border }]}
                  onPress={() => setDetailModal(false)}
                >
                  <Text style={[styles.closeBtnText, { color: colors.textSecond }]}>Close</Text>
                </TouchableOpacity>

                <View style={{ height: 20 }} />
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  emptyText: { fontSize: 14, textAlign: 'center', marginTop: 24, paddingHorizontal: 16, lineHeight: 22 },

  // PIN gate
  pinGate: { flex: 1 },
  pinHeader: {
    alignItems: 'center', paddingTop: 60, paddingBottom: 48,
    paddingHorizontal: 24, gap: 8,
  },
  pinHeaderTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  pinHeaderSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  pinBody: { flex: 1, padding: 24, alignItems: 'center' },
  pinLabel: { fontSize: 16, fontWeight: '600', marginBottom: 14 },
  pinInputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1.5,
    paddingHorizontal: 16, height: 52, marginBottom: 20,
    width: '100%',
  },
  pinInput: { flex: 1, fontSize: 22, letterSpacing: 8, textAlign: 'center' },
  pinBtn: {
    backgroundColor: COLORS.primary, borderRadius: 12,
    height: 52, justifyContent: 'center', alignItems: 'center',
    width: '100%', ...SHADOWS.small,
  },
  pinBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  pinBack: { fontSize: 14, marginTop: 4 },

  // Header
  topHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  topHeaderTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  topHeaderSub:   { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  badge: {
    backgroundColor: '#F59E0B', borderRadius: 10,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  // Tabs
  tabBar: {
    flexDirection: 'row', borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1, alignItems: 'center', paddingVertical: 10, position: 'relative',
  },
  tabItemActive: {
    borderBottomWidth: 2, borderBottomColor: COLORS.primary,
  },
  tabLabel: { fontSize: 10, marginTop: 3, fontWeight: '600' },
  tabBadge: {
    position: 'absolute', top: 4, right: 4,
    backgroundColor: '#EF4444', borderRadius: 7,
    width: 14, height: 14, justifyContent: 'center', alignItems: 'center',
  },
  tabBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },

  tabContent: { padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },

  statsGrid: { flexDirection: 'row', marginHorizontal: -5, marginBottom: 2 },

  // Application / User rows
  appRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1,
    padding: 12, marginBottom: 10, gap: 12,
    ...SHADOWS.small,
  },
  userRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1,
    padding: 12, marginBottom: 10, gap: 12,
    ...SHADOWS.small,
  },
  appAvatar: {
    width: 44, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  appName: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  appMeta: { fontSize: 12, marginBottom: 1 },
  appDate: { fontSize: 11 },

  statusBadge: {
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start',
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  actionRow: { flexDirection: 'row', gap: 5, marginTop: 4 },
  approveBtn: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#10B981',
    justifyContent: 'center', alignItems: 'center',
  },
  declineBtn: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: '#EF4444',
    justifyContent: 'center', alignItems: 'center',
  },

  userActions: { alignItems: 'flex-end' },
  iconActionBtn: {
    width: 28, height: 28, borderRadius: 8, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },

  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  filterChip: {
    borderRadius: 16, borderWidth: 1.5,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  filterChipActive: { backgroundColor: `${COLORS.primary}10` },
  filterChipText: { fontSize: 13, fontWeight: '600' },

  // Detail Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end',
  },
  detailModal: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden',
  },
  detailHeader: {
    alignItems: 'center', paddingVertical: 28, gap: 4,
  },
  detailName: { color: '#fff', fontSize: 18, fontWeight: '800' },
  detailBody: { padding: 20 },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 12, borderBottomWidth: 1,
  },
  detailLabel: { fontSize: 13 },
  detailValue: { fontSize: 13, fontWeight: '600' },
  detailActions: { flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 12 },
  detailBtn: {
    flex: 1, height: 46, borderRadius: 12,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
  },
  approveFullBtn: { backgroundColor: '#10B981' },
  declineFullBtn: { backgroundColor: '#EF4444' },
  detailBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  closeBtn: {
    height: 44, borderRadius: 12, borderWidth: 1.5,
    justifyContent: 'center', alignItems: 'center',
  },
  closeBtnText: { fontSize: 14, fontWeight: '600' },

  // Document link rows in detail modal
  docLinkRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 10, borderWidth: 1.5,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8,
  },
  docLinkLabel: { flex: 1, fontSize: 13, fontWeight: '600' },
});

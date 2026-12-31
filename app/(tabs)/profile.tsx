import { localMode } from '../../utils/development';
import { demo } from '../../utils/demoHistory';
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Image,
  Alert,
} from 'react-native';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useSignOut } from '../../utils/useSignOut';
import { useTheme } from '../../utils/ThemeContext';
import { useRole } from '../../utils/RoleContext';
import { supabase } from '../../utils/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

type MenuItemProps = {
  icon: string;
  label: string;
  sublabel?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  danger?: boolean;
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function MenuItem({ icon, label, sublabel, onPress, rightElement, danger }: MenuItemProps) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={styles.menuItem}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.menuIconWrap, { backgroundColor: danger ? colors.dangerBg : colors.iconBg }]}>
        <MaterialCommunityIcons
          name={icon as any}
          size={20}
          color={danger ? '#DC2626' : COLORS.primary}
        />
      </View>
      <View style={styles.menuLabelWrap}>
        <Text style={[styles.menuText, { color: danger ? '#DC2626' : colors.text }]}>{label}</Text>
        {sublabel ? <Text style={[styles.menuSub, { color: colors.textMuted }]}>{sublabel}</Text> : null}
      </View>
      {rightElement ?? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={danger ? '#DC2626' : colors.textMuted}
        />
      )}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useUser();
  const handleSignOut = useSignOut();
  const { isDark, toggleTheme, colors } = useTheme();

  const [application, setApplication] = useState('');
  const [savedCount, setSavedCount] = useState<number>(0);
  const [consultationCount, setConsultationCount] = useState<number>(0);
  const [caseCount, setCaseCount] = useState<number>(0);
  // Breakdown of lawyer cases by status
  const [caseCounts, setCaseCounts] = useState({ pending: 0, accepted: 0, closed: 0 });

  // Lawyer application info (loaded only when role === 'lawyer')
  const [lawyerInfo, setLawyerInfo] = useState<{
    bar_council_id: string;
    specialization: string;
    experience_years: number;
    consultation_fee: string;
    court_of_practice: string | null;
    location: string;
    bio: string | null;
  } | null>(null);

  // Role from RoleContext (reads from Supabase — always up-to-date after admin approval)
  const { role, isAdmin, isLawyer } = useRole();

  const displayName =
    (user?.fullName ??
    [user?.firstName, user?.lastName].filter(Boolean).join(' ')) ||
    user?.username ||
    'User';
  const displayEmail =
    user?.primaryEmailAddress?.emailAddress ?? '';

  // Load real counts from Supabase
  useFocusEffect(useCallback(() => {
    if (!user?.id) return;
    if (localMode) {
      setSavedCount(demo.saved(user.id).length);
      setConsultationCount(demo.sessions(user.id).length);
      setApplication('Applications unavailable in demo mode');
      return;
    }
    if (!isLawyer && !isAdmin) {
      Promise.resolve(supabase.from('lawyer_applications').select('status')
        .eq('clerk_user_id', user.id).order('applied_at', { ascending: false }).limit(1))
        .then(({ data, error }) => {
          setApplication(error ? 'Status unavailable' : data?.[0]?.status ?? '');
        }).catch(() => setApplication('Status unavailable'));
    }

    Promise.resolve(
      supabase
        .from('saved_consultations')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
    ).then(({ count }) => { if (count !== null) setSavedCount(count); }).catch(() => {});

    Promise.resolve(
      supabase
        .from('chat_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
    ).then(({ count }) => { if (count !== null) setConsultationCount(count); }).catch(() => {});

    // If lawyer, load their application info & case count
    if (isLawyer) {
      Promise.resolve(
        supabase
          .from('lawyer_applications')
          .select('bar_council_id, specialization, experience_years, consultation_fee, court_of_practice, location, bio')
          .eq('clerk_user_id', user.id)
          .eq('status', 'approved')
          .single()
      ).then(({ data }) => { if (data) setLawyerInfo(data as any); }).catch(() => {});

      // Active (pending+accepted) count for stats header
      Promise.resolve(
        supabase
          .from('lawyer_cases')
          .select('id', { count: 'exact', head: true })
          .eq('lawyer_clerk_id', user.id)
          .in('status', ['pending', 'accepted'])
      ).then(({ count }) => { if (count !== null) setCaseCount(count); }).catch(() => {});

      // Full breakdown for the case-stats banner
      Promise.resolve(
        supabase
          .from('lawyer_cases')
          .select('status')
          .eq('lawyer_clerk_id', user.id)
      ).then(({ data }) => {
        if (!data) return;
        const p = data.filter((r: any) => r.status === 'pending').length;
        const a = data.filter((r: any) => r.status === 'accepted').length;
        const c = data.filter((r: any) => r.status === 'closed').length;
        setCaseCounts({ pending: p, accepted: a, closed: c });
      }).catch(() => {});
    }
  }, [user?.id, isLawyer, isAdmin]));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* ── Gradient Header ── */}
        <LinearGradient colors={GRADIENTS.primary as any} style={styles.headerGradient}>
          {/* Avatar */}
          <View style={styles.avatarRing}>
            <View style={styles.avatarInner}>
              {user?.imageUrl ? (
                <Image
                  source={{ uri: user.imageUrl }}
                  style={{ width: 80, height: 80, borderRadius: 40 }}
                />
              ) : (
                <MaterialCommunityIcons name="account" size={52} color={COLORS.primary} />
              )}
            </View>
          </View>
          {/* Edit badge */}
          <TouchableOpacity style={styles.editBadge} onPress={() => router.push('/(modals)/edit-profile')}>
            <MaterialCommunityIcons name="pencil" size={13} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{displayEmail}</Text>

          {/* Role badge */}
          {(isAdmin || isLawyer) && (
            <View style={[styles.roleBadge, { backgroundColor: isAdmin ? '#D97706' : '#059669' }]}>
              <MaterialCommunityIcons
                name={isAdmin ? 'shield-crown' : 'account-tie'}
                size={13}
                color="#fff"
              />
              <Text style={styles.roleBadgeText}>{isAdmin ? 'Admin' : 'Verified Lawyer'}</Text>
            </View>
          )}

          {/* Quick stats row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statVal}>{consultationCount}</Text>
              <Text style={styles.statLbl}>Consultations</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statVal}>{savedCount}</Text>
              <Text style={styles.statLbl}>Saved</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statVal}>{isLawyer ? caseCount : '—'}</Text>
              <Text style={styles.statLbl}>{isLawyer ? 'Active Cases' : 'Active'}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── Admin Dashboard Link (ADMIN ONLY) ── */}
        {isAdmin && (
          <TouchableOpacity
            style={[styles.lawyerCTA, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
            onPress={() => router.push('/(admin)')}
            activeOpacity={0.85}
          >
            <View style={styles.lawyerCTALeft}>
              <View style={[styles.lawyerCTAIconWrap, { backgroundColor: '#FEF9EC' }]}>
                <MaterialCommunityIcons name="shield-lock" size={26} color="#D97706" />
              </View>
              <View>
                <Text style={[styles.lawyerCTATitle, { color: '#92400E' }]}>Admin Dashboard</Text>
                <Text style={[styles.lawyerCTASub, { color: '#B45309' }]}>Manage users, lawyers & applications</Text>
              </View>
            </View>
            <View style={[styles.lawyerCTAArrow, { backgroundColor: '#F59E0B' }]}>
              <MaterialCommunityIcons name="arrow-right" size={18} color={COLORS.white} />
            </View>
          </TouchableOpacity>
        )}

        {/* ── Lawyer Dashboard CTA (LAWYER ONLY) ── */}
        {isLawyer && (
          <TouchableOpacity
            style={[styles.lawyerCTA, { backgroundColor: colors.surface, borderColor: COLORS.primary }]}
            onPress={() => router.push('/(lawyer)')}
            activeOpacity={0.85}
          >
            <View style={styles.lawyerCTALeft}>
              <View style={[styles.lawyerCTAIconWrap, { backgroundColor: colors.iconBg }]}>
                <MaterialCommunityIcons name="account-tie" size={26} color={COLORS.primary} />
              </View>
              <View>
                <Text style={[styles.lawyerCTATitle, { color: colors.text }]}>Lawyer Dashboard</Text>
                <Text style={[styles.lawyerCTASub, { color: colors.textSecond }]}>Manage cases, clients & reports</Text>
              </View>
            </View>
            <View style={styles.lawyerCTAArrow}>
              <MaterialCommunityIcons name="arrow-right" size={18} color={COLORS.white} />
            </View>
          </TouchableOpacity>
        )}

        {/* ── Lawyer Info Card (LAWYER ONLY) ── */}
        {isLawyer && lawyerInfo && (
          <View style={styles.section}>
            <SectionHeader title="My Lawyer Profile" />

            {/* Case stats banner */}
            <View style={[styles.lawyerStatsBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {[
                { label: 'Pending',  value: caseCounts.pending,  color: '#D97706', bg: '#FEF3C7', icon: 'clock-outline' },
                { label: 'Active',   value: caseCounts.accepted, color: '#059669', bg: '#D1FAE5', icon: 'check-circle-outline' },
                { label: 'Closed',   value: caseCounts.closed,   color: '#6366F1', bg: '#EEF2FF', icon: 'archive-outline' },
                { label: 'Total',    value: caseCounts.pending + caseCounts.accepted + caseCounts.closed, color: COLORS.primary, bg: '#EFF6FF', icon: 'briefcase-outline' },
              ].map((s, i, arr) => (
                <React.Fragment key={s.label}>
                  <View style={styles.lawyerStatItem}>
                    <View style={[styles.lawyerStatIconWrap, { backgroundColor: s.bg }]}>
                      <MaterialCommunityIcons name={s.icon as any} size={16} color={s.color} />
                    </View>
                    <Text style={[styles.lawyerStatValue, { color: s.color }]}>{s.value}</Text>
                    <Text style={[styles.lawyerStatLabel, { color: colors.textMuted }]}>{s.label}</Text>
                  </View>
                  {i < arr.length - 1 && <View style={[styles.lawyerStatDivider, { backgroundColor: colors.divider }]} />}
                </React.Fragment>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 12 }]}>
              {[
                { icon: 'gavel',                label: 'Specialization',   value: lawyerInfo.specialization },
                { icon: 'certificate',          label: 'Bar Council ID',   value: lawyerInfo.bar_council_id },
                { icon: 'briefcase-outline',    label: 'Experience',       value: `${lawyerInfo.experience_years} year${lawyerInfo.experience_years !== 1 ? 's' : ''}` },
                { icon: 'currency-inr',         label: 'Consultation Fee', value: lawyerInfo.consultation_fee },
                { icon: 'bank',                 label: 'Court of Practice', value: lawyerInfo.court_of_practice ?? '—' },
                { icon: 'map-marker-outline',   label: 'Location',         value: lawyerInfo.location },
              ].map((row, i, arr) => (
                <React.Fragment key={row.label}>
                  <View style={styles.lawyerInfoRow}>
                    <View style={[styles.lawyerInfoIcon, { backgroundColor: colors.iconBg }]}>
                      <MaterialCommunityIcons name={row.icon as any} size={18} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.lawyerInfoLabel, { color: colors.textMuted }]}>{row.label}</Text>
                      <Text style={[styles.lawyerInfoValue, { color: colors.text }]}>{row.value}</Text>
                    </View>
                  </View>
                  {i < arr.length - 1 && <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />}
                </React.Fragment>
              ))}
              {lawyerInfo.bio ? (
                <>
                  <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
                  <View style={styles.lawyerInfoRow}>
                    <View style={[styles.lawyerInfoIcon, { backgroundColor: colors.iconBg }]}>
                      <MaterialCommunityIcons name="text-account" size={18} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.lawyerInfoLabel, { color: colors.textMuted }]}>Bio</Text>
                      <Text style={[styles.lawyerInfoValue, { color: colors.text, fontWeight: '400', lineHeight: 19 }]}>
                        {lawyerInfo.bio}
                      </Text>
                    </View>
                  </View>
                </>
              ) : null}
            </View>
          </View>
        )}

        {/* ── Account Settings ── */}
        <View style={styles.section}>
          <SectionHeader title="Account" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="account-edit"
              label="Edit Profile"
              sublabel="Update your name, photo & bio"
              onPress={() => router.push('/(modals)/edit-profile')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="lock-reset"
              label="Change Password"
              sublabel="Update your password"
              onPress={() => router.push('/(modals)/change-password')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="email-edit"
              label="Update Email"
              sublabel={displayEmail || 'Tap to update'}
              onPress={() => router.push('/(modals)/update-email')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="card-account-details"
              label="Verification & ID"
              sublabel="Verify your identity"
              onPress={() => Alert.alert('Verification & ID', 'Identity verification is managed through Clerk. Visit your Clerk account settings to complete verification.')}
            />
          </View>
        </View>

        {/* ── Preferences ── */}
        <View style={styles.section}>
          <SectionHeader title="Preferences" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="bell-outline"
              label="Push Notifications"
              sublabel="Unavailable in this build"
              onPress={() => Alert.alert('Push notifications are not connected yet.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="theme-light-dark"
              label="Dark Mode"
              sublabel="Switch app appearance"
              rightElement={
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: '#CBD5E1', true: `${COLORS.primary}70` }}
                  thumbColor={isDark ? COLORS.primary : '#F1F5F9'}
                />
              }
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="translate"
              label="Language"
              sublabel="Choose AI reply language"
              onPress={() => router.push('/(modals)/language')}
            />
          </View>
        </View>

        {/* ── Legal & Consultations ── */}
        <View style={styles.section}>
          <SectionHeader title="Legal Activity" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="history"
              label="Consultation History"
              sublabel="View all past AI chats"
              onPress={() => router.push('/(tabs)/history')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="bookmark-multiple"
              label="Saved Consultations"
              sublabel={`${savedCount} items bookmarked`}
              onPress={() => router.push('/(tabs)/saved')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="file-document-multiple"
              label="My Documents"
              sublabel="Upload citizenship, passport & more"
              onPress={() => router.push('/(modals)/my-documents')}
            />
            {/* Only show "My Lawyer" for regular users — lawyers don't need to hire themselves */}
            {!isLawyer && !isAdmin && (
              <>
                <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
                <MenuItem
                  icon="account-tie"
                  label="Find a Lawyer"
                  sublabel="Browse verified legal professionals"
                  onPress={() => router.push('/(tabs)/lawyers?from=profile')}
                />
              </>
            )}
          </View>
        </View>

        {/* ── Privacy & Security ── */}
        <View style={styles.section}>
          <SectionHeader title="Privacy & Security" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="fingerprint"
              label="Biometric Login"
              sublabel="Face ID / Fingerprint"
              onPress={() => Alert.alert('Biometric Login', 'Biometric login is unavailable in this build.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="shield-check"
              label="Two-Factor Authentication"
              sublabel="Add an extra layer of security"
              onPress={() => Alert.alert('Two-Factor Authentication', '2FA is managed through your Clerk account. Open your account settings to enable it.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="eye-off"
              label="Privacy Settings"
              sublabel="Manage data & permissions"
              onPress={() => router.push('/(modals)/privacy-policy')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="shield-alert"
              label="Privacy Policy"
              onPress={() => router.push('/(modals)/privacy-policy')}
            />
          </View>
        </View>

        {/* ── Support ── */}
        <View style={styles.section}>
          <SectionHeader title="Support" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="help-circle"
              label="Help Center"
              sublabel="FAQs and guides"
              onPress={() => Alert.alert('Help Center', 'For support, email us at:\nsupport@nepallegaladviser.com\n\nOr visit our website for FAQs and guides.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="message-alert"
              label="Report a Problem"
              onPress={() => Alert.alert('Report a Problem', 'Please describe the issue and email us at:\nbugs@nepallegaladviser.com\n\nWe typically respond within 24 hours.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="information"
              label="About Nepal Legal Adviser"
              sublabel="Version 1.0.0"
              onPress={() => Alert.alert('Nepal Legal Adviser', 'Version 1.0.0\n\nAI-powered legal assistance for every Nepali citizen.\n\n© 2024 Nepal Legal Adviser. All rights reserved.')}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="star-outline"
              label="Rate the App"
              sublabel="Share your experience"
              onPress={() => Alert.alert('Rate the App', 'Thank you for using Nepal Legal Adviser! Please leave us a review on the App Store or Play Store. Your feedback helps us improve.')}
            />
          </View>
        </View>

        {/* ── Lawyer Registration Banner (normal users only) ── */}
        {!isAdmin && !isLawyer && (
          <View style={styles.section}>
            <View style={[styles.lawyerBanner, { backgroundColor: colors.surface, borderColor: COLORS.primary }]}>
              <View style={[styles.lawyerBannerIconWrap, { backgroundColor: colors.iconBg }]}>
                <MaterialCommunityIcons name="account-tie" size={28} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.lawyerBannerTitle, { color: colors.text }]}>
                  Are you a licensed lawyer?
                </Text>
                <Text style={[styles.lawyerBannerSub, { color: colors.textSecond }]}>
                  {application ? 'Application · ' + application : 'Register to accept cases from users'}
                </Text>
              </View>
              <TouchableOpacity
                disabled={localMode || application === 'pending' || application === 'approved'}
                style={styles.lawyerBannerBtn}
                onPress={() => router.push('/(modals)/lawyer-apply')}
                activeOpacity={0.85}
              >
                <Text style={styles.lawyerBannerBtnText}>{localMode ? 'Demo' : application === 'pending' ? 'Pending' : application === 'approved' ? 'Approved' : 'Apply Now'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Danger Zone ── */}
        <View style={styles.section}>
          <SectionHeader title="Account Actions" />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MenuItem
              icon="logout"
              label="Sign Out"
              danger
              onPress={handleSignOut}
            />
            <View style={[styles.itemDivider, { backgroundColor: colors.divider }]} />
            <MenuItem
              icon="delete-forever"
              label="Delete Account"
              sublabel="Permanently remove your account"
              danger
              onPress={() =>
                Alert.alert(
                  'Delete Account',
                  'This deletes your Clerk login. Stored consultations and documents may remain. This action cannot be undone.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete', style: 'destructive',
                      onPress: async () => {
                        try {
                          await user?.delete();
                          router.replace('/(auth)/landing');
                        } catch (err: any) {
                          Alert.alert('Error', err?.errors?.[0]?.longMessage ?? 'Failed to delete account.');
                        }
                      },
                    },
                  ]
                )
              }
            />
          </View>
        </View>

        <Text style={[styles.version, { color: colors.textMuted }]}>Nepal Legal Adviser · v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },

  // Header
  headerGradient: {
    alignItems: 'center',
    paddingTop: 36,
    paddingBottom: 28,
    paddingHorizontal: 20,
    position: 'relative',
  },
  avatarRing: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 12,
  },
  avatarInner: {
    width: 84, height: 84, borderRadius: 42,
    backgroundColor: COLORS.white,
    justifyContent: 'center', alignItems: 'center',
  },
  editBadge: {
    position: 'absolute', top: 36 + 68, right: '50%',
    marginRight: -52,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: COLORS.primary,
    borderWidth: 2, borderColor: COLORS.white,
    justifyContent: 'center', alignItems: 'center',
  },
  name: { fontSize: 22, fontWeight: '800', color: COLORS.white, marginBottom: 3 },
  email: { fontSize: 13, color: 'rgba(255,255,255,0.78)', marginBottom: 8 },
  roleBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4,
    marginBottom: 16,
  },
  roleBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  // Stats
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '700', color: COLORS.white },
  statLbl: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: 4 },

  // Lawyer CTA
  lawyerCTA: {
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderWidth: 1.5,
    ...SHADOWS.small,
  },
  lawyerCTALeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  lawyerCTAIconWrap: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  lawyerCTATitle: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  lawyerCTASub: { fontSize: 12, marginTop: 2 },
  lawyerCTAArrow: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
  },

  // Sections
  section: { paddingHorizontal: 16, marginTop: 20 },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: COLORS.primary,
    textTransform: 'uppercase', letterSpacing: 0.7,
    marginBottom: 10,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  itemDivider: { height: 1, marginHorizontal: 16 },

  // Menu Item
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  menuIconWrap: {
    width: 38, height: 38, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  menuLabelWrap: { flex: 1 },
  menuText: { fontSize: 15, fontWeight: '500' },
  menuSub: { fontSize: 12, marginTop: 2 },

  // Footer
  version: {
    textAlign: 'center', fontSize: 12,
    marginTop: 24,
  },

  // Lawyer Banner
  lawyerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
    ...SHADOWS.small,
  },
  lawyerBannerIconWrap: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  lawyerBannerTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  lawyerBannerSub:   { fontSize: 12 },
  lawyerBannerBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  lawyerBannerBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  // Lawyer Info Card rows
  lawyerInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  lawyerInfoIcon: {
    width: 36, height: 36, borderRadius: 9,
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  lawyerInfoLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 1 },
  lawyerInfoValue: { fontSize: 14, fontWeight: '600' },

  // Lawyer case-stats banner
  lawyerStatsBanner: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    marginBottom: 0,
    ...SHADOWS.small,
  },
  lawyerStatItem:    { flex: 1, alignItems: 'center', gap: 4 },
  lawyerStatIconWrap: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  lawyerStatValue:   { fontSize: 20, fontWeight: '800' },
  lawyerStatLabel:   { fontSize: 11, fontWeight: '600' },
  lawyerStatDivider: { width: 1, marginVertical: 6 },
});

import { useFocusEffect } from 'expo-router';
/**
 * Chat History — Nepal Legal Adviser
 * Shows all past chat sessions for the current user.
 * Tapping a session reopens the chat from where they left off.
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { listSessions } from '../../utils/chatHistory';
import type { ChatSession } from '../../utils/chatHistory';

const CATEGORY_ICONS: Record<string, string> = {
  vehicle:    'car',
  land:       'map',
  women:      'human-female',
  theft:      'shield',
  cybercrime: 'laptop',
  family:     'home',
  property:   'home-city',
  employment: 'briefcase',
  criminal:   'gavel',
  business:   'store',
  civil:      'scale-balance',
  general:    'robot',
};

function categoryIcon(cat: string) {
  return CATEGORY_ICONS[cat] ?? 'folder-outline';
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7)   return `${diffDays} days ago`;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function HistoryScreen() {
  const router     = useRouter();
  const { colors } = useTheme();
  const { user, isLoaded } = useUser();

  const [sessions, setSessions]   = useState<ChatSession[]>([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [failed, setFailed] = useState(false);
  const fetchSessions = useCallback(async (silent = false) => {
    if (!user?.id) { setLoading(false); return; }
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      setFailed(false);
      const data = await listSessions(user.id);
      setSessions(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => {
    if (isLoaded) fetchSessions();
  }, [isLoaded, fetchSessions]));

  const handleOpen = (session: ChatSession) => {
    router.push(`/(chat)/${session.category_id}?sessionId=${session.id}`);
  };

  if (failed && !loading) return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <TouchableOpacity style={styles.centered} onPress={() => fetchSessions()}>
        <Text style={{ color: colors.text }}>Could not load consultations. Tap to retry.</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );

  if (!isLoaded || loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Chat History</Text>
        </View>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Chat History</Text>
        </View>
        <View style={styles.centered}>
          <MaterialCommunityIcons name="account-lock-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecond }]}>
            Sign in to see your chat history
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Chat History</Text>
        <Text style={[styles.headerSub, { color: colors.textSecond }]}>
          {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
        </Text>
      </View>

      {sessions.length === 0 ? (
        <View style={styles.centered}>
          <MaterialCommunityIcons name="history" size={52} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No chat history yet</Text>
          <Text style={[styles.emptyText, { color: colors.textSecond }]}>
            Start a legal consultation from the Home screen and it will appear here.
          </Text>
          <TouchableOpacity
            style={styles.startBtn}
            onPress={() => router.push('/(tabs)')}
            activeOpacity={0.85}
          >
            <Text style={styles.startBtnText}>Start a Consultation</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={() => fetchSessions(true)}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, SHADOWS.small]}
              onPress={() => handleOpen(item)}
              activeOpacity={0.75}
            >
              <View style={styles.cardTop}>
                <View style={[styles.iconWrap, { backgroundColor: 'rgba(30,58,138,0.1)' }]}>
                  <MaterialCommunityIcons
                    name={categoryIcon(item.category_id) as any}
                    size={20}
                    color={COLORS.primary}
                  />
                </View>
                <View style={styles.cardMeta}>
                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.cardDate, { color: colors.textMuted }]}>
                    {formatDate(item.updated_at)}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
              </View>
              <View style={styles.cardFooter}>
                <View style={[styles.categoryBadge, { backgroundColor: 'rgba(30,58,138,0.08)' }]}>
                  <Text style={styles.categoryText}>
                    {item.category_id.charAt(0).toUpperCase() + item.category_id.slice(1)} Law
                  </Text>
                </View>
                <Text style={styles.resumeText}>Continue →</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  headerSub:   { fontSize: 13, marginTop: 2 },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '600', marginTop: 8 },
  emptyText:  { fontSize: 14, textAlign: 'center', lineHeight: 20 },

  startBtn: {
    marginTop: 8, backgroundColor: COLORS.primary,
    borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12,
  },
  startBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  list: { padding: 16, gap: 12 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  iconWrap: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  cardMeta:  { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' },
  cardDate:  { fontSize: 12, marginTop: 1 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  categoryBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  categoryText:  { fontSize: 12, color: COLORS.primary, fontWeight: '500' },
  resumeText:    { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});

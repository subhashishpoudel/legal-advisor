import { categoryFor } from '../../utils/categoryData';
import { useFocusEffect } from 'expo-router';
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/clerk-expo';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { listSaved, unsaveConsultation } from '../../utils/chatHistory';
import type { SavedConsultation } from '../../utils/chatHistory';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export default function SavedScreen() {
  const router    = useRouter();
  const { colors } = useTheme();
  const { user, isLoaded } = useUser();

  const [items, setItems]       = useState<SavedConsultation[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const fetchSaved = useCallback(async (silent = false) => {
    if (!user?.id) { setLoading(false); return; }
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      setFailed(false);
      const data = await listSaved(user.id);
      setItems(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => {
    setConfirmId(null);
    if (isLoaded) fetchSaved();
  }, [isLoaded, fetchSaved]));

  const handleOpen = (item: SavedConsultation) => {
    // Navigate back into the chat, passing the existing sessionId to resume
    router.push(`/(chat)/${item.category_id}?sessionId=${item.session_id}`);
  };

  const handleDelete = async (item: SavedConsultation) => {
    if (!user?.id || removing || confirmId !== item.id) return;
    setRemoving(true);
    setRemoveFailed(false);
    try {
      await unsaveConsultation(item.id, user.id);
      setItems(prev => prev.filter(i => i.id !== item.id));
      setConfirmId(null);
    } catch {
      setRemoveFailed(true);
    } finally {
      setRemoving(false);
    }
  };

  if (failed && !loading) return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <TouchableOpacity style={styles.centered} onPress={() => fetchSaved()}>
        <Text style={{ color: colors.text }}>Could not load consultations. Tap to retry.</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );

  if (!isLoaded || loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Saved Consultations</Text>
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
          <Text style={[styles.headerTitle, { color: colors.text }]}>Saved Consultations</Text>
        </View>
        <View style={styles.centered}>
          <MaterialCommunityIcons name="account-lock-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecond }]}>
            Sign in to see your saved consultations
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Saved Consultations</Text>
        <Text style={[styles.headerSub, { color: colors.textSecond }]}>
          {items.length} {items.length === 1 ? 'consultation' : 'consultations'}
        </Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.centered}>
          <MaterialCommunityIcons name="bookmark-outline" size={52} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No saved consultations</Text>
          <Text style={[styles.emptyText, { color: colors.textSecond }]}>
            Tap the bookmark button during a chat to save it here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={removing ? undefined : () => fetchSaved(true)}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, SHADOWS.small]}>
              <TouchableOpacity onPress={() => handleOpen(item)} activeOpacity={0.75} disabled={removing}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconWrap, { backgroundColor: 'rgba(30,58,138,0.1)' }]}>
                    <MaterialCommunityIcons
                      name={categoryFor(item.category_id).icon as any}
                      size={20}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={styles.cardMeta}>
                    <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.cardDate, { color: colors.textMuted }]}>
                      {formatDate(item.saved_at)}
                    </Text>
                  </View>
                </View>

                {item.summary ? (
                  <Text style={[styles.cardSummary, { color: colors.textSecond }]} numberOfLines={2}>
                    {item.summary}
                  </Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <View style={[styles.categoryBadge, { backgroundColor: 'rgba(30,58,138,0.08)' }]}>
                    <Text style={styles.categoryText}>
                      {categoryFor(item.category_id).title}
                    </Text>
                  </View>
                  <View style={styles.resumeRow}>
                    <Text style={styles.resumeText}>Continue</Text>
                    <MaterialCommunityIcons name="chevron-right" size={16} color={COLORS.primary} />
                  </View>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={'Remove bookmark for ' + item.title}
                style={styles.removeIcon}
                disabled={removing || refreshing}
                onPress={() => { setConfirmId(item.id); setRemoveFailed(false); }}
              >
                <MaterialCommunityIcons name="bookmark-remove-outline" size={22} color={colors.text} />
              </TouchableOpacity>
              {confirmId === item.id && (
                <View style={{ borderTopWidth: 1, borderColor: colors.border, marginTop: 12, paddingTop: 12 }}>
                  <Text style={{ color: colors.text }}>Remove this bookmark? The chat will stay in History.</Text>
                  {removeFailed && <Text accessibilityRole="alert" style={{ color: colors.text, marginTop: 8 }}>
                    Could not remove the bookmark. Please try again.
                  </Text>}
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8, gap: 8 }}>
                    <TouchableOpacity accessibilityRole="button" disabled={removing}
                      style={styles.action} onPress={() => setConfirmId(null)}>
                      <Text style={{ color: colors.text }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" disabled={removing || refreshing}
                      style={[styles.action, { backgroundColor: '#B91C1C' }]} onPress={() => handleDelete(item)}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>{removing ? 'Removing…' : 'Remove'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  headerSub:   { fontSize: 13, marginTop: 2 },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '600', marginTop: 8 },
  emptyText:  { fontSize: 14, textAlign: 'center', lineHeight: 20 },

  list: { padding: 16, gap: 12 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  removeIcon: {
    position: 'absolute', right: 8, top: 10, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  action: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 8 },
  cardTop: {
    paddingRight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMeta:  { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600' },
  cardDate:  { fontSize: 12, marginTop: 1 },

  cardSummary: { fontSize: 13, lineHeight: 19, marginBottom: 10 },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  categoryBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  categoryText: { fontSize: 12, color: COLORS.primary, fontWeight: '500' },
  resumeRow:    { flexDirection: 'row', alignItems: 'center' },
  resumeText:   { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});

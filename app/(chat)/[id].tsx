import { categoryFor } from '../../utils/categoryData';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  FlatList,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useUser } from '@clerk/clerk-expo';
import ComplaintDraft from '../../components/chat/ComplaintDraft';
import ChatHeader from '../../components/chat/ChatHeader';
import ChatMessage from '../../components/chat/ChatMessage';
import ChatInput from '../../components/chat/ChatInput';
import LoadingAnimation from '../../components/ui/LoadingAnimation';
import LawyerRecommendCard from '../../components/chat/LawyerRecommendCard';
import { COLORS, SHADOWS, GRADIENTS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { useConsultation } from '../../utils/useConsultation';
import {
  getLawyersForCategory,
  fetchApprovedLawyers,
  LawyerProfile,
} from '../../utils/lawyerData';

export default function ChatScreen() {
  const { id, sessionId: existingSessionId } = useLocalSearchParams();
  const { user } = useUser();
  const [generation, reset] = useState(0);
  const categoryId  = Array.isArray(id) ? id[0] : id || '';
  const resumeId    = Array.isArray(existingSessionId) ? existingSessionId[0] : existingSessionId;
  if (!user) return null;
  return <Conversation key={[user.id, categoryId, resumeId, generation].join(':')}
    userId={user.id} categoryId={categoryId} resumeId={generation ? undefined : resumeId}
    onNew={() => reset(n => n + 1)} />;
}

function Conversation({ userId, categoryId, resumeId, onNew }: {
  userId: string; categoryId: string; resumeId?: string; onNew: () => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [isCategoryLocked, setIsCategoryLocked] = useState(false);
  const [showLawyerPanel, setShowLawyerPanel] = useState(false);
  const [showAllLawyersModal, setShowAllLawyersModal] = useState(false);
  const [allLawyers, setAllLawyers]           = useState<LawyerProfile[]>([]);
  const [lawyersFailed, setLawyersFailed] = useState(false);
  const [allLawyersLoading, setAllLawyersLoading] = useState(false);
  const [complaint, setComplaint] = useState<string | null>(null);
  const [recommendedLawyers, setRecommendedLawyers] = useState<LawyerProfile[]>([]);

  const listRef             = useRef<FlatList>(null);
  const headerShakeAnim     = useRef(new Animated.Value(0)).current;
  const fadeAnim            = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    getLawyersForCategory(categoryId, 3).then(setRecommendedLawyers).catch(() => {});
  }, [categoryId, fadeAnim]);

  const [blocked, setBlocked] = useState(false);
  const handleOffTopic = () => {
    Animated.sequence([
      Animated.timing(headerShakeAnim, { toValue: -8, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  8, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue: -6, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  6, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  0, duration: 80, useNativeDriver: true }),
    ]).start();
    setBlocked(true);
  };

  const { messages, isLoading, failure, retry, handleSendMessage, handleSave, isSaved } =
    useConsultation(userId, categoryId, resumeId, isCategoryLocked, handleOffTopic);

  useEffect(() => {
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(timer);
  }, [messages]);

  useEffect(() => { setBlocked(false); }, [messages]);

  const openComplaintModal = () => {
    setComplaint(messages.filter(m => m.isUser).map(m => m.text).join('\n\n'));
  };

  // ── Open all-lawyers modal (stays within chat screen — no navigation) ────────
  const openAllLawyers = async () => {
    setShowAllLawyersModal(true);
    if (allLawyers.length === 0) {
      setLawyersFailed(false);
      setAllLawyersLoading(true);
      try {
        const data = await fetchApprovedLawyers();
        setAllLawyers(data);
      } catch { setLawyersFailed(true); }
      setAllLawyersLoading(false);
    }
  };

  // ── Bottom padding for save FAB ───────────────────────────────────────────
  const fabBottom = insets.bottom + 72; // sits just above the input bar

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar style="auto" />
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header with shake animation — topInset clears Android/iOS status bar */}
      <Animated.View style={{ transform: [{ translateX: headerShakeAnim }] }}>
        <ChatHeader
          categoryId={categoryId}
          isLocked={isCategoryLocked}
          onLockToggle={() => { setBlocked(false); setIsCategoryLocked(v => !v); }}
          onBackPress={() => router.back()}
          onGenerateReport={openComplaintModal}
          hasMessages={messages.some(m => m.isUser)}
          topInset={insets.top}
        />
      </Animated.View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.surface }}>
        <TouchableOpacity onPress={onNew} style={{ padding: 12 }}>
          <Text style={{ color: colors.text }}>＋ New Chat</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityHint="Immediately hides this chat. Saved history remains."
          onPress={() => { onNew(); router.replace('/(tabs)'); }} style={{ padding: 12 }}>
          <Text style={{ color: colors.text }}>Quick exit · keeps history</Text>
        </TouchableOpacity>
      </View>

      {/* KeyboardAvoidingView wraps everything below the header */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Message list */}
        <Animated.View style={[styles.flex, { opacity: fadeAnim }]}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <View>
                <ChatMessage
                  message={item.text}
                  isUser={item.isUser}
                  timestamp={item.timestamp}
                  lawReference={item.lawReference}
                />
                {!item.isUser && item.followUpQuestions && item.followUpQuestions.length > 0 && (
                  <View style={styles.followUpContainer}>
                    {item.followUpQuestions.map((q: string, i: number) => (
                      <TouchableOpacity
                        key={i}
                        style={styles.followUpChip}
                        onPress={() => handleSendMessage(q)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.followUpText}>{q}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}
            ListFooterComponent={
              /* ── Hire a Lawyer panel below the last message ── */
              messages.length > 1 ? (
                <View style={[styles.lawyerPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <TouchableOpacity
                    style={styles.lawyerPanelHeader}
                    onPress={() => setShowLawyerPanel(v => !v)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.lawyerPanelTitleRow}>
                      <MaterialCommunityIcons name="account-tie" size={20} color={COLORS.primary} />
                      <Text style={[styles.lawyerPanelTitle, { color: colors.text }]}>
                        Consult a Real Lawyer
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name={showLawyerPanel ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                  {!showLawyerPanel && (
                    <Text style={[styles.lawyerPanelSub, { color: colors.textSecond }]}>
                      Get professional legal advice from verified Nepali lawyers
                    </Text>
                  )}
                  {showLawyerPanel && (
                    <View style={styles.lawyerList}>
                      {recommendedLawyers.map(lawyer => (
                        <LawyerRecommendCard key={lawyer.id} lawyer={lawyer} />
                      ))}
                      <TouchableOpacity
                        style={styles.seeAllBtn}
                        onPress={openAllLawyers}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.seeAllText}>See All Verified Lawyers →</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : null
            }
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />

          {isLoading && (
            <View style={styles.loadingRow}>
              <LoadingAnimation size="small" />
            </View>
          )}
        </Animated.View>

        {/* Input — always at bottom of KAV */}
        {blocked && (
          <Text accessibilityRole="alert" style={{ padding: 12, backgroundColor: '#FEF3C7', color: '#713F12' }}>
            This question looks outside {categoryFor(categoryId).title}. Edit it or unlock the topic to continue.
          </Text>
        )}
        {failure ? (
          <TouchableOpacity onPress={retry} disabled={isLoading} style={{ padding: 18, paddingBottom: insets.bottom + 18 }}>
            <Text style={{ color: colors.text, textAlign: 'center' }}>{failure} Tap to retry</Text>
          </TouchableOpacity>
        ) : <ChatInput
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          categoryId={categoryId}
        />}
      </KeyboardAvoidingView>

      {/* Floating save / bookmark button */}
      {messages.length > 1 && (
        <TouchableOpacity
          style={[styles.fab, { bottom: fabBottom }]}
          onPress={handleSave}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={isSaved ? ['#059669', '#10B981'] : (GRADIENTS.primary as any)}
            style={styles.fabGradient}
          >
            <MaterialCommunityIcons
              name={isSaved ? 'bookmark-check' : 'bookmark-outline'}
              size={22}
              color="#fff"
            />
          </LinearGradient>
        </TouchableOpacity>
      )}

      {/* ── All Lawyers Modal (no navigation — stays in chat) ──────────────── */}
      <Modal
        visible={showAllLawyersModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAllLawyersModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.allLawyersSheet, { backgroundColor: colors.bg }]}>
            {/* Header */}
            <LinearGradient colors={GRADIENTS.primary as any} style={styles.allLawyersHeader}>
              <TouchableOpacity
                style={styles.allLawyersClose}
                onPress={() => setShowAllLawyersModal(false)}
              >
                <MaterialCommunityIcons name="close" size={22} color="#fff" />
              </TouchableOpacity>
              <MaterialCommunityIcons name="account-tie" size={32} color="#fff" style={{ marginBottom: 6 }} />
              <Text style={styles.allLawyersTitle}>Verified Lawyers</Text>
              <Text style={styles.allLawyersSub}>Nepal Legal Adviser — approved advocates</Text>
            </LinearGradient>

            {allLawyersLoading ? (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 14 }}>Loading lawyers…</Text>
              </View>
            ) : lawyersFailed ? (
              <TouchableOpacity style={{ padding: 24 }} onPress={openAllLawyers}>
                <Text style={{ color: colors.text }}>Could not load lawyers. Tap to retry.</Text>
              </TouchableOpacity>
            ) : allLawyers.length === 0 ? (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 10 }}>
                <MaterialCommunityIcons name="account-search-outline" size={52} color={colors.textMuted} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>No verified lawyers yet</Text>
                <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
                  Lawyers appear here once the admin approves their applications.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 16, gap: 14 }}
                showsVerticalScrollIndicator={false}
              >
                {allLawyers.map(lawyer => (
                  <View key={lawyer.id} style={[styles.allLawyerCard, { backgroundColor: colors.surface }]}>
                    <View style={styles.allLawyerCardTop}>
                      <LinearGradient colors={GRADIENTS.primary as any} style={styles.allLawyerAvatar}>
                        <Text style={styles.allLawyerAvatarText}>{lawyer.avatar}</Text>
                      </LinearGradient>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Text style={[styles.allLawyerName, { color: colors.text }]}>{lawyer.name}</Text>
                          <MaterialCommunityIcons name="check-decagram" size={14} color={COLORS.primary} />
                        </View>
                        <Text style={[styles.allLawyerSpec, { color: COLORS.primary }]}>{lawyer.specialization}</Text>
                        <Text style={[styles.allLawyerMeta, { color: colors.textSecond }]}>
                          {lawyer.location} · {lawyer.experience}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.allLawyerActions, { borderTopColor: colors.border }]}>
                      <TouchableOpacity
                        style={[styles.allLawyerBtn, { borderColor: COLORS.primary, borderWidth: 1.5 }]}
                        onPress={() => Linking.openURL(`tel:${lawyer.phone}`)}
                        activeOpacity={0.8}
                      >
                        <MaterialCommunityIcons name="phone" size={16} color={COLORS.primary} />
                        <Text style={[styles.allLawyerBtnText, { color: COLORS.primary }]}>Call</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.allLawyerBtn, { backgroundColor: COLORS.primary }]}
                        onPress={() => Linking.openURL(`mailto:${lawyer.email}`)}
                        activeOpacity={0.8}
                      >
                        <MaterialCommunityIcons name="email-outline" size={16} color="#fff" />
                        <Text style={[styles.allLawyerBtnText, { color: '#fff' }]}>Email</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                <View style={{ height: 24 }} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {complaint !== null && (
        <ComplaintDraft userId={userId} initialText={complaint} onClose={() => setComplaint(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1 },
  flex:    { flex: 1 },
  messageList: { padding: 16, paddingBottom: 16 },
  loadingRow: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  followUpContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 52,
    paddingBottom: 8,
    gap: 6,
  },
  followUpChip: {
    backgroundColor: 'rgba(30,58,138,0.08)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(30,58,138,0.2)',
  },
  followUpText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '500',
  },
  fab: {
    position: 'absolute',
    right: 16,
    ...SHADOWS.medium,
  },
  fabGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Lawyer Panel ────────────────────────────────────────────────────────────
  lawyerPanel: {
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    ...SHADOWS.small,
  },
  lawyerPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  lawyerPanelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lawyerPanelTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  lawyerPanelSub: {
    fontSize: 12,
    paddingHorizontal: 14,
    paddingBottom: 12,
    marginTop: -4,
  },
  lawyerList: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  seeAllBtn: {
    alignSelf: 'center',
    marginTop: 4,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: 'rgba(30,58,138,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(30,58,138,0.18)',
  },
  seeAllText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  // ── All Lawyers Modal ────────────────────────────────────────────────────────
  allLawyersSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '90%',
    flex: 1,
    marginTop: 60,
  },
  allLawyersHeader: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 20,
    paddingHorizontal: 20,
    position: 'relative',
  },
  allLawyersClose: {
    position: 'absolute',
    top: 14,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    padding: 5,
  },
  allLawyersTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 2 },
  allLawyersSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 12 },

  allLawyerCard: {
    borderRadius: 14,
    padding: 14,
    ...SHADOWS.small,
  },
  allLawyerCardTop: { flexDirection: 'row', gap: 12, marginBottom: 12, alignItems: 'center' },
  allLawyerAvatar: {
    width: 52, height: 52, borderRadius: 26,
    justifyContent: 'center', alignItems: 'center',
  },
  allLawyerAvatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  allLawyerName:  { fontSize: 15, fontWeight: '700' },
  allLawyerSpec:  { fontSize: 12, fontWeight: '600', marginTop: 1 },
  allLawyerMeta:  { fontSize: 11, marginTop: 2 },
  allLawyerActions: {
    flexDirection: 'row', gap: 10,
    borderTopWidth: 1, paddingTop: 10,
  },
  allLawyerBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', borderRadius: 10,
    paddingVertical: 9, gap: 5,
  },
  allLawyerBtnText: { fontSize: 13, fontWeight: '700' },
});

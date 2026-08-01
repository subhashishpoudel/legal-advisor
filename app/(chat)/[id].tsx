import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  FlatList,
  Text,
  TextInput,
  StyleSheet,
  Alert,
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
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import * as Clipboard from 'expo-clipboard';
import ChatHeader from '../../components/chat/ChatHeader';
import ChatMessage from '../../components/chat/ChatMessage';
import ChatInput from '../../components/chat/ChatInput';
import LoadingAnimation from '../../components/ui/LoadingAnimation';
import LawyerRecommendCard from '../../components/chat/LawyerRecommendCard';
import { COLORS, SHADOWS, GRADIENTS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { ragChat, getWelcomeMessage } from '../../utils/ragChat';
import type { ChatMessage as RagMessage } from '../../utils/ragChat';
import {
  createSession,
  loadMessages,
  appendMessage,
  saveConsultation,
} from '../../utils/chatHistory';
import {
  getLawyersForCategory,
  fetchApprovedLawyers,
  LawyerProfile,
} from '../../utils/lawyerData';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: string;
  lawReference?: string;
  followUpQuestions?: string[];
}

// ── Module-level message cache — survives screen remounts within the same JS bundle ──
// Key: `${categoryId}:${sessionId|'new'}`
const _messageCache = new Map<string, Message[]>();
const _historyCache = new Map<string, RagMessage[]>();

export default function ChatScreen() {
  const { id, sessionId: existingSessionId } = useLocalSearchParams();
  const router  = useRouter();
  const { colors } = useTheme();
  const { user } = useUser();
  const insets  = useSafeAreaInsets();

  const categoryId  = Array.isArray(id) ? id[0] : id || '';
  const resumeId    = Array.isArray(existingSessionId) ? existingSessionId[0] : existingSessionId;
  const cacheKey    = `${categoryId}:${resumeId ?? 'new'}`;

  const [messages, setMessages]           = useState<Message[]>(() => _messageCache.get(cacheKey) ?? []);
  const [isLoading, setIsLoading]         = useState(false);
  const [isCategoryLocked, setIsCategoryLocked] = useState(false);
  const [isSaved, setIsSaved]             = useState(false);
  const [sessionId, setSessionId]         = useState<string | null>(resumeId ?? null);
  const [showLawyerPanel, setShowLawyerPanel] = useState(false);
  const [showAllLawyersModal, setShowAllLawyersModal] = useState(false);
  const [allLawyers, setAllLawyers]           = useState<LawyerProfile[]>([]);
  const [allLawyersLoading, setAllLawyersLoading] = useState(false);
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showFormalReport, setShowFormalReport]     = useState(false);
  const [complaintShown, setComplaintShown]         = useState(false);
  const [recommendedLawyers, setRecommendedLawyers] = useState<LawyerProfile[]>([]);
  // Ujuri form fields
  const [ujuriName,        setUjuriName]        = useState('');
  const [ujuriPhone,       setUjuriPhone]       = useState('');
  const [ujuriAddress,     setUjuriAddress]     = useState('');
  const [ujuriAgainst,     setUjuriAgainst]     = useState('');
  const [ujuriIncident,    setUjuriIncident]    = useState('');
  const [ujuriDate,        setUjuriDate]        = useState('');
  const [ujuriPlace,       setUjuriPlace]       = useState('');

  const conversationHistory = useRef<RagMessage[]>(_historyCache.get(cacheKey) ?? []);
  const listRef             = useRef<FlatList>(null);
  const headerShakeAnim     = useRef(new Animated.Value(0)).current;
  const fadeAnim            = useRef(new Animated.Value(0)).current;

  // ── Persist messages to cache on every change ────────────────────────────
  useEffect(() => {
    if (messages.length > 0) _messageCache.set(cacheKey, messages);
  }, [messages, cacheKey]);

  useEffect(() => {
    if (conversationHistory.current.length > 0) {
      _historyCache.set(cacheKey, conversationHistory.current);
    }
  });

  // ── Mount ────────────────────────────────────────────────────────────────
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();

    // Only load from DB / show welcome if cache is empty for this key
    if (_messageCache.has(cacheKey) && _messageCache.get(cacheKey)!.length > 0) {
      // Messages already restored from cache — nothing to do
    } else if (resumeId) {
      loadSessionMessages(resumeId);
    } else {
      setMessages([{ id: 'welcome', text: getWelcomeMessage(categoryId), isUser: false, timestamp: now() }]);
    }

    // Fetch real approved lawyers for this category
    getLawyersForCategory(categoryId, 3).then(setRecommendedLawyers).catch(() => {});
  }, []);

  const loadSessionMessages = async (sid: string) => {
    try {
      const rows = await loadMessages(sid);
      if (rows.length === 0) {
        setMessages([{ id: 'welcome', text: getWelcomeMessage(categoryId), isUser: false, timestamp: now() }]);
        return;
      }
      const loaded: Message[] = rows.map(r => ({
        id:           String(r.id),
        text:         r.content,
        isUser:       r.role === 'user',
        timestamp:    new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        lawReference: r.law_reference ?? undefined,
      }));
      // Rebuild LLM history from DB rows
      conversationHistory.current = rows
        .filter(r => r.role === 'user' || r.role === 'assistant')
        .map(r => ({ role: r.role, content: r.content }));
      setMessages(loaded);
    } catch {
      setMessages([{ id: 'welcome', text: getWelcomeMessage(categoryId), isUser: false, timestamp: now() }]);
    }
  };

  // ── Auto-scroll ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    }
  }, [messages]);

  // ── Ensure session exists in DB (best-effort, never blocks chat) ─────────
  const ensureSession = useCallback(async (firstUserMessage: string): Promise<string> => {
    if (sessionId) return sessionId;
    if (!user?.id) return '';
    try {
      const title = firstUserMessage.slice(0, 60) + (firstUserMessage.length > 60 ? '…' : '');
      const sid = await createSession(user.id, categoryId, title);
      setSessionId(sid);
      return sid;
    } catch (e: any) {
      console.warn('[Chat] createSession failed (non-fatal):', e?.message);
      return '';
    }
  }, [sessionId, user?.id, categoryId]);

  // ── Complaint-file prompt trigger (after ≥6 messages and not yet shown) ──────
  const maybePromptComplaint = useCallback((msgCount: number) => {
    if (!complaintShown && msgCount >= 6) {
      setComplaintShown(true);
      setTimeout(() => setShowComplaintModal(true), 800);
    }
  }, [complaintShown]);

  // ── Send message ──────────────────────────────────────────────────────────
  const handleSendMessage = async (text: string) => {
    const userMsg: Message = { id: Date.now().toString(), text, isUser: true, timestamp: now() };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    conversationHistory.current.push({ role: 'user', content: text });

    try {
      // DB persistence is fire-and-forget — never let it block or throw
      const sidPromise = ensureSession(text);

      // Run RAG and DB persist in parallel
      const result = await ragChat(conversationHistory.current, text);
      conversationHistory.current.push({ role: 'assistant', content: result.answer });

      const topSource  = result.sources[0];
      const lawRef = topSource
        ? `${topSource.articleRef} — ${topSource.rightName}${topSource.laws.length ? ` | ${topSource.laws.slice(0, 2).join(', ')}` : ''}`
        : undefined;

      // Persist messages after RAG (non-blocking)
      sidPromise.then(sid => {
        if (!sid) return;
        appendMessage(sid, 'user', text).catch(() => {});
        appendMessage(sid, 'assistant', result.answer, lawRef).catch(() => {});
      }).catch(() => {});

      const aiMsg: Message = {
        id:               (Date.now() + 1).toString(),
        text:             result.answer,
        isUser:           false,
        timestamp:        now(),
        lawReference:     lawRef,
        followUpQuestions: result.followUpQuestions,
      };
      setMessages(prev => {
        const next = [...prev, aiMsg];
        maybePromptComplaint(next.length);
        return next;
      });
    } catch (err: any) {
      console.error('[Chat] handleSendMessage error:', err?.message, err);
      const msg = err?.message || '';
      const friendly = msg.includes('timed out')
        ? 'The AI is taking too long to respond. Please try again in a moment.'
        : msg.includes('Embedding')
        ? `Embedding error: ${msg}`
        : msg.includes('Vector search')
        ? `Search error: ${msg}`
        : `Error: ${msg || 'Unknown error'}`;
      Alert.alert('Error', friendly, [{ text: 'OK' }]);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Save / bookmark ───────────────────────────────────────────────────────
  const handleSave = async () => {
    if (isSaved) {
      Alert.alert('Already Saved', 'This consultation is already in your saved list.');
      return;
    }
    if (!user?.id) {
      Alert.alert('Sign in required', 'Please sign in to save consultations.');
      return;
    }
    if (messages.length < 2) {
      Alert.alert('Nothing to save', 'Have a conversation first, then save it.');
      return;
    }
    try {
      const userMessages = messages.filter(m => m.isUser);
      const title   = userMessages[0]?.text.slice(0, 60) || `${categoryId} Law Consultation`;
      const summary = messages.filter(m => !m.isUser).slice(1, 2)[0]?.text.slice(0, 120) || '';

      // Ensure a session row exists — create one now if it was never created
      let sid = sessionId;
      if (!sid) {
        try {
          sid = await createSession(user.id, categoryId, title);
          setSessionId(sid);
          // Persist the existing messages retroactively
          for (const msg of messages) {
            if (msg.id === 'welcome') continue;
            await appendMessage(sid, msg.isUser ? 'user' : 'assistant', msg.text, msg.lawReference).catch(() => {});
          }
        } catch (e: any) {
          console.warn('[Chat] session create on save failed:', e?.message);
          Alert.alert('Error', 'Could not create session. Please try again.');
          return;
        }
      }

      await saveConsultation(user.id, sid, title, categoryId, summary);
      setIsSaved(true);
      Alert.alert('Saved ✓', 'Added to your saved consultations.', [{ text: 'OK' }]);
    } catch (e: any) {
      console.warn('[Chat] save error:', e?.message);
      Alert.alert('Error', 'Could not save. Please try again.');
    }
  };

  const handleOffTopic = () => {
    Animated.sequence([
      Animated.timing(headerShakeAnim, { toValue: -8, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  8, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue: -6, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  6, duration: 80, useNativeDriver: true }),
      Animated.timing(headerShakeAnim, { toValue:  0, duration: 80, useNativeDriver: true }),
    ]).start();
    Alert.alert('Off-topic', "I'm specialised in Nepal civil rights law. Please ask something within that scope.", [{ text: 'Got it' }]);
  };

  // ── Pre-fill incident description from chat messages ─────────────────────
  const buildIncidentDescription = (): string => {
    const userMsgs = messages.filter(m => m.isUser).map(m => m.text);
    return userMsgs.join(' ');
  };

  // ── Open the report modal and pre-fill incident ───────────────────────────
  const openComplaintModal = () => {
    setUjuriIncident(buildIncidentDescription());
    setShowComplaintModal(true);
  };

  // ── Generate the final Nepal-Police-format ujuri text ────────────────────
  const buildUjuriText = (): string => {
    const today = new Date().toLocaleDateString('en-NP', { year: 'numeric', month: 'long', day: 'numeric' });
    return `उजुरी फाराम / COMPLAINT FORM
Nepal Police — Ujuri / Gunaso
===============================

मिति / Date         : ${today}
दर्ता नं / Ref No   : NLA-${Date.now().toString().slice(-6)}

उजुरीकर्ताको विवरण / COMPLAINANT DETAILS
------------------------------------------
नाम / Name          : ${ujuriName || '________________________'}
ठेगाना / Address    : ${ujuriAddress || '________________________'}
सम्पर्क / Phone     : ${ujuriPhone || '________________________'}

उजुरी विरुद्ध / COMPLAINT AGAINST
------------------------------------
व्यक्ति / Person    : ${ujuriAgainst || '________________________'}

घटनाको विवरण / INCIDENT DETAILS
----------------------------------
घटना मिति / Date    : ${ujuriDate || '________________________'}
घटनास्थल / Place   : ${ujuriPlace || '________________________'}

घटनाको विस्तृत विवरण / DESCRIPTION OF INCIDENT:
${ujuriIncident || '(Describe the incident in detail)'}

माग / RELIEF SOUGHT:
उपर्युक्त घटनाको सम्बन्धमा कानुनबमोजिम आवश्यक कारबाही गरिपाउँ भनी यो उजुरी दिएको छु।
(I hereby request appropriate legal action to be taken as per the law.)

घोषणा / DECLARATION:
माथि उल्लिखित सबै कुरा साँचो हो भनी म घोषणा गर्दछु।
(I declare that the above information is true and correct.)

दस्तखत / Signature : _______________________
नाम / Name          : ${ujuriName || '________________________'}
मिति / Date         : ${today}

---
⚠ Generated by Nepal Legal Adviser. Fill blanks, sign and submit to your
  nearest Police Station or via Nepal Police online portal.`;
  };

  // ── Open all-lawyers modal (stays within chat screen — no navigation) ────────
  const openAllLawyers = async () => {
    setShowAllLawyersModal(true);
    if (allLawyers.length === 0) {
      setAllLawyersLoading(true);
      try {
        const data = await fetchApprovedLawyers();
        setAllLawyers(data);
      } catch {}
      setAllLawyersLoading(false);
    }
  };

  // ── Save complaint to phone — no share sheet ──────────────────────────────
  const [downloading, setDownloading] = useState(false);
  const downloadComplaint = async () => {
    setDownloading(true);
    const ujuriText = buildUjuriText();
    const safeName  = `Nepal_Ujuri_${(ujuriName || 'Complaint').replace(/\s+/g, '_')}_${Date.now()}`;

    try {
      if (Platform.OS === 'android') {
        // ── Android: use Storage Access Framework — opens the system FOLDER
        //    PICKER (Downloads, Documents, SD card …) — NO share sheet at all ──
        const SAF = FileSystem.StorageAccessFramework;

        // Ask the user to pick a destination folder
        const dirResult = await SAF.requestDirectoryPermissionsAsync();
        if (!dirResult.granted) {
          // User pressed Back — silently abort
          setDownloading(false);
          return;
        }

        // Write as plain text (universally readable, no app compatibility issues)
        const fileUri = await SAF.createFileAsync(
          dirResult.directoryUri,
          `${safeName}.txt`,
          'text/plain',
        );
        await SAF.writeAsStringAsync(fileUri, ujuriText, {
          encoding: FileSystem.EncodingType.UTF8,
        });

        Alert.alert(
          '✅ Saved!',
          'Your complaint has been saved as a text file in the folder you selected.',
        );

      } else {
        // ── iOS: write to Documents then open the native "Save to Files" sheet ─
        const destUri = `${FileSystem.documentDirectory}${safeName}.txt`;
        await FileSystem.writeAsStringAsync(destUri, ujuriText, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(destUri, {
            mimeType:    'text/plain',
            dialogTitle: 'Save Complaint to Files',
            UTI:         'public.plain-text',
          });
        } else {
          Alert.alert('Saved', `File saved to:\n${destUri}`);
        }
      }
    } catch (err: any) {
      console.warn('[Download] error:', err?.message);
      // Fallback — clipboard
      try {
        await Clipboard.setStringAsync(ujuriText);
        Alert.alert(
          'Copied to clipboard',
          'Could not write the file. The complaint text has been copied — paste it into any notes or email app.',
        );
      } catch {
        Alert.alert('Error', err?.message ?? 'Could not save the complaint.');
      }
    } finally {
      setDownloading(false);
    }
  };

  // ── Copy ujuri text to clipboard ─────────────────────────────────────────
  const [copied, setCopied] = useState(false);
  const copyToClipboard = async () => {
    const text = buildUjuriText();
    try {
      await Clipboard.setStringAsync(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      Alert.alert('Copy failed', 'Please long-press the document text to copy manually.');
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
          onLockToggle={() => setIsCategoryLocked(v => !v)}
          onBackPress={() => router.back()}
          onGenerateReport={openComplaintModal}
          hasMessages={messages.length > 1}
          topInset={insets.top}
        />
      </Animated.View>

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
        <ChatInput
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          categoryId={categoryId}
          onOffTopic={isCategoryLocked ? handleOffTopic : undefined}
        />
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

      {/* ── Step 1 : Fill Ujuri Form ─────────────────────────────────────────── */}
      <Modal
        visible={showComplaintModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowComplaintModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.complaintModal, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <LinearGradient colors={GRADIENTS.primary as any} style={styles.complaintHeader}>
              <MaterialCommunityIcons name="shield-account" size={32} color="#fff" />
              <Text style={styles.complaintHeaderTitle}>उजुरी / Complaint Form</Text>
              <Text style={styles.complaintHeaderSub}>Nepal Police — Ujuri / Gunaso</Text>
            </LinearGradient>

            <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.complaintBody}>

                {/* Section: Complainant */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>उजुरीकर्ता / Complainant</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>नाम / Full Name *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriName} onChangeText={setUjuriName} placeholder="Your full name" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>ठेगाना / Address *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriAddress} onChangeText={setUjuriAddress} placeholder="District, Municipality, Ward No." placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>सम्पर्क नं / Phone *</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriPhone} onChangeText={setUjuriPhone} placeholder="98XXXXXXXX" keyboardType="phone-pad" placeholderTextColor={colors.placeholder} />

                {/* Section: Against whom */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>उजुरी विरुद्ध / Complaint Against</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>व्यक्ति / Name of accused / party</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriAgainst} onChangeText={setUjuriAgainst} placeholder="Name of person / organisation" placeholderTextColor={colors.placeholder} />

                {/* Section: Incident */}
                <Text style={[styles.ujuriSection, { color: COLORS.primary }]}>घटनाको विवरण / Incident Details</Text>
                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटना मिति / Date of Incident</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriDate} onChangeText={setUjuriDate} placeholder="e.g. 2081-03-15" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटनास्थल / Place of Incident</Text>
                <TextInput style={[styles.ujuriInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriPlace} onChangeText={setUjuriPlace} placeholder="Location where incident occurred" placeholderTextColor={colors.placeholder} />

                <Text style={[styles.ujuriLabel, { color: colors.textSecond }]}>घटनाको विस्तृत विवरण / Description *</Text>
                <TextInput
                  style={[styles.ujuriInput, styles.ujuriTextArea, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
                  value={ujuriIncident} onChangeText={setUjuriIncident}
                  placeholder="Describe the incident in detail…"
                  placeholderTextColor={colors.placeholder}
                  multiline numberOfLines={5} textAlignVertical="top"
                />

                <Text style={[styles.complaintNote, { color: colors.textMuted }]}>
                  ⚠️ Fields marked * are required. The incident description has been pre-filled from your chat.
                </Text>

                <View style={styles.complaintActions}>
                  <TouchableOpacity style={[styles.complaintBtnSecondary, { borderColor: colors.border }]}
                    onPress={() => setShowComplaintModal(false)} activeOpacity={0.8}>
                    <Text style={[styles.complaintBtnSecondaryText, { color: colors.textSecond }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.complaintBtnPrimary}
                    onPress={() => {
                      if (!ujuriName.trim() || !ujuriAddress.trim() || !ujuriPhone.trim() || !ujuriIncident.trim()) {
                        Alert.alert('Required Fields', 'Please fill in Name, Address, Phone and Incident Description.');
                        return;
                      }
                      setShowComplaintModal(false);
                      setTimeout(() => setShowFormalReport(true), 300);
                    }}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="file-sign" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.complaintBtnPrimaryText}>Preview Complaint</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Step 2 : Final Nepal-Police Ujuri Document ──────────────────────── */}
      <Modal
        visible={showFormalReport}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFormalReport(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.complaintModal, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <LinearGradient colors={['#1E3A8A', '#0F172A']} style={styles.complaintHeader}>
              <MaterialCommunityIcons name="file-sign" size={32} color="#fff" />
              <Text style={styles.complaintHeaderTitle}>उजुरी फाराम / Ujuri Form</Text>
              <Text style={styles.complaintHeaderSub}>Ready-to-Submit · Nepal Police Format</Text>
            </LinearGradient>

            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
              <View style={styles.complaintBody}>

                {/* Badges */}
                <View style={styles.formalBadgeRow}>
                  <View style={[styles.formalBadge, { backgroundColor: 'rgba(16,185,129,0.1)', borderColor: 'rgba(16,185,129,0.3)' }]}>
                    <MaterialCommunityIcons name="check-circle" size={14} color="#10B981" />
                    <Text style={[styles.formalBadgeText, { color: '#10B981' }]}>Ready to Submit</Text>
                  </View>
                  <View style={[styles.formalBadge, { backgroundColor: 'rgba(30,58,138,0.08)', borderColor: 'rgba(30,58,138,0.2)' }]}>
                    <MaterialCommunityIcons name="shield-star" size={14} color={COLORS.primary} />
                    <Text style={[styles.formalBadgeText, { color: COLORS.primary }]}>Nepal Police Format</Text>
                  </View>
                </View>

                {/* Document preview */}
                <View style={[styles.formalDocBox, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                  <Text style={[styles.formalDocText, { color: colors.text }]}>
                    {buildUjuriText()}
                  </Text>
                </View>

                <Text style={[styles.complaintNote, { color: colors.textMuted }]}>
                  ✏️ Print, sign and submit to your nearest Police Station — or file online via Nepal Police portal below.
                </Text>

                {/* Step instruction banner */}
                <View style={styles.stepBanner}>
                  <View style={styles.stepItem}>
                    <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
                    <Text style={[styles.stepText, { color: colors.textSecond }]}>Copy the complaint text below</Text>
                  </View>
                  <View style={styles.stepDivider} />
                  <View style={styles.stepItem}>
                    <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
                    <Text style={[styles.stepText, { color: colors.textSecond }]}>Open Nepal Police portal</Text>
                  </View>
                  <View style={styles.stepDivider} />
                  <View style={styles.stepItem}>
                    <View style={styles.stepNum}><Text style={styles.stepNumText}>3</Text></View>
                    <Text style={[styles.stepText, { color: colors.textSecond }]}>Paste into the description field</Text>
                  </View>
                </View>

                {/* Action row: Save to Phone + Copy side by side */}
                <View style={styles.downloadRow}>
                  <TouchableOpacity
                    style={[styles.downloadBtn, downloading && { opacity: 0.7 }]}
                    onPress={downloadComplaint}
                    disabled={downloading}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name={downloading ? 'loading' : 'folder-download'} size={18} color="#fff" />
                    <Text style={styles.downloadBtnText}>{downloading ? 'Saving…' : 'Save to Phone'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.copyBtnSmall, copied && styles.copyBtnDone]}
                    onPress={copyToClipboard}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name={copied ? 'check' : 'content-copy'} size={18} color="#fff" />
                    <Text style={styles.downloadBtnText}>{copied ? 'Copied!' : 'Copy Text'}</Text>
                  </TouchableOpacity>
                </View>

                {/* Nepal Police online portal link */}
                <TouchableOpacity
                  style={styles.policePortalBtn}
                  onPress={() => Linking.openURL('https://www.nepalpolice.gov.np/ujuri-gunaso-form/')}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons name="shield-check" size={18} color="#fff" />
                  <Text style={styles.policePortalText}>File Online — Nepal Police Portal</Text>
                  <MaterialCommunityIcons name="open-in-new" size={15} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>

                <View style={[styles.complaintActions, { marginTop: 8 }]}>
                  <TouchableOpacity style={[styles.complaintBtnSecondary, { borderColor: colors.border }]}
                    onPress={() => { setShowFormalReport(false); setTimeout(() => setShowComplaintModal(true), 300); }}
                    activeOpacity={0.8}>
                    <Text style={[styles.complaintBtnSecondaryText, { color: colors.textSecond }]}>← Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.complaintBtnPrimary, { backgroundColor: '#059669' }]}
                    onPress={() => {
                      setShowFormalReport(false);
                      Alert.alert('✅ Complaint Prepared', 'Take a screenshot of this form or use the Nepal Police online portal to submit your complaint.', [{ text: 'OK' }]);
                    }}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="check-bold" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.complaintBtnPrimaryText}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function now() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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

  // ── Complaint Modal ──────────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  complaintModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  complaintHeader: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 24,
    gap: 6,
  },
  complaintHeaderTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 6,
  },
  complaintHeaderSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
  },
  complaintBody: {
    padding: 20,
  },
  complaintDesc: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 14,
  },
  complaintPreview: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  complaintPreviewText: {
    fontSize: 11,
    lineHeight: 17,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  complaintNote: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 20,
  },
  complaintActions: {
    flexDirection: 'row',
    gap: 10,
  },
  complaintBtnSecondary: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  complaintBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  complaintBtnPrimary: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  complaintBtnPrimaryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },

  // ── Formal Report ────────────────────────────────────────────────────────────
  formalBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  formalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  formalBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  formalDocBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  formalDocText: {
    fontSize: 11.5,
    lineHeight: 18,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },

  // ── Ujuri Form fields ────────────────────────────────────────────────────────
  ujuriSection: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ujuriLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  ujuriInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 10,
  },
  ujuriTextArea: {
    minHeight: 90,
    paddingTop: 10,
  },

  // ── 3-step instruction banner ─────────────────────────────────────────────────
  stepBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(30,58,138,0.06)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(30,58,138,0.12)',
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  stepText: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 13,
  },
  stepDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(30,58,138,0.15)',
    marginHorizontal: 4,
  },

  // ── Download + Copy row ──────────────────────────────────────────────────────
  downloadRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  downloadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 13,
  },
  copyBtnSmall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
  },
  copyBtnDone: {
    backgroundColor: '#059669',
  },
  downloadBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },

  // ── Nepal Police portal button ───────────────────────────────────────────────
  policePortalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  policePortalText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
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

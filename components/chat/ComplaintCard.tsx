import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ChatSession, listSessions, loadMessages } from '../../utils/chatHistory';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import ComplaintDraft from './ComplaintDraft';

function ChatPicker({ userId, onSelect }: { userId: string; onSelect: (text: string) => void }) {
  const { colors } = useTheme();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [status, setStatus] = useState('Loading chats…');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function read() {
      try {
        if (selected === null) {
          const chats = await listSessions(userId);
          if (!active) return;
          setSessions(chats);
          setStatus(chats.length ? 'Choose a chat to import your messages.' : 'No chats yet. Start a chat or create a draft manually.');
        } else {
          const rows = await loadMessages(selected, userId);
          if (!active) return;
          const text = rows.filter(m => m.role === 'user').map(m => m.content.trim()).filter(Boolean).join('\n\n');
          if (text) return onSelect(text);
          setStatus('No messages from you in this chat. Choose another chat.');
        }
      } catch {
        if (active) setStatus('Could not load chat history. Close the list and try again.');
      }
    }
    read();
    return () => { active = false; };
  }, [userId, selected, onSelect]);

  return (
    <View>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecond }}>{status}</Text>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
        {sessions.map(chat => (
          <TouchableOpacity key={chat.id} accessibilityRole="button" style={[styles.row, { borderColor: colors.border }]}
            onPress={() => {
              if (chat.id === selected) return;
              setStatus('Loading messages…');
              setSelected(chat.id);
            }}>
            <Text numberOfLines={1} style={{ color: colors.text }}>{chat.title}</Text>
            <Text style={{ color: colors.textMuted }}>{new Date(chat.updated_at).toLocaleString()}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

export default function ComplaintCard({ userId }: { userId?: string }) {
  const { colors } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.heading}>
        <MaterialCommunityIcons name="file-document-edit-outline" size={26} color={colors.text} />
        <Text style={[styles.title, { color: colors.text }]}>Prepare Police Complaint (उजुरी)</Text>
      </View>
      <Text style={{ color: colors.textSecond }}>Prepare an editable draft. Nothing is sent to police.</Text>
      <View style={styles.actions}>
        <TouchableOpacity accessibilityRole="button" style={[styles.action, { backgroundColor: COLORS.primary }]}
          onPress={() => setDraft('')}>
          <Text style={[styles.label, { color: '#fff' }]}>Create Manually</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={[styles.action, { borderWidth: 1, borderColor: colors.border }]}
          onPress={() => setChoosing(!choosing)}>
          <Text style={[styles.label, { color: colors.text }]}>{choosing ? 'Close Chat List' : 'Generate from Chat'}</Text>
        </TouchableOpacity>
      </View>
      {draft !== null ? (
        <ComplaintDraft initialText={draft} onClose={() => { setChoosing(false); setDraft(null); }} />
      ) : choosing && (userId
        ? <ChatPicker userId={userId} onSelect={setDraft} />
        : <Text style={{ color: colors.textSecond }}>Sign in to use your chat history.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 18, gap: 12, ...SHADOWS.small },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 17, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center', borderRadius: 12 },
  label: { textAlign: 'center', fontWeight: '600', fontSize: 13 },
  row: { paddingVertical: 12, borderBottomWidth: 1, gap: 4 },
});

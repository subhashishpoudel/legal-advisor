import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ChatSession, listSessions, loadMessages } from '../../utils/chatHistory';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import { Complaint, deleteComplaint, listComplaints } from '../../utils/complaints';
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

function SavedComplaints({ userId, onEdit }: { userId: string; onEdit: (draft: Complaint) => void }) {
  const { colors } = useTheme();
  const [rows, setRows] = useState<Complaint[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(React.useCallback(() => {
    let active = true;
    setError('');
    setConfirm(null);
    setRows(null);
    listComplaints(userId).then(data => {
      if (active) setRows(data);
    }).catch(() => {
      if (active) setError('Could not load drafts. Close the list and try again.');
    });
    return () => { active = false; };
  }, [userId]));

  async function remove(id: string) {
    setBusy(true);
    setError('');
    try {
      setRows(await deleteComplaint(userId, id));
      setConfirm(null);
    } catch {
      setError('Could not delete the draft. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      {!!error && <Text accessibilityRole="alert" style={{ color: '#DC2626' }}>{error}</Text>}
      {!rows && !error && <Text style={{ color: colors.textSecond }}>Loading drafts…</Text>}
      {rows?.length === 0 && <Text style={{ color: colors.textSecond }}>No saved drafts on this device.</Text>}
      {rows?.map(row => (
        <View key={row.id} style={[styles.row, { borderColor: colors.border }]}>
          <Text numberOfLines={1} style={[styles.title, { flex: undefined, color: colors.text }]}>
            {row.incident.trim() || row.place.trim() || 'Untitled draft'}
          </Text>
          <Text style={{ color: colors.textSecond }}>Updated {new Date(row.updatedAt).toLocaleString()}</Text>
          {confirm === row.id && <Text style={{ color: colors.text }}>Permanently delete this draft?</Text>}
          <View style={styles.actions}>
            <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action}
              onPress={() => confirm === row.id ? setConfirm(null) : onEdit(row)}>
              <Text style={[styles.label, { color: colors.text }]}>{confirm === row.id ? 'Keep Draft' : 'View & Edit'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.action}
              onPress={() => confirm === row.id ? remove(row.id) : setConfirm(row.id)}>
              <Text style={[styles.label, { color: '#DC2626' }]}>{confirm === row.id ? 'Confirm Delete' : 'Delete'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
}

export default function ComplaintCard({ userId }: { userId?: string }) {
  const { colors } = useTheme();
  const [panel, setPanel] = useState<'chat' | 'saved' | null>(null);
  const choosing = panel === 'chat';
  const [original, setOriginal] = useState<Complaint>();
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  function closeEditor(didSave: boolean) {
    setOriginal(undefined);
    setDraft(null);
    setSaved(didSave);
    setPanel(didSave || original ? 'saved' : null);
  }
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
          onPress={() => { setSaved(false); setPanel(choosing ? null : 'chat'); }}>
          <Text style={[styles.label, { color: colors.text }]}>{choosing ? 'Close Chat List' : 'Generate from Chat'}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: panel === 'saved' }}
        style={[styles.heading, { minHeight: 44 }]}
        onPress={() => { setSaved(false); setPanel(panel === 'saved' ? null : 'saved'); }}>
        <MaterialCommunityIcons name="folder-outline" size={22} color={colors.text} />
        <Text style={[styles.title, { color: colors.text }]}>My Complaints (मेरो उजुरी)</Text>
        <MaterialCommunityIcons name={panel === 'saved' ? 'chevron-up' : 'chevron-down'} size={22} color={colors.text} />
      </TouchableOpacity>
      {draft !== null ? (
        <ComplaintDraft userId={userId} original={original} initialText={draft}
          onClose={() => closeEditor(false)} onSaved={() => closeEditor(true)} />
      ) : panel && (!userId
        ? <Text style={{ color: colors.textSecond }}>Sign in to use your chats and saved drafts.</Text>
        : choosing
          ? <ChatPicker userId={userId} onSelect={setDraft} />
          : <>
              {saved && <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>Draft saved on this device.</Text>}
              <SavedComplaints userId={userId} onEdit={row => { setOriginal(row); setDraft(''); }} />
            </>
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

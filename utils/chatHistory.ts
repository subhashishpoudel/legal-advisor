import { localMode } from './development';
import { demo } from './demoHistory';
import { ensurePlatformUser, supabase } from './supabase';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ChatSession {
  id: string;
  user_id: string;
  category_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessageRow {
  id: number;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  law_reference?: string | null;
  created_at: string;
}

export interface SavedConsultation {
  id: string;
  user_id: string;
  session_id: string;
  title: string;
  category_id: string;
  summary: string;
  saved_at: string;
}

// ── Sessions ──────────────────────────────────────────────────────────────────

/** Create a new chat session; returns the new session id. */
export async function createSession(
  userId: string,
  categoryId: string,
  title: string,
): Promise<string> {
  if (localMode) return demo.create(userId, categoryId, title);
  await ensurePlatformUser(userId);
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId, category_id: categoryId, title })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Fetch all sessions for the current user, newest first. */
export async function listSessions(userId: string): Promise<ChatSession[]> {
  if (localMode) return demo.sessions(userId);
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ChatSession[];
}

// ── Messages ──────────────────────────────────────────────────────────────────

/** Append a single message to a session. */
export async function appendMessage(
  sessionId: string,
  role: 'user' | 'assistant',
  content: string,
  lawReference?: string,
): Promise<void> {
  if (localMode) return demo.append(sessionId, role, content, lawReference);
  const { error } = await supabase.from('chat_messages').insert({
    session_id: sessionId,
    role,
    content,
    law_reference: lawReference ?? null,
  });
  if (error) throw error;
}

/** Load all messages for a session, oldest first. */
export async function loadMessages(sessionId: string, userId: string): Promise<ChatMessageRow[]> {
  if (localMode) return demo.read(sessionId, userId);
  const { error: accessError } = await supabase.from('chat_sessions')
    .select('id').eq('id', sessionId).eq('user_id', userId).single();
  if (accessError) throw accessError;
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true }).order('id', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ChatMessageRow[];
}

// ── Saved Consultations ───────────────────────────────────────────────────────

/** Bookmark a session as a saved consultation. */
export async function saveConsultation(
  userId: string,
  sessionId: string,
  title: string,
  categoryId: string,
  summary: string,
): Promise<void> {
  if (localMode) return demo.save(userId, sessionId, title, categoryId, summary);
  const { data: existing, error: checkError } = await supabase.from('saved_consultations')
    .select('id').eq('user_id', userId).eq('session_id', sessionId).limit(1);
  if (checkError) throw checkError;
  if (existing?.length) return;
  const { error } = await supabase.from('saved_consultations').insert({
    user_id: userId,
    session_id: sessionId,
    title,
    category_id: categoryId,
    summary,
  });
  if (error) throw error;
}

/** Remove a saved consultation bookmark. */
export async function unsaveConsultation(savedId: string, userId: string): Promise<void> {
  if (localMode) {
    if (!demo.saved(userId).some(item => item.id === savedId)) throw new Error('Bookmark unavailable');
    return demo.unsave(savedId);
  }
  const { error } = await supabase.from('saved_consultations').delete()
    .eq('id', savedId).eq('user_id', userId).select('id').single();
  if (error) throw error;
}

/** Fetch all saved consultations for a user, newest first. */
export async function listSaved(userId: string): Promise<SavedConsultation[]> {
  if (localMode) return demo.saved(userId);
  const { data, error } = await supabase
    .from('saved_consultations')
    .select('*')
    .eq('user_id', userId)
    .order('saved_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SavedConsultation[];
}

export async function touchSession(sessionId: string) {
  if (localMode) return;
  const { error } = await supabase.from('chat_sessions')
    .update({ updated_at: new Date().toISOString() }).eq('id', sessionId).select('id').single();
  if (error) throw error;
}

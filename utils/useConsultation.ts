import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { appendMessage, createSession, loadMessages, saveConsultation, touchSession } from './chatHistory';
import { getWelcomeMessage, ragChat, type ChatMessage } from './ragChat';
import { offTopic } from './chatRules';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: string;
  lawReference?: string;
  followUpQuestions?: string[];
}
const time = (date = new Date()) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
type Stage = 'create' | 'question' | 'order' | 'answer' | 'reply' | 'finish';
interface Turn {
  text: string;
  stage: Stage;
  history: ChatMessage[];
  reply?: Message;
  locked: boolean;
}
const errors: Record<Stage, string> = {
  create: 'Could not start a consultation.',
  question: 'Question could not be saved.',
  order: 'Question saved. Could not refresh history order.',
  answer: 'Question saved. The answer service is unavailable.',
  reply: 'Could not save the reply.',
  finish: 'Reply saved. Could not refresh history order.',
};

export function useConsultation(userId: string, category: string, resumeId: string | undefined,
  locked: boolean, onOffTopic: () => void) {
  const [messages, setMessages] = useState<Message[]>(() => [{
    id: 'welcome', text: getWelcomeMessage(category), isUser: false, timestamp: time(),
  }]);
  const [isLoading, setLoading] = useState(Boolean(resumeId));
  const [failure, setFailure] = useState('');
  const [isSaved, setSaved] = useState(false);
  const session = useRef(resumeId);
  const pending = useRef<Turn | null>(null);
  const busy = useRef(false);
  const active = useRef(true);
  const loadingFailed = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let disposed = false;
    active.current = true;
    if (resumeId && userId) {
      setLoading(true);
      loadMessages(resumeId, userId).then(rows => {
        if (disposed) return;
        loadingFailed.current = false;
        const items = rows.map(r => ({
          id: String(r.id), isUser: r.role === 'user', text: r.content,
          timestamp: time(new Date(r.created_at)), lawReference: r.law_reference ?? undefined,
        }));
        if (items.length) setMessages(items);
        const last = rows[rows.length - 1];
        if (last?.role === 'user') {
          pending.current = { stage: 'answer', text: last.content, locked: false,
            history: rows.map(r => ({ role: r.role, content: r.content })) };
          setFailure('This question has no saved reply.');
        }
      }).catch(() => {
        if (disposed) return;
        loadingFailed.current = true;
        setFailure('Could not reopen this consultation.');
      }).finally(() => { if (!disposed) setLoading(false); });
    }
    return () => { disposed = true; active.current = false; };
  }, [resumeId, userId, attempt]);

  // Keep the last confirmed step so retrying a model request never resends the question.
  async function run(turn: Turn) {
    if (busy.current || !userId) return;
    busy.current = true;
    pending.current = turn;
    setLoading(true);
    setFailure('');
    try {
      if (turn.stage === 'create') {
        session.current = await createSession(userId, category, turn.text.slice(0, 60));
        turn.stage = 'question';
      }
      const id = session.current!;
      if (turn.stage === 'question') {
        await appendMessage(id, 'user', turn.text);
        turn.stage = 'order';
      }
      if (turn.stage === 'order') {
        await touchSession(id);
        turn.stage = 'answer';
      }
      if (turn.stage === 'answer') {
        if (!active.current) return;
        const result = await ragChat(turn.history, turn.text, category, turn.locked);
        if (!active.current) return;
        turn.reply = {
          id: 'reply-' + Date.now(), text: result.answer, isUser: false, timestamp: time(),
          lawReference: result.sources.map(s => '[' + s.number + '] ' + s.articleRef + ' — ' + s.rightName).join('\n') || undefined,
          followUpQuestions: result.followUpQuestions,
        };
        setMessages(prev => [...prev, turn.reply!]);
        turn.stage = 'reply';
      }
      if (turn.stage === 'reply') {
        await appendMessage(id, 'assistant', turn.reply!.text, turn.reply!.lawReference);
        turn.stage = 'finish';
      }
      await touchSession(id);
      pending.current = null;
    } catch (error) {
      if (!active.current) return;
      const message = error instanceof Error ? error.message : '';
      const code = (error as { code?: string } | null)?.code;
      if (turn.stage === 'create' && message === 'Inactive platform account') {
        setFailure('Your account is inactive. Contact the administrator.');
      } else if (turn.stage === 'create' && (message === 'Clerk session unavailable' ||
        code === 'PGRST301' || code === 'PGRST303' || code === '42501')) {
        setFailure('Supabase could not authorize this chat. Sign in again. If it persists, check the Clerk integration.');
      } else {
        setFailure(errors[turn.stage]);
      }
    } finally {
      busy.current = false;
      if (active.current) setLoading(false);
    }
  }

  function handleSendMessage(raw: string) {
    const text = raw.trim();
    if (!text || !userId || busy.current || isLoading || failure || pending.current) return false;
    if (locked && offTopic(text, category)) { onOffTopic(); return false; }
    const next = [...messages, { id: 'ask-' + Date.now(), text, isUser: true, timestamp: time() }];
    setMessages(next);
    void run({ text, locked, stage: session.current ? 'question' : 'create',
      history: next.filter(m => m.id !== 'welcome').map(m => ({
        role: m.isUser ? 'user' : 'assistant', content: m.text,
      })),
    });
    return true;
  }

  function retry() {
    if (loadingFailed.current) {
      setFailure('');
      setAttempt(n => n + 1);
    } else if (pending.current) {
      if (pending.current.stage === 'answer') {
        if (locked && offTopic(pending.current.text, category)) return onOffTopic();
        pending.current.locked = locked;
      }
      void run(pending.current);
    }
  }

  async function handleSave() {
    if (busy.current || isLoading || isSaved) return;
    const title = messages.find(m => m.isUser)?.text.slice(0, 60);
    if (!session.current || !title || failure) return Alert.alert('Finish a conversation before saving.');
    busy.current = true;
    setLoading(true);
    try {
      const summary = messages.find(m => !m.isUser && m.id !== 'welcome')?.text.slice(0, 120) ?? '';
      await saveConsultation(userId, session.current, title, category, summary);
      if (active.current) { setSaved(true); Alert.alert('Saved to consultations'); }
    } catch {
      if (active.current) Alert.alert('Could not save', 'Tap the bookmark to retry.');
    } finally {
      busy.current = false;
      if (active.current) setLoading(false);
    }
  }
  return { messages, isLoading, failure, retry, handleSendMessage, handleSave, isSaved };
}

import type { ChatSession, ChatMessageRow, SavedConsultation } from './chatHistory';

let sequence = 0;
let clock = 0;
const stamp = () => new Date(clock = Math.max(Date.now(), clock + 1)).toISOString();
const sessions = new Map<string, ChatSession>();
const rows: ChatMessageRow[] = [];
const bookmarks: SavedConsultation[] = [];

export const demo = {
  clear() {
    sessions.clear();
    rows.length = bookmarks.length = 0;
  },
  create(user_id: string, category_id: string, title: string) {
    const id = 'local-' + ++sequence;
    const created_at = stamp();
    sessions.set(id, { id, user_id, category_id, title, created_at, updated_at: created_at });
    return id;
  },
  sessions(userId: string) {
    return Array.from(sessions.values()).filter(s => s.user_id === userId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },
  append(session_id: string, role: ChatMessageRow['role'], content: string, law_reference?: string) {
    const session = sessions.get(session_id);
    if (!session) throw new Error('Demo session expired');
    session.updated_at = stamp();
    rows.push({ id: ++sequence, session_id, role, content, law_reference, created_at: session.updated_at });
  },
  read(id: string, userId: string) {
    if (sessions.get(id)?.user_id !== userId) throw new Error('Demo session unavailable');
    return rows.filter(row => row.session_id === id);
  },
  save(user_id: string, session_id: string, title: string, category_id: string, summary: string) {
    if (sessions.get(session_id)?.user_id !== user_id) throw new Error('Demo session unavailable');
    if (!bookmarks.some(b => b.session_id === session_id)) {
      bookmarks.unshift({ id: String(++sequence), session_id, user_id, title, category_id, summary, saved_at: stamp() });
    }
  },
  saved(userId: string) { return bookmarks.filter(b => b.user_id === userId); },
  unsave(id: string) {
    const i = bookmarks.findIndex(b => b.id === id);
    if (i >= 0) bookmarks.splice(i, 1);
  },
};

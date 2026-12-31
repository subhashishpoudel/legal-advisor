import { readPreference, writePreference } from './preferences';

const fields = ['name', 'phone', 'address', 'against', 'incident', 'date', 'place'] as const;
export type ComplaintFields = Record<typeof fields[number], string>;
export type Complaint = ComplaintFields & { id: string; createdAt: number; updatedAt: number };

function key(userId: string) {
  if (!userId) throw new Error('Sign in to access drafts.');
  return '-complaints-v1-' + encodeURIComponent(userId);
}

export async function listComplaints(userId: string): Promise<Complaint[]> {
  const raw = await readPreference(key(userId));
  if (raw === null) return [];
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows) || !rows.every(row => row && typeof row.id === 'string' &&
    Number.isFinite(row.createdAt) && Number.isFinite(row.updatedAt) &&
    fields.every(field => typeof row[field] === 'string'))) {
    throw new Error('Cannot read saved complaints.');
  }
  return rows;
}

export async function saveComplaint(userId: string, values: ComplaintFields, createdAt: number, original?: Complaint) {
  const rows = await listComplaints(userId);
  if (original && !rows.some(row => row.id === original.id && row.updatedAt === original.updatedAt)) {
    throw new Error('Draft changed or deleted.');
  }
  const now = Date.now();
  const draft = {
    ...values, id: original?.id ?? now + '-' + Math.random().toString(36).slice(2),
    createdAt, updatedAt: now,
  };
  const next = [draft, ...rows.filter(row => row.id !== draft.id)];
  await writePreference(key(userId), JSON.stringify(next));
}

export async function deleteComplaint(userId: string, id: string) {
  const next = (await listComplaints(userId)).filter(row => row.id !== id);
  await writePreference(key(userId), JSON.stringify(next));
  return next;
}

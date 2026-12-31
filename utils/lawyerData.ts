import { localMode } from './development';
/**
 * lawyerData.ts
 * Real lawyer profiles fetched from Supabase — only admin-approved applications.
 * No dummy data.
 */

import { supabase } from './supabase';

export interface LawyerProfile {
  id: string;
  name: string;
  specialization: string;
  location: string;
  experience: string;   // e.g. "8 years"
  fee: string;          // e.g. "NPR 2,000 / hr"
  avatar: string;       // initials
  verified: true;
  phone: string;
  email: string;
  bio?: string;
  categories: string[]; // derived from specialization for matching
}

/** Map a specialization string to category IDs used in the chat router */
function specializationToCategories(spec: string): string[] {
  const s = spec.toLowerCase();
  const map: [string, string[]][] = [
    ['civil',       ['civil', 'property', 'land']],
    ['property',    ['property', 'land', 'civil']],
    ['land',        ['land', 'property', 'civil']],
    ['criminal',    ['criminal', 'theft', 'cybercrime']],
    ['family',      ['family', 'women', 'civil']],
    ['women',       ['women', 'family', 'civil']],
    ['employment',  ['employment', 'business', 'civil']],
    ['business',    ['business', 'employment', 'civil']],
    ['corporate',   ['business', 'employment', 'civil']],
    ['cyber',       ['cybercrime', 'business', 'criminal']],
    ['constitutional', ['civil', 'criminal', 'family']],
  ];
  for (const [keyword, cats] of map) {
    if (s.includes(keyword)) return cats;
  }
  return ['civil', 'criminal', 'family'];
}

/** Fetch all admin-approved lawyers from Supabase */
export async function fetchApprovedLawyers(): Promise<LawyerProfile[]> {
  if (localMode) return [];
  const { data, error } = await supabase
    .from('lawyer_applications')
    .select(
      'id, full_name, specialization, location, experience_years, consultation_fee, phone, email, bio, clerk_user_id'
    )
    .eq('status', 'approved')
    .order('experience_years', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((r: any) => {
    const initials = (r.full_name as string)
      .split(' ')
      .slice(0, 2)
      .map((w: string) => w[0]?.toUpperCase() ?? '')
      .join('');
    return {
      id:             r.id,
      name:           r.full_name,
      specialization: r.specialization,
      location:       r.location,
      experience:     `${r.experience_years} year${r.experience_years !== 1 ? 's' : ''}`,
      fee:            r.consultation_fee,
      avatar:         initials,
      verified:       true,
      phone:          r.phone,
      email:          r.email,
      bio:            r.bio ?? undefined,
      categories:     specializationToCategories(r.specialization),
    } satisfies LawyerProfile;
  });
}

/** Return approved lawyers relevant to a given category, up to `limit`. */
export async function getLawyersForCategory(
  categoryId: string,
  limit = 3,
): Promise<LawyerProfile[]> {
  const all = await fetchApprovedLawyers();
  const matched = all.filter(l => l.categories.includes(categoryId));
  if (matched.length >= limit) return matched.slice(0, limit);
  const rest = all.filter(l => !l.categories.includes(categoryId));
  return [...matched, ...rest].slice(0, limit);
}

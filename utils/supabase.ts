import { localMode } from './development';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl     = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!localMode && (!supabaseUrl || !supabaseAnonKey)) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env',
  );
}

type ClerkIdentity = {
  id: string;
  getToken: () => Promise<string | null>;
  name: string;
  email: string;
  registration?: Promise<void>;
};

let current: ClerkIdentity | undefined;

// Bind a token getter, not a token. Clerk handles renewal and sign-out.
export function bindClerk(identity: ClerkIdentity) {
  current = identity;
  return () => {
    if (current === identity) current = undefined;
  };
}

async function clerkToken() {
  const identity = current;
  if (!identity) return null;
  const token = await identity.getToken();
  if (!token || identity !== current) throw new Error('Clerk session unavailable');
  return token;
}

/**
 * Public Supabase client — safe to use in React Native / Expo client code.
 * Uses the anon key with Row Level Security enforced on the database.
 *
 * DO NOT use the service-role key here. Keep SUPABASE_SERVICE_ROLE_KEY
 * in .env and only reference it from server-side / edge functions.
 */
export const supabase = createClient(
  localMode ? 'https://local.invalid' : supabaseUrl,
  localMode ? 'development-only' : supabaseAnonKey, {
  ...(localMode ? {} : { accessToken: clerkToken }),
  ...(localMode ? { global: { fetch: async (): Promise<Response> => {
    throw new Error('Live database actions are disabled in local mode.');
  } } } : {}),
  auth: {
    // Expo / React Native has no browser storage; disable it so Supabase
    // does not try to call localStorage which doesn't exist on native.
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});


// Share the startup request with a first message sent before registration finishes.
// The RPC derives the user ID from the JWT and preserves existing roles and status.
export async function ensurePlatformUser(userId: string) {
  if (localMode) return;
  const identity = current;
  if (!identity || identity.id !== userId) throw new Error('Clerk session unavailable');
  if (!identity.registration) {
    identity.registration = (async () => {
      const { data, error } = await supabase.rpc('register_platform_user', {
        display_name: identity.name,
        contact_email: identity.email,
      });
      if (error) throw error;
      if (data?.status !== 'active') throw new Error('Inactive platform account');
    })().catch(error => {
      identity.registration = undefined;
      throw error;
    });
  }
  await identity.registration;
  if (current !== identity) throw new Error('Clerk session unavailable');
}

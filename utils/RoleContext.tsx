/**
 * RoleContext.tsx
 *
 * Provides the current user's role from Supabase `platform_users`.
 * This is the source of truth — Clerk publicMetadata.role may be stale
 * if it was not updated server-side after admin approval.
 *
 * Priority:  Supabase platform_users.role  >  Clerk publicMetadata.role  > 'user'
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useUser } from '@clerk/clerk-expo';
import { supabase } from './supabase';

type Role = 'user' | 'lawyer' | 'admin';

interface RoleContextValue {
  role: Role;
  isAdmin: boolean;
  isLawyer: boolean;
  loading: boolean;
  /** Call this to force a re-fetch (e.g. after admin approves a lawyer) */
  refresh: () => void;
}

const RoleContext = createContext<RoleContextValue>({
  role: 'user',
  isAdmin: false,
  isLawyer: false,
  loading: true,
  refresh: () => {},
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser();
  const [role, setRole]     = useState<Role>('user');
  const [loading, setLoading] = useState(true);
  const [tick, setTick]     = useState(0);

  const refresh = () => setTick(t => t + 1);

  useEffect(() => {
    if (!isLoaded) return;

    if (!user?.id) {
      setRole('user');
      setLoading(false);
      return;
    }

    // 1. Use Clerk metadata as immediate value (fast, no network)
    const clerkRole = (user.publicMetadata?.role as Role) ?? 'user';
    setRole(clerkRole);
    setLoading(false);

    // 2. Always fetch from Supabase for up-to-date role
    //    (Clerk metadata may be stale after admin approval)
    Promise.resolve(
      supabase
        .from('platform_users')
        .select('role')
        .eq('clerk_user_id', user.id)
        .single()
    )
      .then(({ data }) => {
        if (data?.role && data.role !== clerkRole) {
          setRole(data.role as Role);
        }
      })
      .catch(() => {
        // silently fall back to Clerk metadata value already set above
      });
  }, [user?.id, isLoaded, tick]);

  return (
    <RoleContext.Provider
      value={{
        role,
        isAdmin:  role === 'admin',
        isLawyer: role === 'lawyer',
        loading,
        refresh,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  return useContext(RoleContext);
}

import React, { createContext, useCallback, useContext, useRef } from 'react';
import { useRouter } from 'expo-router';

// Keep chat text and callbacks out of URLs and browser history.
type Launch = { text?: string; draftId?: string; onSaved?: () => void };
const LaunchContext = createContext<React.RefObject<Launch | null> | null>(null);

export function ComplaintProvider({ children }: React.PropsWithChildren) {
  const launch = useRef<Launch | null>(null);
  return <LaunchContext.Provider value={launch}>{children}</LaunchContext.Provider>;
}

export function useComplaintLaunch() {
  const launch = useContext(LaunchContext);
  if (!launch) throw new Error('Missing ComplaintProvider');
  return launch;
}

export function useOpenComplaint() {
  const launch = useComplaintLaunch();
  const router = useRouter();
  return useCallback((options: Launch = {}) => {
    launch.current = options;
    router.push(options.draftId
      ? { pathname: '/complaint', params: { draftId: options.draftId } }
      : '/complaint');
  }, [launch, router]);
}

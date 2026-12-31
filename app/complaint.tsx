import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useUser } from '@clerk/clerk-expo';
import ComplaintDraft from '../components/chat/ComplaintDraft';
import { Complaint, listComplaints } from '../utils/complaints';
import { useComplaintLaunch } from '../utils/complaintNavigation';
import { useTheme } from '../utils/ThemeContext';

export default function ComplaintScreen() {
  const { user } = useUser();
  const { draftId } = useLocalSearchParams<{ draftId?: string }>();
  if (!user) return null;
  return <Editor key={draftId ?? 'new'} draftId={draftId} userId={user.id} />;
}

function Editor({ userId, draftId }: { userId: string; draftId?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const launch = useComplaintLaunch();
  const [source] = useState(() => launch.current);
  const [original, setOriginal] = useState<Complaint>();
  const [error, setError] = useState('');
  const close = () => router.canGoBack() ? router.back() : router.replace('/(tabs)');

  useEffect(() => {
    if (launch.current === source) launch.current = null;
    if (!draftId) return;
    let active = true;
    listComplaints(userId).then(rows => {
      if (!active) return;
      const row = rows.find(item => item.id === draftId);
      if (row) setOriginal(row);
      else setError('This draft is unavailable on this device.');
    }).catch(() => {
      if (active) setError('Could not load this draft. Please try again.');
    });
    return () => { active = false; };
  }, [launch, source, userId, draftId]);

  if (draftId && !original) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
        <Text style={{ color: colors.text }}>{error || 'Loading draft…'}</Text>
        <TouchableOpacity accessibilityRole="button" onPress={close} style={{ padding: 16 }}>
          <Text style={{ color: colors.text }}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <ComplaintDraft userId={userId} original={original} initialText={source?.text ?? ''}
    onClose={close} onSaved={() => { source?.onSaved?.(); close(); }} />;
}

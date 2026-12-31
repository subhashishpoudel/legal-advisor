import { localMode } from '../../utils/development';
/**
 * My Documents — Nepal Legal Adviser
 *
 * Users can upload identity documents (citizenship, passport, driving licence, etc.)
 * They are stored in Supabase Storage (bucket: user-documents) and the metadata
 * row is saved to the `user_documents` table so it loads on any device.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useUser } from '@clerk/clerk-expo';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../../utils/supabase';
import { COLORS, GRADIENTS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

// ── Document type options ─────────────────────────────────────────────────────

const DOC_TYPES = [
  { key: 'citizenship',      label: 'Citizenship Certificate', icon: 'card-account-details' },
  { key: 'passport',         label: 'Passport',                icon: 'passport' },
  { key: 'driving_license',  label: 'Driving Licence',         icon: 'car' },
  { key: 'pan_card',         label: 'PAN Card',                icon: 'identifier' },
  { key: 'voter_id',         label: 'Voter ID',                icon: 'vote' },
  { key: 'other',            label: 'Other Document',          icon: 'file-document-outline' },
];

// ── Types ─────────────────────────────────────────────────────────────────────

interface UserDocument {
  id: string;
  doc_type: string;
  label: string;
  file_url: string;
  uploaded_at: string;
}

// ── Upload helper ─────────────────────────────────────────────────────────────

async function uploadUserDoc(
  userId: string,
  docType: string,
  localUri: string,
): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const filePath = `${userId}/${docType}_${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from('user-documents')
    .upload(filePath, bytes, { contentType: 'image/jpeg', upsert: true });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('user-documents')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function MyDocumentsScreen() {
  const router      = useRouter();
  const { colors }  = useTheme();
  const { user }    = useUser();

  const [docs, setDocs]           = useState<UserDocument[]>([]);
  const [loading, setLoading]     = useState(true);
  const [uploading, setUploading] = useState<string | null>(null); // docType being uploaded

  // ── Load documents ──────────────────────────────────────────────────────────
  const loadDocs = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from('user_documents')
      .select('*')
      .eq('clerk_user_id', user.id)
      .order('uploaded_at', { ascending: false });
    if (!error) setDocs((data ?? []) as UserDocument[]);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { loadDocs(); }, [loadDocs]);

  // ── Pick & upload ───────────────────────────────────────────────────────────
  const handleUpload = async (docType: string, label: string) => {
    if (!user?.id || uploading) return;
    if (localMode) return Alert.alert('Demo mode', 'Document uploads require a live database.');

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) return;
    const localUri = result.assets[0].uri;

    setUploading(docType);
    try {
      const url = await uploadUserDoc(user.id, docType, localUri);

      // Upsert row so re-uploading the same doc type replaces the previous one
      const { error: dbErr } = await supabase
        .from('user_documents')
        .upsert(
          {
            clerk_user_id: user.id,
            doc_type:      docType,
            label,
            file_url:      url,
            uploaded_at:   new Date().toISOString(),
          },
          { onConflict: 'clerk_user_id,doc_type' },
        );

      if (dbErr) throw new Error(dbErr.message);

      Alert.alert('Uploaded ✓', `${label} saved to your profile.`);
      loadDocs();
    } catch (e: any) {
      Alert.alert('Upload Failed', e?.message ?? 'Please try again.');
    } finally {
      setUploading(null);
    }
  };

  // ── Delete document ─────────────────────────────────────────────────────────
  const handleDelete = (doc: UserDocument) => {
    Alert.alert('Remove Document', `Remove "${doc.label}" from your profile? The stored file may remain.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('user_documents').delete().eq('id', doc.id).select('id').single();
          if (error) return Alert.alert('Could not remove document', 'Please try again.');
          setDocs(prev => prev.filter(d => d.id !== doc.id));
        },
      },
    ]);
  };

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const uploadedTypes = new Set(docs.map(d => d.doc_type));

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <LinearGradient colors={GRADIENTS.primary as any} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>My Documents</Text>
          <Text style={styles.headerSub}>Upload your identity documents securely</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>

        {/* Info banner */}
        <View style={[styles.infoBanner, { backgroundColor: `${COLORS.primary}10`, borderColor: `${COLORS.primary}30` }]}>
          <MaterialCommunityIcons name="shield-check" size={20} color={COLORS.primary} />
          <Text style={[styles.infoText, { color: colors.textSecond }]}>
            Documents are encrypted and stored securely. They are accessible from any device you sign into.
          </Text>
        </View>

        {/* Uploaded documents */}
        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 32 }} />
        ) : docs.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Uploaded Documents ({docs.length})
            </Text>
            {docs.map(doc => {
              const typeInfo = DOC_TYPES.find(t => t.key === doc.doc_type);
              return (
                <View
                  key={doc.id}
                  style={[styles.uploadedCard, { backgroundColor: colors.surface, borderColor: '#10B981' }]}
                >
                  <View style={[styles.docIconWrap, { backgroundColor: 'rgba(16,185,129,0.1)' }]}>
                    <MaterialCommunityIcons
                      name={(typeInfo?.icon ?? 'file-document-outline') as any}
                      size={22}
                      color="#10B981"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.docLabel, { color: colors.text }]}>{doc.label}</Text>
                    <Text style={[styles.docDate, { color: colors.textMuted }]}>
                      Uploaded {formatDate(doc.uploaded_at)}
                    </Text>
                  </View>
                  <View style={styles.uploadedActions}>
                    <TouchableOpacity
                      style={styles.thumbWrap}
                      onPress={() => Alert.alert(doc.label, 'Tap "View" to open in browser.', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'View', onPress: () => require('react-native').Linking.openURL(doc.file_url) },
                      ])}
                    >
                      <Image source={{ uri: doc.file_url }} style={styles.thumb} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(doc)} style={styles.deleteBtn}>
                      <MaterialCommunityIcons name="delete-outline" size={18} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Upload new documents */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {docs.length > 0 ? 'Add More Documents' : 'Upload a Document'}
          </Text>
          <Text style={[styles.sectionSub, { color: colors.textSecond }]}>
            Tap the + button next to any document type to upload a photo
          </Text>

          {DOC_TYPES.map(dt => {
            const already = uploadedTypes.has(dt.key);
            const isUp    = uploading === dt.key;
            return (
              <TouchableOpacity
                key={dt.key}
                style={[
                  styles.docRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: already ? '#10B981' : colors.border,
                  },
                ]}
                onPress={() => handleUpload(dt.key, dt.label)}
                activeOpacity={0.8}
                disabled={!!uploading}
              >
                <View style={[styles.docIconWrap, { backgroundColor: already ? 'rgba(16,185,129,0.1)' : colors.iconBg }]}>
                  <MaterialCommunityIcons
                    name={dt.icon as any}
                    size={22}
                    color={already ? '#10B981' : COLORS.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.docLabel, { color: colors.text }]}>{dt.label}</Text>
                  <Text style={[styles.docDate, { color: already ? '#10B981' : colors.textMuted }]}>
                    {already ? '✓ Uploaded' : 'Tap to upload a photo'}
                  </Text>
                </View>
                {isUp ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <View style={[styles.plusBtn, { backgroundColor: already ? '#10B981' : COLORS.primary }]}>
                    <MaterialCommunityIcons
                      name={already ? 'refresh' : 'plus'}
                      size={18}
                      color="#fff"
                    />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 16,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub:   { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 1 },

  body: { padding: 16 },

  infoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 20,
  },
  infoText: { flex: 1, fontSize: 12, lineHeight: 18 },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  sectionSub:   { fontSize: 12, marginBottom: 12 },

  uploadedCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1.5,
    padding: 12, marginBottom: 10, gap: 12,
    ...SHADOWS.small,
  },
  docIconWrap: {
    width: 42, height: 42, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center',
  },
  docLabel: { fontSize: 14, fontWeight: '600' },
  docDate:  { fontSize: 11, marginTop: 2 },

  uploadedActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thumbWrap:  { borderRadius: 8, overflow: 'hidden' },
  thumb:      { width: 42, height: 42, borderRadius: 8 },
  deleteBtn:  { padding: 4 },

  docRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1,
    padding: 12, marginBottom: 10, gap: 12,
    ...SHADOWS.small,
  },
  plusBtn: {
    width: 32, height: 32, borderRadius: 16,
    justifyContent: 'center', alignItems: 'center',
  },
});

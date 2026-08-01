import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';
import type { LawyerProfile } from '../../utils/lawyerData';

interface LawyerRecommendCardProps {
  lawyer: LawyerProfile;
}

export default function LawyerRecommendCard({ lawyer }: LawyerRecommendCardProps) {
  const { colors } = useTheme();

  const handleConsult = () => {
    Alert.alert(
      `Contact ${lawyer.name}`,
      `📞 ${lawyer.phone}\n✉️ ${lawyer.email}\n\nFee: ${lawyer.fee}\nLocation: ${lawyer.location}`,
      [
        { text: 'Call', onPress: () => Linking.openURL(`tel:${lawyer.phone}`) },
        { text: 'Email', onPress: () => Linking.openURL(`mailto:${lawyer.email}`) },
        { text: 'Close', style: 'cancel' },
      ],
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{lawyer.avatar}</Text>
        </View>
        {/* All lawyers in the list are verified */}
        <View style={styles.verifiedBadge}>
          <MaterialCommunityIcons name="check-decagram" size={14} color="#10B981" />
        </View>
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {lawyer.name}
        </Text>
        <Text style={[styles.spec, { color: colors.textSecond }]} numberOfLines={1}>
          {lawyer.specialization}
        </Text>

        <View style={styles.metaRow}>
          <MaterialCommunityIcons name="map-marker-outline" size={12} color={colors.textMuted} />
          <Text style={[styles.metaText, { color: colors.textMuted }]}>{lawyer.location}</Text>
          <Text style={styles.dot}>·</Text>
          <MaterialCommunityIcons name="briefcase-outline" size={12} color={colors.textMuted} />
          <Text style={[styles.metaText, { color: colors.textMuted }]}>{lawyer.experience}</Text>
        </View>

        <Text style={[styles.fee, { color: COLORS.primary }]}>{lawyer.fee}</Text>
      </View>

      {/* CTA */}
      <TouchableOpacity style={styles.consultBtn} onPress={handleConsult} activeOpacity={0.8}>
        <Text style={styles.consultBtnText}>Consult</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    ...SHADOWS.small,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#fff',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 1,
  },
  spec: {
    fontSize: 12,
    marginBottom: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 3,
  },
  metaText: {
    fontSize: 11,
  },
  dot: {
    color: '#94A3B8',
    fontSize: 11,
  },
  fee: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  consultBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  consultBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
});

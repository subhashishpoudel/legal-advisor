import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

interface ChatHeaderProps {
  categoryId: string;
  isLocked: boolean;
  onLockToggle: () => void;
  onBackPress: () => void;
  onGenerateReport?: () => void;
  hasMessages?: boolean;
  /** Pass useSafeAreaInsets().top so the header clears the status bar */
  topInset?: number;
}

const getCategoryIcon = (categoryId: string): string => {
  const icons: Record<string, string> = {
    land: 'home-city', vehicle: 'car', women: 'human-female',
    family: 'account-group', theft: 'gavel', cybercrime: 'shield-lock',
  };
  
  return icons[categoryId] || 'folder';
};

const getCategoryTitle = (categoryId: string): string => {
  return categoryId.charAt(0).toUpperCase() + categoryId.slice(1) + ' Law';
};

const ChatHeader: React.FC<ChatHeaderProps> = ({
  categoryId,
  isLocked,
  onLockToggle,
  onBackPress,
  onGenerateReport,
  hasMessages = false,
  topInset = 0,
}) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.surface, paddingTop: topInset }]}>
      <View style={styles.content}>
        <TouchableOpacity style={styles.backButton} onPress={onBackPress}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        
        <View style={styles.titleContainer}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons
              name={getCategoryIcon(categoryId) as any}
              size={18}
              color={COLORS.white}
            />
          </View>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {getCategoryTitle(categoryId)}
          </Text>
        </View>
        
        <View style={styles.headerActions}>
          {hasMessages && onGenerateReport && (
            <TouchableOpacity
              style={[styles.reportButton, { backgroundColor: 'rgba(30,58,138,0.10)' }]}
              onPress={onGenerateReport}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="file-document-edit-outline" size={19} color={COLORS.primary} />
              <Text style={styles.reportButtonText}>Report</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.lockButton, { backgroundColor: colors.surface2 }]}
            accessibilityLabel={isLocked ? 'Unlock topic' : 'Lock topic'}
            disabled={categoryId === 'general'}
            onPress={onLockToggle}
          >
            <MaterialCommunityIcons
              name={isLocked ? 'lock' : 'lock-open'}
              size={20}
              color={isLocked ? COLORS.primary : colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
      
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      
      <View style={[styles.subheader, { backgroundColor: colors.bg }]}>
        <Text style={[styles.disclaimer, { color: colors.textSecond }]}>
          AI-powered legal information assistant
        </Text>
        <View style={styles.statusContainer}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>{isLocked ? 'Topic locked' : 'Open topic'}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...SHADOWS.small,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  backButton: {
    marginRight: 8,
    padding: 4,
  },
  titleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    flexShrink: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(30,58,138,0.18)',
  },
  reportButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  lockButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 0,
  },
  divider: {
    height: 1,
  },
  subheader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  disclaimer: {
    fontSize: 13,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  statusText: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '500',
  },
});

export default ChatHeader; 
import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  ActivityIndicator, 
  Animated,
  Text,
  ScrollView,
  Keyboard
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

interface ChatInputProps {
  onSendMessage: (text: string) => boolean;
  isLoading: boolean;
  categoryId: string;
}

// Sample quick suggestions based on category
const SUGGESTIONS = {
  land: ['What documents do I need for land registration?', 'How do I resolve a boundary dispute?'],
  vehicle: ['How do I renew a driving licence?', 'What should I do after a traffic accident?'],
  family: ['How does child custody work in Nepal?'],
  theft: ['How do I report a stolen phone?'],
  cybercrime: ['How can I report an online scam?'],
  women: ['Where can I report workplace harassment?'],
};

const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  isLoading,
  categoryId,
}) => {
  const { colors } = useTheme();
  const [message, setMessage] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  
  const inputRef = useRef<TextInput>(null);
  const focusAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isFocused]);
  
  // Hide suggestions when keyboard appears or when user has sent a message
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        setShowSuggestions(false);
      }
    );
    
    return () => {
      keyboardDidShowListener.remove();
    };
  }, []);

  const send = (text: string) => {
    if (isLoading || !text.trim() || !onSendMessage(text.trim())) return;
    setMessage('');
    setShowSuggestions(false);
  };
  const handleSend = () => send(message);
  const handleSuggestionPress = send;

  const inputContainerStyle = {
    borderColor: focusAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [colors.border, COLORS.primary]
    }),
    borderWidth: 1,
    backgroundColor: focusAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [colors.surface2, colors.surface]
    })
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {showSuggestions && (SUGGESTIONS as Record<string, string[]>)[categoryId] && (
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.suggestionsContainer}
          contentContainerStyle={styles.suggestionsContent}
        >
          {(SUGGESTIONS as Record<string, string[]>)[categoryId].map((suggestion: string, index: number) => (
            <TouchableOpacity
              key={index}
              style={styles.suggestionChip}
              onPress={() => handleSuggestionPress(suggestion)}
              activeOpacity={0.7}
            >
              <Text style={styles.suggestionText} numberOfLines={1}>
                {suggestion}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    
      <Animated.View style={[styles.inputContainer, inputContainerStyle]}>
        <MaterialCommunityIcons 
          name="text-box-outline" 
          size={22} 
          color="#64748B" 
          style={styles.inputIcon}
        />
        
        <TextInput
          ref={inputRef}
          style={[styles.input, { color: colors.text }]}
          placeholder={`Ask about ${categoryId} law...`}
          placeholderTextColor={colors.placeholder}
          value={message}
          onChangeText={setMessage}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          multiline
          blurOnSubmit={false}
          maxLength={500}
        />
        
        <TouchableOpacity
          style={[
            styles.sendButton,
            (!message.trim() || isLoading) && styles.disabledButton
          ]}
          onPress={handleSend}
          disabled={!message.trim() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <MaterialCommunityIcons name="send" size={20} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderTopWidth: 1,
  },
  suggestionsContainer: {
    marginBottom: 10,
  },
  suggestionsContent: {
    paddingHorizontal: 4,
  },
  suggestionChip: {
    backgroundColor: 'rgba(30, 58, 138, 0.08)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    maxWidth: 200,
    borderWidth: 1,
    borderColor: 'rgba(30, 58, 138, 0.15)',
  },
  suggestionText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    ...SHADOWS.small,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
    maxHeight: 120,
  },
  sendButton: {
    width: 40,
    height: 40,
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    ...SHADOWS.small,
  },
  disabledButton: {
    backgroundColor: '#94A3B8',
  },
});

export default ChatInput; 
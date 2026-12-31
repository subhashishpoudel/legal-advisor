import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, GRADIENTS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

type Step = 'email' | 'code';

export default function ForgotPasswordScreen() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const router = useRouter();
  const { colors } = useTheme();

  const [step, setStep]             = useState<Step>('email');
  const [email, setEmail]           = useState('');
  const [code, setCode]             = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPass, setShowPass]     = useState(false);
  const [loading, setLoading]       = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [emailId, setEmailId] = useState('');
  const busy = React.useRef(false);
  const feedback = error ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={{ color: '#991B1B', backgroundColor: '#FEE2E2', padding: 12, borderRadius: 8, marginBottom: 12 }}>
      {error}
    </Text>
  ) : null;

  const handleSendCode = async () => {
    if (busy.current) return;
    setNotice('');
    setError('');
    if (!isLoaded) return setError('Authentication is still connecting. Please try again.');
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return setError('Enter a valid email address.');
    }
    busy.current = true;
    setLoading(true);
    try {
      let id = emailId;
      if (step === 'email') {
        const attempt = await signIn.create({ identifier: trimmed });
        const method = attempt.supportedFirstFactors?.find(f => f.strategy === 'reset_password_email_code');
        if (method?.strategy !== 'reset_password_email_code' || !method.emailAddressId) {
          setError('Email reset is unavailable. Check the email address or use your original sign-in method.');
          return;
        }
        id = method.emailAddressId;
      }
      await signIn.prepareFirstFactor({ strategy: 'reset_password_email_code', emailAddressId: id });
      setEmailId(id);
      setEmail(trimmed);
      setCode('');
      setNotice(step === 'code' ? 'New code requested. Use the most recent email.' : 'Reset code requested. Check your inbox and spam folder.');
      setStep('code');
    } catch (err: any) {
      const detail = err?.errors?.[0];
      setError(detail?.longMessage || detail?.message || 'Could not request a code. Check your connection and try again.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (busy.current) return;
    setError('');
    setNotice('');
    if (!isLoaded) return setError('Authentication is still connecting. Please try again.');
    if (!/^\d{6}$/.test(code.trim())) return setError('Enter the 6-digit code from your email.');
    if (Array.from(newPassword).length < 8 || !/[A-Z]/.test(newPassword) || !/[!-/:-@\[-`{-~]/.test(newPassword)) {
      return setError('Use at least 8 characters, one uppercase letter and one symbol.');
    }
    busy.current = true;
    setLoading(true);
    try {
      let result = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code', code: code.trim(), password: newPassword,
      });
      if (result.status === 'needs_new_password') {
        result = await signIn.resetPassword({ password: newPassword });
      }
      if (result.status === 'complete' && result.createdSessionId) {
        // Root auth guard redirects after successful activation.
        try {
          await setActive({ session: result.createdSessionId });
        } catch {
          setError('Password changed. Return to Sign In and use your new password.');
        }
      } else if (result.status === 'needs_second_factor') {
        setError('Additional verification is required. This build does not support that step yet.');
      } else {
        setError('Reset incomplete. Please request a fresh code and try again.');
      }
    } catch (err: any) {
      const detail = err?.errors?.[0];
      setError(detail?.longMessage || detail?.message || 'Could not reset your password. Check the code and retry.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <LinearGradient colors={GRADIENTS.primary as any} style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
            </TouchableOpacity>
            <View style={styles.logoWrap}>
              <MaterialCommunityIcons name="lock-reset" size={40} color={COLORS.white} />
            </View>
            <Text style={styles.appName}>Reset Password</Text>
            <Text style={styles.tagline}>We'll help you get back in</Text>
          </LinearGradient>

          {/* Form */}
          <View style={styles.form}>
            {step === 'email' ? (
              <>
                <Text style={[styles.title, { color: colors.text }]}>Forgot your password?</Text>
                <Text style={[styles.subtitle, { color: colors.textSecond }]}>
                  Enter the email address linked to your account and we'll send a verification code.
                </Text>

                <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
                  <MaterialCommunityIcons name="email-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="Email address"
                    placeholderTextColor={colors.placeholder}
                    value={email}
                    editable={!loading}
                    onChangeText={value => { setEmail(value); setError(''); }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                {feedback}
                <TouchableOpacity
                  style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                  onPress={handleSendCode}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading
                    ? <ActivityIndicator color={COLORS.white} />
                    : <Text style={styles.primaryBtnText}>Send Code</Text>
                  }
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.title, { color: colors.text }]}>Check your email</Text>
                <Text style={[styles.subtitle, { color: colors.textSecond }]}>
                  Enter the 6-digit reset code for <Text style={{ fontWeight: '700', color: COLORS.primary }}>{email}</Text>.

                </Text>

                {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: colors.text, marginBottom: 12 }}>{notice}</Text>}
                {/* Code */}
                <Text style={[styles.label, { color: colors.textSecond }]}>Verification Code</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
                  <MaterialCommunityIcons name="numeric" size={20} color={colors.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    placeholder="6-digit code"
                    placeholderTextColor={colors.placeholder}
                    value={code}
                    editable={!loading}
                    onChangeText={value => { setCode(value); setError(''); }}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>

                {/* New password */}
                <Text style={[styles.label, { color: colors.textSecond }]}>New Password</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
                  <MaterialCommunityIcons name="lock-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { flex: 1, color: colors.text }]}
                    placeholder="Min. 8 characters"
                    placeholderTextColor={colors.placeholder}
                    value={newPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                    onChangeText={value => { setNewPassword(value); setError(''); }}
                    secureTextEntry={!showPass}
                  />
                  <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                    <MaterialCommunityIcons name={showPass ? 'eye-off' : 'eye'} size={20} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                <Text style={{ color: colors.textSecond, marginBottom: 10 }}>
                  Use at least 8 characters, one uppercase letter and one symbol.
                </Text>
                {feedback}
                <TouchableOpacity
                  style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                  onPress={handleReset}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading
                    ? <ActivityIndicator color={COLORS.white} />
                    : <Text style={styles.primaryBtnText}>Reset Password</Text>
                  }
                </TouchableOpacity>

                <TouchableOpacity disabled={loading} onPress={handleSendCode} style={styles.resendRow}>
                  <Text style={[styles.resendText, { color: colors.textSecond }]}>Didn't receive it?{' '}</Text>
                  <Text style={styles.resendLink}>Resend code</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={loading} style={[styles.resendRow, { paddingVertical: 12 }]}
                  onPress={() => {
                    setStep('email');
                    setEmailId('');
                    setCode('');
                    setNewPassword('');
                    setShowPass(false);
                    setError('');
                    setNotice('');
                  }}>
                  <Text style={styles.resendLink}>Change email</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1 },

  header: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 36,
    paddingHorizontal: 24,
  },
  backBtn: {
    position: 'absolute',
    top: 40,
    left: 16,
    padding: 8,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  appName: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
  },

  form: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 28,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 8,
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    marginBottom: 16,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15 },
  eyeBtn: { padding: 4 },

  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
  },

  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  resendText: { fontSize: 14 },
  resendLink: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
});

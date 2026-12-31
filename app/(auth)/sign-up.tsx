import { useLocalSearchParams } from 'expo-router';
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
import { useClerk, useSignUp } from '@clerk/clerk-expo';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, GRADIENTS } from '../../utils/theme';
import { useTheme } from '../../utils/ThemeContext';

// The Expo SDK exposes exact length limits only on some Clerk instances.
// Use the public validator for live errors even when that metadata is absent.
type PasswordPolicy = {
  min_length?: number;
  max_length?: number;
  require_uppercase?: boolean;
  require_lowercase?: boolean;
  require_numbers?: boolean;
  require_special_char?: boolean;
  allowed_special_characters?: string;
};

function passwordChecks(value: string) {
  return [
    { label: 'At least 8 characters', met: Array.from(value).length >= 8 },
    { label: 'One uppercase letter (A–Z)', met: /[A-Z]/.test(value) },
    { label: 'One symbol, such as #, ! or @', met: /[!-/:-@\[-`{-~]/.test(value) },
  ];
}

type Level = 'idle' | 'checking' | 'fail' | 'pass' | 'excellent' | 'unavailable';
type Feedback = { level: Level; issues: string[] };
const labels: Record<Level, string> = {
  idle: 'Enter a password', checking: 'Checking…', fail: 'Weak', pass: 'Fair',
  excellent: 'Strong', unavailable: 'Check unavailable',
};

function usePasswordStrength(password: string) {
  const { signUp, isLoaded } = useSignUp();
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>({ level: 'idle', issues: [] });
  const request = React.useRef(0);

  // Invalidate immediately on edit, including during the debounce window.
  const reset = (value: string) => {
    request.current++;
    setFeedback({ level: value ? 'checking' : 'idle', issues: [] });
    setRevision(n => n + 1);
  };
  React.useEffect(() => {
    if (!password) return;
    const id = ++request.current;
    let issues: string[] = [];
    const unavailable = () => {
      if (id === request.current) setFeedback({ level: 'unavailable', issues });
    };
    const timeout = setTimeout(unavailable, 8000);
    const timer = setTimeout(() => {
      if (!isLoaded || !signUp.validatePassword) return unavailable();
      try {
        signUp.validatePassword(password, {
          onValidation: ({ complexity, strength }) => {
            if (id !== request.current) return;
            // Clerk may report complexity first, followed by an async strength result.
            if (complexity) {
              issues = [];
              if (complexity.min_length && Array.from(password).length >= 8) issues.push('Use a longer password.');
              if (complexity.max_length) issues.push('Shorten your password.');
              if (complexity.require_numbers) issues.push('Add a number.');
              if (complexity.require_lowercase) issues.push('Add a lowercase letter.');
              if (complexity.require_special_char && passwordChecks(password)[2].met) issues.push('Choose a different symbol.');
            }
            if (strength) clearTimeout(timeout);
            setFeedback({ level: strength?.state ?? 'checking', issues });
          },
        });
      } catch {
        unavailable();
      }
    }, 300);
    return () => {
      request.current++;
      clearTimeout(timer);
      clearTimeout(timeout);
    };
  }, [password, isLoaded, signUp, revision]);

  const passed = feedback.level === 'pass' || feedback.level === 'excellent';
  const ready = isLoaded && passed && !feedback.issues.length && passwordChecks(password).every(c => c.met);
  return { ...feedback, passed, ready, reset };
}

function PasswordHints({ password, check }: {
  password: string; check: ReturnType<typeof usePasswordStrength>;
}) {
  const clerk = useClerk() as unknown as {
    __unstable__environment?: { userSettings?: { passwordSettings?: PasswordPolicy } };
  };
  const policy = clerk?.__unstable__environment?.userSettings?.passwordSettings;
  const { colors, isDark } = useTheme();
  const { level, issues } = check;
  const segments = level === 'excellent' ? 3 : level === 'pass' ? 2 : level === 'fail' ? 1 : 0;
  const accent = segments === 3 ? '#059669' : segments === 2 ? '#D97706' : '#DC2626';
  const checks = [...passwordChecks(password), { label: 'Sufficient password strength', met: check.passed }];
  const extra: string[] = [];
  if (policy?.min_length && policy.min_length > 8) extra.push('at least ' + policy.min_length + ' characters');
  if (policy?.require_lowercase) extra.push('a lowercase letter');
  if (policy?.require_numbers) extra.push('a number');
  return (
    <View style={{ marginBottom: 16, gap: 5 }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>Password requirements</Text>
      {checks.map(({ label, met }) => (
        <Text key={label} accessibilityLabel={label + (met ? ', met' : ', required')}
          style={{ color: met ? (isDark ? '#6EE7B7' : '#047857') : colors.textSecond, lineHeight: 20 }}>
          {(met ? '✓ ' : '○ ') + label}
        </Text>
      ))}
      <View style={{ flexDirection: 'row', gap: 5, marginTop: 4 }}>
        {[1, 2, 3].map(n => (
          <View key={n} style={{ flex: 1, height: 5, borderRadius: 4,
            backgroundColor: n <= segments ? accent : colors.inputBorder }} />
        ))}
      </View>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontWeight: '600' }}>
        {'Password strength · ' + labels[level]}
      </Text>
      {level === 'unavailable' && (
        <TouchableOpacity accessibilityRole="button" onPress={() => check.reset(password)} style={{ paddingVertical: 8 }}>
          <Text style={{ color: colors.text, textDecorationLine: 'underline' }}>Retry strength check</Text>
        </TouchableOpacity>
      )}
      {extra.length > 0 && <Text style={{ color: colors.text, lineHeight: 20 }}>
        {'Clerk also requires ' + extra.join(', ') + '.'}
      </Text>}
      <Text style={{ color: colors.textSecond, lineHeight: 19 }}>
        {level === 'fail' ? 'Too easy to guess. Try several unrelated words with a capital and a symbol.'
          : 'Avoid common passwords, even with a symbol added.'}
      </Text>
      {issues.length > 0 && <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontWeight: '600' }}>
        {issues.join(' ')}
      </Text>}
    </View>
  );
}

export default function SignUpScreen() {
  const { signUp, setActive, isLoaded } = useSignUp();
  const applying = useLocalSearchParams().apply === 'lawyer';
  const { colors } = useTheme();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const check = usePasswordStrength(password);
  const [rejected, setRejected] = useState(false);
  const canSubmit = check.ready && !rejected;
  const [showPassword, setShowPassword] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const feedback = error ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={{ color: '#991B1B', backgroundColor: '#FEE2E2', padding: 12, borderRadius: 8, marginBottom: 12 }}>
      {error}
    </Text>
  ) : null;

  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState('');

  const requestCode = async () => {
    if (!isLoaded) return;
    setError('');
    setNotice('');
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setCode('');
      setSent(true);
      setNotice('Code requested. Check your inbox and spam folder.');
    } catch (err: any) {
      const detail = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message;
      setError('Could not send the verification email. ' + (detail || 'Please retry.'));
    }
  };

  const resend = async () => {
    if (loading || !isLoaded) return;
    setLoading(true);
    try { await requestCode(); } finally { setLoading(false); }
  };

  const handleSignUp = async () => {
    if (loading) return;
    if (!isLoaded) return setError('Authentication is still connecting. Please retry in a moment.');
    setError('');
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      return;
    }

    if (!canSubmit) return setError('Complete the password checklist above.');
    setLoading(true);
    try {
      await signUp.create({
        firstName: fullName.trim().split(' ')[0],
        lastName: fullName.trim().split(' ').slice(1).join(' ') || undefined,
        emailAddress: email.trim(),
        password,
      });

      setPendingVerification(true);
      await requestCode();
    } catch (err: any) {
      const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Sign up failed.';
      const weak = /password.*(weak|strength|strong|common|breach|pwned|compromised)/i.test(
        [err?.errors?.[0]?.code, message].join(' '));
      if (weak) setRejected(true);
      setError(weak
        ? 'This password failed the final account check. Try several unrelated words with a capital and a symbol.'
        : 'Could not create account. ' + message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (loading) return;
    if (!isLoaded) return setError('Authentication is still connecting. Please retry in a moment.');
    setError('');
    if (!code.trim()) {
      setError('Please enter the verification code.');
      return;
    }

    setLoading(true);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });

      if (result.status === 'complete') {
        await setActive({ session: result.createdSessionId });
        // Root auth guard continues to the requested destination.
      } else {
        setError('Registration is incomplete. Required fields remaining: ' + (result.missingFields?.join(', ') || 'additional verification'));
      }
    } catch (err: any) {
      const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Verification failed.';
      setError('Verification failed. ' + message);
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerification) {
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
            <LinearGradient colors={GRADIENTS.primary as any} style={styles.header}>
              <View style={styles.logoWrap}>
                <MaterialCommunityIcons name="email-check" size={44} color={COLORS.white} />
              </View>
              <Text style={styles.appName}>Verify Your Email</Text>
              <Text style={styles.tagline}>Email verification</Text>
            </LinearGradient>

            <View style={styles.form}>
              <Text style={[styles.title, { color: colors.text }]}>Enter verification code</Text>
              <Text style={[styles.subtitle, { color: colors.textSecond }]}>
                Verification email for {email.trim()}
              </Text>

              <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
                <MaterialCommunityIcons
                  name="numeric"
                  size={20}
                  color={colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="000000"
                  placeholderTextColor={colors.placeholder}
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </View>

              {feedback}
              {!error && !!notice && <Text accessibilityLiveRegion="polite" style={{ color: colors.text, marginBottom: 12 }}>{notice}</Text>}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                onPress={handleVerify}
                activeOpacity={0.85}
                disabled={loading || !sent}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify & Continue</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity disabled={loading} onPress={resend} style={styles.backBtn}>
                <Text style={styles.footerLink}>{sent ? 'Resend code' : 'Retry sending code'}</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={loading} onPress={() => {
                setPendingVerification(false);
                setError('');
                setCode('');
                setNotice('');
                setSent(false);
              }} style={styles.backBtn}>
                <Text style={styles.footerLink}>← Back to Sign Up</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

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
            <View style={styles.logoWrap}>
              <MaterialCommunityIcons name="scale-balance" size={44} color={COLORS.white} />
            </View>
            <Text style={styles.appName}>Nepal Legal Adviser</Text>
            <Text style={styles.tagline}>Create your free account</Text>
          </LinearGradient>

          {/* Form */}
          <View style={styles.form}>
            <Text style={[styles.title, { color: colors.text }]}>Create account</Text>
            <Text style={[styles.subtitle, { color: colors.textSecond }]}>Join thousands of users getting legal help</Text>

            {/* Full Name */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons
                name="account-outline"
                size={20}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Full name"
                placeholderTextColor={colors.placeholder}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
            </View>

            {/* Email */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons
                name="email-outline"
                size={20}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Email address"
                placeholderTextColor={colors.placeholder}
                value={email}
                editable={!loading} onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Password */}
            <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.inputBorder }]}>
              <MaterialCommunityIcons
                name="lock-outline"
                size={20}
                color={colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { flex: 1, color: colors.text }]}
                placeholder="Password"
                placeholderTextColor={colors.placeholder}
                value={password}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                onChangeText={value => {
                  check.reset(value);
                  setRejected(false);
                  setPassword(value);
                  setError('');
                }}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <MaterialCommunityIcons
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            </View>

            <PasswordHints password={password} check={check} />
            <Text style={{ color: colors.textSecond, marginBottom: 12 }}>
              After sign-up, check your email for a 6-digit verification code.
            </Text>
            {Platform.OS === 'web' && <View nativeID="clerk-captcha" />}
            {feedback}
            {/* Sign Up Button */}
            <TouchableOpacity
              style={[styles.primaryBtn, (loading || !canSubmit) && { opacity: 0.55 }]}
              onPress={handleSignUp}
              activeOpacity={0.85}
              disabled={loading || !canSubmit}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Create Account</Text>
              )}
            </TouchableOpacity>

            {/* Footer link */}
            <View style={styles.footerRow}>
              <Text style={[styles.footerText, { color: colors.textSecond }]}>Already have an account? </Text>
              <Link href={applying ? '/(auth)/sign-in?apply=lawyer' : '/(auth)/sign-in'} asChild>
                <TouchableOpacity>
                  <Text style={styles.footerLink}>Sign In</Text>
                </TouchableOpacity>
              </Link>
            </View>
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
    paddingTop: 48,
    paddingBottom: 40,
    paddingHorizontal: 24,
  },
  logoWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },

  form: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    marginBottom: 28,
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
  input: {
    flex: 1,
    fontSize: 15,
  },
  eyeBtn: { padding: 4 },

  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
  },

  backBtn: {
    alignItems: 'center',
    marginTop: 8,
  },

  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: { fontSize: 14 },
  footerLink: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
});

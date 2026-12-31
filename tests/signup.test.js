import React, { act } from 'react';
import SignUp from '../app/(auth)/sign-up';
import { useSignUp } from '@clerk/clerk-expo';

const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
jest.mock('@clerk/clerk-expo', () => ({
  useSignUp: jest.fn(),
  useClerk: () => ({ __unstable__environment: { userSettings: {
    passwordSettings: { min_length: 10, require_numbers: true },
  } } }),
}));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({}), Link: 'Link' }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('react-native', () => ({
  Platform: { OS: 'web' }, StyleSheet: { create: s => s },
  View: 'View', Text: 'Text', TextInput: 'TextInput', TouchableOpacity: 'Button',
  KeyboardAvoidingView: 'Keyboard', ScrollView: 'Scroll', ActivityIndicator: 'Spinner',
}));

let page, signup;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  signup = {
    validatePassword: jest.fn((value, { onValidation }) =>
      onValidation({ complexity: {}, strength: { state: 'pass' } })),
    create: jest.fn(), prepareEmailAddressVerification: jest.fn() };
  useSignUp.mockReturnValue({ isLoaded: true, signUp: signup });
  await act(async () => { page = create(React.createElement(SignUp)); });
  await act(async () => {
    page.root.findAllByType('TextInput').forEach((field, index) =>
      field.props.onChangeText(['Test User','user@example.org','Example-only7'][index]));
  });
  await advance(310);
});
afterEach(async () => { await act(async () => page.unmount()); jest.useRealTimers(); });

async function press(label) {
  const button = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === label));
  await act(async () => { await button.props.onPress(); });
}

test('shows Clerk rejection on web without requesting a code', async () => {
  signup.create.mockRejectedValue({ errors: [{longMessage: 'Please choose another password.'}] });
  await press('Create Account');
  expect(page.root.findByProps({accessibilityRole: 'alert'}).props.children).toContain('Please choose another password.');
  expect(signup.prepareEmailAddressVerification).not.toHaveBeenCalled();
});

test('failed email delivery can retry without another signup', async () => {
  signup.prepareEmailAddressVerification.mockRejectedValueOnce(new Error('Please retry.'));
  await press('Create Account');
  expect(page.root.findByProps({accessibilityRole: 'alert'}).props.children).toContain('verification email');
  await press('Retry sending code');
  expect(signup.create).toHaveBeenCalledTimes(1);
  expect(signup.prepareEmailAddressVerification).toHaveBeenCalledTimes(2);
  expect(page.root.findAllByProps({accessibilityRole: 'alert'})).toHaveLength(0);
});

test('shows configured rules and live feedback before submission', async () => {
  expect(page.root.findAllByType('Text').some(t =>
    t.props.children === 'Clerk also requires at least 10 characters, a number.')).toBe(true);
  signup.validatePassword = jest.fn((value, { onValidation }) =>
      onValidation({ complexity: { require_numbers: true } }));
    await act(async () => { page.root.findAllByType('TextInput')[2].props.onChangeText('testing'); });
    await act(async () => { jest.advanceTimersByTime(310); });
    expect(page.root.findAllByType('Text').some(t => t.props.children === 'Add a number.')).toBe(true);
    expect(signup.create).not.toHaveBeenCalled();

});

test.each([
  ['password#', 'One uppercase letter'],
  ['Short#A', 'At least 8 characters'],
  ['EightLet', 'One symbol'],
  ['Eight A ', 'One symbol'],
])('prevents incomplete password %s from reaching Clerk', async (password, missing) => {
  await act(async () => { page.root.findAllByType('TextInput')[2].props.onChangeText(password); });
  expect(page.root.findAllByType('Text').some(t => String(t.props.children).startsWith('○ ' + missing))).toBe(true);
  const button = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === 'Create Account'));
  expect(button.props.disabled).toBe(true);
  await press('Create Account');
  expect(signup.create).not.toHaveBeenCalled();
});

test('eight characters with a capital and # pass local checks and Clerk still decides', async () => {
  await act(async () => { page.root.findAllByType('TextInput')[2].props.onChangeText('Abcdefg#'); });
  expect(page.root.findAllByType('Text').filter(t => String(t.props.children).startsWith('✓ '))).toHaveLength(3);
  await advance(310);
  signup.create.mockRejectedValue({errors: [{code: 'form_password_not_strong_enough'}]});
  await press('Create Account');
  expect(signup.create).toHaveBeenCalledTimes(1);
  expect(page.root.findByProps({accessibilityRole:'alert'}).props.children).toContain('final account check');
  expect(submitDisabled()).toBe(true);
  expect(signup.prepareEmailAddressVerification).not.toHaveBeenCalled();
});

async function advance(ms) {
  await act(async () => { jest.advanceTimersByTime(ms); });
}
async function change(value) {
  await act(async () => { page.root.findAllByType('TextInput')[2].props.onChangeText(value); });
}
function submitDisabled() {
  return page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === 'Create Account')).props.disabled;
}
function shows(text) {
  return page.root.findAllByType('Text').some(t => t.props.children === text);
}

test.each([['fail','Weak',true], ['pass','Fair',false], ['excellent','Strong',false]])(
  'maps Clerk %s to %s and gates submission', async (state, label, disabled) => {
    signup.validatePassword.mockImplementation((value, callbacks) =>
      callbacks.onValidation({ complexity: {}, strength: { state } }));
    await change('Sample#Choice4');
    expect(submitDisabled()).toBe(true);
    await advance(310);
    expect(shows('Password strength · ' + label)).toBe(true);
    expect(submitDisabled()).toBe(disabled);
    expect(shows('✓ Sufficient password strength')).toBe(!disabled);
    if (disabled) {
      await press('Create Account');
      expect(signup.create).not.toHaveBeenCalled();
    }
  });

test('ignores stale results and preserves separate complexity requirements', async () => {
  const replies = [];
  signup.validatePassword.mockImplementation((value, cb) => replies.push(cb.onValidation));
  await change('FirstChoice#4');
  await advance(310);
  await change('SecondChoice#');
  await advance(310);
  await act(async () => replies[0]({ strength: { state: 'excellent' } }));
  expect(submitDisabled()).toBe(true);
  expect(shows('Password strength · Checking…')).toBe(true);
  await act(async () => replies[1]({ complexity: { require_numbers: true } }));
  await act(async () => replies[1]({ strength: { state: 'pass' } }));
  expect(shows('Add a number.')).toBe(true);
  expect(submitDisabled()).toBe(true);
});

test('missing strength result offers retry and never implies a pass', async () => {
  signup.validatePassword.mockImplementationOnce((value, cb) => cb.onValidation({ complexity: {} }));
  await change('Sample#Choice2');
  await advance(8100);
  expect(submitDisabled()).toBe(true);
  expect(shows('Password strength · Check unavailable')).toBe(true);
  await press('Retry strength check');
  await advance(310);
  expect(submitDisabled()).toBe(false);
});

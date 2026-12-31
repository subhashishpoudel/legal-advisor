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
  signup = { create: jest.fn(), prepareEmailAddressVerification: jest.fn() };
  useSignUp.mockReturnValue({ isLoaded: true, signUp: signup });
  await act(async () => { page = create(React.createElement(SignUp)); });
  await act(async () => {
    page.root.findAllByType('TextInput').forEach((field, index) =>
      field.props.onChangeText(['Test User','user@example.org','example-only'][index]));
  });
});
afterEach(async () => { await act(async () => page.unmount()); });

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
    t.props.children === 'Include at least 10 characters, a number.')).toBe(true);
  jest.useFakeTimers();
  try {
    signup.validatePassword = jest.fn((value, { onValidation }) =>
      onValidation({ complexity: { require_numbers: true } }));
    await act(async () => { page.root.findAllByType('TextInput')[2].props.onChangeText('testing'); });
    await act(async () => { jest.advanceTimersByTime(310); });
    expect(page.root.findAllByType('Text').some(t => t.props.children === 'Add a number.')).toBe(true);
    expect(signup.create).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

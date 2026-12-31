import React, { act } from 'react';
import ForgotPassword from '../app/(auth)/forgot-password';
import { useSignIn } from '@clerk/clerk-expo';

const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
jest.mock('@clerk/clerk-expo', () => ({ useSignIn: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('react-native', () => ({
  Platform: { OS: 'web' }, StyleSheet: { create: s => s },
  View: 'View', Text: 'Text', TextInput: 'TextInput', TouchableOpacity: 'Button',
  KeyboardAvoidingView: 'Keyboard', ScrollView: 'Scroll', ActivityIndicator: 'Spinner',
}));

let page, signIn, setActive;
const method = { strategy: 'reset_password_email_code', emailAddressId: 'test-address' };
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  signIn = {
    create: jest.fn().mockResolvedValue({ supportedFirstFactors: [{strategy:'password'}, method] }),
    prepareFirstFactor: jest.fn().mockResolvedValue({}),
    attemptFirstFactor: jest.fn(),
  };
  setActive = jest.fn();
  useSignIn.mockReturnValue({ isLoaded: true, signIn, setActive });
  await act(async () => { page = create(React.createElement(ForgotPassword)); });
  await edit(0, ' person@example.org ');
});
afterEach(async () => { await act(async () => page.unmount()); });

async function edit(index, value) {
  await act(async () => page.root.findAllByType('TextInput')[index].props.onChangeText(value));
}
function button(label) {
  return page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === label));
}
async function press(label) {
  await act(async () => { await button(label).props.onPress(); });
}
const error = () => page.root.findByProps({ accessibilityRole: 'alert' }).props.children;

test('shows web errors and restores Send Code after a failed request', async () => {
  signIn.prepareFirstFactor.mockRejectedValueOnce({ errors: [{ longMessage: 'Please wait before trying again.' }] });
  await press('Send Code');
  expect(error()).toBe('Please wait before trying again.');
  expect(button('Send Code').props.disabled).toBe(false);
  expect(button('Resend code')).toBeUndefined();
});

test('missing email reset method shows an explanation without claiming delivery', async () => {
  signIn.create.mockResolvedValueOnce({ supportedFirstFactors: [] });
  await press('Send Code');
  expect(error()).toContain('unavailable');
  expect(signIn.prepareFirstFactor).not.toHaveBeenCalled();
});

test('requests the reset email and resends on the same attempt', async () => {
  await press('Send Code');
  expect(signIn.create).toHaveBeenCalledWith({identifier:'person@example.org'});
  expect(signIn.prepareFirstFactor).toHaveBeenCalledWith(method);
  await edit(0, '123456');
  await press('Resend code');
  expect(signIn.prepareFirstFactor).toHaveBeenCalledTimes(2);
  expect(signIn.create).toHaveBeenCalledTimes(1);
  expect(page.root.findAllByType('TextInput')[0].props.value).toBe('');
  await press('Change email');
  expect(button('Send Code')).toBeDefined();
});

test('checks code and password and activates only after completion', async () => {
  await press('Send Code');
  await edit(0,'123');
  await press('Reset Password');
  expect(error()).toContain('6-digit');
  await edit(0,'123456');
  await edit(1,'Sample#Phrase');
  signIn.attemptFirstFactor.mockRejectedValueOnce({ errors: [{message:'Expired code'}] });
  await press('Reset Password');
  expect(error()).toBe('Expired code');
  expect(setActive).not.toHaveBeenCalled();
  signIn.attemptFirstFactor.mockResolvedValueOnce({status:'complete',createdSessionId:'mock-session'});
  await press('Reset Password');
  expect(setActive).toHaveBeenCalledWith({session:'mock-session'});
});

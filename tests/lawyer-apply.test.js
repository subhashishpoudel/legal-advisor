import React, { act } from 'react';
import Apply from '../app/(modals)/lawyer-apply';
import { supabase } from '../utils/supabase';
const mode = require('../utils/development');
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
jest.mock('@clerk/clerk-expo', () => ({ useUser: () => ({user: {
  id: 'demo', fullName: 'Test User', primaryEmailAddress: {emailAddress:'user@example.org'},
} }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({}), Stack:{Screen:'Screen'} }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({colors:{}}) }));
jest.mock('../utils/development', () => ({localMode:true}));
jest.mock('../utils/supabase', () => ({supabase:{from:jest.fn(),storage:{from:jest.fn()}}}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView:'SafeAreaView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient:'Gradient' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons:'Icon' }));
jest.mock('react-native', () => ({
  Platform:{OS:'web'}, StyleSheet:{create:s=>s}, View:'View', Text:'Text',
  TextInput:'Input', TouchableOpacity:'Button', ScrollView:'Scroll', KeyboardAvoidingView:'Keyboard',
}));
let page;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mode.localMode = true;
  await act(async () => { page = create(React.createElement(Apply)); });
});
afterEach(async () => {
  await act(async () => page.unmount());
  expect(supabase.from).not.toHaveBeenCalled();
  expect(supabase.storage.from).not.toHaveBeenCalled();
});
async function press(label) {
  const button = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === label));
  await act(async () => { await button.props.onPress(); });
}
const error = () => page.root.findByProps({accessibilityRole:'alert'}).props.children;
async function fill() {
  await act(async () => {
    const inputs = page.root.findAllByType('Input');
    ['9800000000','Kathmandu','TEST','3','2000'].forEach((value,i) => inputs[i+2].props.onChangeText(value));
  });
  await press('Civil Law');
}
test('blank submit shows missing fields on web, then updates as the user types', async () => {
  await press('Submit Application');
  expect(error()).toBe('Phone number is required.');
  await act(async () => page.root.findAllByType('Input')[2].props.onChangeText('9800000000'));
  expect(error()).toBe('City / District is required.');
});
test('demo checks the form without needing identity documents or sending it', async () => {
  await fill();
  await press('Submit Application');
  expect(page.root.findAllByType('Text').some(t => String(t.props.children).includes('No application was submitted'))).toBe(true);
});
test('live applications still require documents', async () => {
  mode.localMode = false;
  await fill();
  await press('Submit Application');
  expect(error()).toContain('three required documents');
});

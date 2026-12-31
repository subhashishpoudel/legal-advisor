import React, { act } from 'react';
import HomeScreen from '../app/(tabs)/index';
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@clerk/clerk-expo', () => ({ useUser: () => ({}), useAuth: () => ({isSignedIn:true}) }));
jest.mock('../utils/useSignOut', () => ({ useSignOut: () => jest.fn() }));
jest.mock('../utils/RoleContext', () => ({ useRole: () => ({role:'user'}) }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({colors:{}}) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('react-native', () => ({
  StyleSheet: { create: s => s }, Animated: { Value: class {}, View:'View' },
  View:'View', Text:'Text', ScrollView:'Scroll', TouchableOpacity:'Button', TextInput:'Input',
  Modal:'Modal', Pressable:'Pressable', Image:'Image',
}));

let page;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => { page = create(React.createElement(HomeScreen)); });
});
afterEach(async () => { await act(async () => page.unmount()); });
async function search(query) {
  await act(async () => page.root.findByType('Input').props.onChangeText(query));
}
const labels = () => page.root.findAllByType('Text').map(t => t.props.children);
test.each([
  ['  lAnD  ', 'Property Law', 'Land Registration Process'],
  ['Divorce', 'Family Law', 'Divorce Procedures'],
  ['Criminal', 'Criminal Law', null],
  ['registration   land', 'Property Law', 'Land Registration Process'],
])('filters the dashboard for %s and keeps history accessible', async (query, category, topic) => {
  await search(query);
  expect(labels().filter(t => typeof t === 'string' && t.endsWith(' Law'))).toEqual([category]);
  expect(labels()).toContain('History');
  expect(labels().filter(t => ['Land Registration Process','Divorce Procedures'].includes(t))).toEqual(topic ? [topic] : []);
});
test('no results and clear restore the original dashboard', async () => {
  const before = labels();
  await search('xyz123');
  expect(labels()).toContainEqual(expect.stringContaining('No results found'));
  expect(labels()).not.toContain('Popular Topics');
  await act(async () => page.root.findByProps({accessibilityLabel:'Clear search'}).props.onPress());
  expect(labels()).toEqual(before);
});
test('filtered topic opens the correct chat', async () => {
  await search('divorce');
  const card = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === 'Divorce Procedures'));
  card.props.onPress();
  expect(mockPush).toHaveBeenCalledWith('/(chat)/family');
});

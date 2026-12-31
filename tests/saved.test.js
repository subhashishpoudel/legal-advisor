import React, { act } from 'react';
import SavedScreen from '../app/(tabs)/saved';
import { demo } from '../utils/demoHistory';
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: cb => require('react').useEffect(cb, [cb]),
}));
jest.mock('@clerk/clerk-expo', () => ({ useUser: () => ({user: {id:'user'}, isLoaded:true}) }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({colors:{}}) }));
jest.mock('../utils/development', () => ({ localMode: true }));
jest.mock('../utils/supabase', () => ({supabase: {}}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('react-native', () => ({
  StyleSheet: { create: s => s }, ActivityIndicator: 'Spinner',
  View:'View', Text:'Text', TouchableOpacity:'Button',
  FlatList: ({data,renderItem}) => data.length ? renderItem({item:data[0]}) : null,
}));
let page, id;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockPush.mockClear();
  demo.clear();
  id = demo.create('user','business','Test chat');
  demo.append(id,'user','How do I register a company?');
  demo.save('user',id,'Test chat','business','Summary');
  await act(async () => { page = create(React.createElement(SavedScreen)); });
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => page.unmount());
});
async function selectBookmark() {
  const icon = page.root.findByProps({accessibilityLabel:'Remove bookmark for Test chat'});
  await act(async () => icon.props.onPress());
}
async function press(label) {
  const button = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === label));
  await act(async () => { await button.props.onPress(); });
}

test('cancel keeps the bookmark and never opens the conversation', async () => {
  await selectBookmark();
  await press('Cancel');
  expect(demo.saved('user')).toHaveLength(1);
  expect(mockPush).not.toHaveBeenCalled();
});

test('removing a bookmark keeps history and messages, and allows saving again', async () => {
  await selectBookmark();
  await press('Remove');
  expect(page.root.findAllByProps({accessibilityLabel:'Remove bookmark for Test chat'})).toHaveLength(0);
  expect(mockPush).not.toHaveBeenCalled();
  expect(demo.saved('user')).toEqual([]);
  expect(demo.sessions('user')[0].id).toBe(id);
  expect(demo.read(id,'user')[0].content).toBe('How do I register a company?');
  demo.save('user',id,'Test chat','business','Summary');
  expect(demo.saved('user')).toHaveLength(1);
});

test('a failed removal stays visible and can be retried', async () => {
  jest.spyOn(demo,'unsave').mockImplementationOnce(() => { throw new Error('failed'); });
  await selectBookmark();
  await press('Remove');
  expect(page.root.findByProps({accessibilityRole:'alert'}).props.children).toContain('Could not remove');
  expect(demo.saved('user')).toHaveLength(1);
  await press('Remove');
  expect(demo.saved('user')).toHaveLength(0);
});

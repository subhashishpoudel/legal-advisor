import React, { act } from 'react';
import ComplaintScreen from '../app/complaint';
import { ComplaintProvider } from '../utils/complaintNavigation';
import HomeScreen from '../app/(tabs)/index';
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
const mockPush = jest.fn();
let mockParams = {};
const mockRouter = { push: mockPush, canGoBack: () => true, back: jest.fn() };
function TestStack() {
  const [active, setActive] = React.useState(false);
  mockPush.mockImplementation(route => {
    if ((route.pathname ?? route) === '/complaint') {
      mockParams = route.params ?? {};
      setActive(true);
    }
  });
  mockRouter.back.mockImplementation(() => setActive(false));
  return React.createElement(ComplaintProvider, null, React.createElement(HomeScreen),
    active && React.createElement(ComplaintScreen));
}
jest.mock('expo-router', () => ({ useFocusEffect: cb => require('react').useEffect(cb, [cb]), useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@clerk/clerk-expo', () => ({ useUser: () => ({user:{id:'user'}}), useAuth: () => ({isSignedIn:true}) }));
jest.mock('../utils/useSignOut', () => ({ useSignOut: () => jest.fn() }));
jest.mock('../utils/RoleContext', () => ({ useRole: () => ({role:'user'}) }));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({colors:{}}) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('react-native', () => ({
  StyleSheet: { create: s => s }, Animated: { Value: class {}, View:'View' },
  View:'View', Text:'Text', ScrollView:'Scroll', TouchableOpacity:'Button', TextInput:'Input',
  Platform:{OS:'web'}, KeyboardAvoidingView:'Keyboard', Modal:'Modal', Pressable:'Pressable', Image:'Image',
}));

let page;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => { page = create(React.createElement(TestStack)); });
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

jest.mock('../utils/chatHistory', () => ({listSessions: jest.fn(), loadMessages: jest.fn()}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-clipboard', () => ({}));
const history = require('../utils/chatHistory');
async function press(label) {
  const button = page.root.findAllByType('Button').find(b =>
    b.findAllByType('Text').some(t => t.props.children === label));
  await act(async () => button.props.onPress());
}
const description = () => page.root.findByProps({placeholder:'Describe the incident in detail…'});
test('dashboard opens a blank draft above lawyer contact and supports preview and edit', async () => {
  expect(labels().indexOf('Create Manually')).toBeLessThan(labels().indexOf('Contact a Real Lawyer'));
  await press('Create Manually');
  expect(description().props.value).toBe('');
  await press('Preview Complaint');
  expect(labels()).toContain('Please fill in Name, Address, Phone and Description.');
  await act(async () => {
    for (const placeholder of ['Your full name', 'District, Municipality, Ward No.', '98XXXXXXXX']) {
      page.root.findByProps({placeholder}).props.onChangeText('test');
    }
    description().props.onChangeText('My incident');
  });
  await press('Preview Complaint');
  expect(labels()).toContainEqual(expect.stringContaining('My incident'));
  await press('← Edit');
  expect(description().props.value).toBe('My incident');
  await press('Cancel');
  expect(labels()).not.toContain('Preview Complaint');
});
test('imports only the signed-in user’s messages from the chosen chat', async () => {
  history.listSessions.mockResolvedValueOnce([{id:'s',title:'My chat'}]);
  history.loadMessages.mockResolvedValueOnce([
    {role:'user',content:'First'}, {role:'assistant',content:'Advice'}, {role:'user',content:'Second'},
  ]);
  await press('Generate from Chat');
  expect(history.listSessions).toHaveBeenCalledWith('user');
  await press('My chat');
  expect(history.loadMessages).toHaveBeenCalledWith('s','user');
  expect(mockPush).toHaveBeenLastCalledWith('/complaint');
  expect(description().props.value).toBe('First\n\nSecond');
});
test('empty chat history still allows a blank draft', async () => {
  history.listSessions.mockResolvedValueOnce([]);
  await press('Generate from Chat');
  expect(labels()).toContain('No chats yet. Start a chat or create a draft manually.');
  await press('Create Manually');
  expect(description().props.value).toBe('');
});

const storage = new Map();
beforeEach(() => {
  storage.clear();
  Object.defineProperty(global, 'localStorage', { configurable: true, value: {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
  }});
});
const myComplaints = 'My Complaints (मेरो उजुरी)';
test('partial drafts persist across remounts, edit in place and require confirmed deletion', async () => {
  await press('Create Manually');
  await act(async () => description().props.onChangeText('First draft'));
  await press('Save & Close');
  expect(labels()).toContain('First draft');
  await act(async () => { page.unmount(); page = create(React.createElement(TestStack)); });
  await press(myComplaints);
  await press('View & Edit');
  expect(description().props.value).toBe('First draft');
  await act(async () => description().props.onChangeText('Edited draft'));
  await press('Save & Close');
  expect(labels()).not.toContain('First draft');
  expect(labels()).toContain('Edited draft');
  const {listComplaints} = require('../utils/complaints');
  expect(await listComplaints('other')).toEqual([]);
  expect(await listComplaints('user')).toHaveLength(1);
  await press('Delete');
  await press('Keep Draft');
  expect(labels()).toContain('Edited draft');
  await press('Delete');
  await press('Confirm Delete');
  expect(labels()).toContain('No saved drafts on this device.');
  expect(await listComplaints('user')).toEqual([]);
});
test('storage failures keep the draft open for recovery', async () => {
  await press('Create Manually');
  await act(async () => description().props.onChangeText('Keep this'));
  global.localStorage.setItem = () => { throw Error('Quota exceeded'); };
  await press('Save & Close');
  expect(labels()).toContainEqual(expect.stringContaining('Could not save.'));
  expect(description().props.value).toBe('Keep this');
});
test('completed drafts reopen with every field and a download option', async () => {
  await press('Create Manually');
  const form = () => page.root.findAllByType('Keyboard')[0].findAllByType('Input');
  const values = ['Name', 'Address', '9800000000', 'Party', 'Date', 'Place', 'Incident'];
  await act(async () => form().forEach((input,i) => input.props.onChangeText(values[i])));
  await press('Preview Complaint');
  await press('Save & Close');
  await press('View & Edit');
  expect(form().map(input => input.props.value)).toEqual(values);
  await press('Preview Complaint');
  expect(labels()).toContain('Save .txt');
});

test('full-screen complaint route has a visible back action and no capped scroll area', async () => {
  await press('Create Manually');
  expect(mockPush).toHaveBeenLastCalledWith('/complaint');
  const screen = page.root.findByType(ComplaintScreen);
  expect(screen.findAllByType('Modal')).toHaveLength(0);
  expect(screen.findByType('Scroll').props.style).toEqual({flex: 1});
  await act(async () => screen.findByProps({accessibilityLabel:'Back'}).props.onPress());
  expect(page.root.findAllByType(ComplaintScreen)).toHaveLength(0);
  expect(labels()).toContain('Create Manually');
});

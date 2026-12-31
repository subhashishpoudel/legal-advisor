import React, { act } from 'react';
import FindLawyerScreen from '../app/(tabs)/lawyers';
import { useLocalSearchParams } from 'expo-router';
import { fetchApprovedLawyers } from '../utils/lawyerData';
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({replace: mockReplace}), useLocalSearchParams: jest.fn(),
}));
jest.mock('../utils/lawyerData', () => ({fetchApprovedLawyers: jest.fn()}));
jest.mock('../utils/ThemeContext', () => ({ useTheme: () => ({colors:{}}) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView:'SafeAreaView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient:'Gradient' }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('react-native', () => ({
  StyleSheet: { create: s => s }, View:'View', Text:'Text', Modal:'Modal',
  RefreshControl:'Refresh', ScrollView:'Scroll', TextInput:'Input',
  TouchableOpacity:'Button', ActivityIndicator:'Spinner',
}));

test.each([
  [{}, 'Home', '/(tabs)'],
  [{from:'profile'}, 'Profile', '/(tabs)/profile'],
  [{from:'unknown'}, 'Home', '/(tabs)'],
])('directory back arrow returns to %s origin', async (params, label, path) => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockReplace.mockClear();
  useLocalSearchParams.mockReturnValue(params);
  fetchApprovedLawyers.mockResolvedValue([]);
  let page;
  await act(async () => { page = create(React.createElement(FindLawyerScreen)); });
  const button = page.root.findByProps({accessibilityLabel:'Back to ' + label});
  expect(button.findByProps({name:'arrow-left'})).toBeDefined();
  button.props.onPress();
  expect(mockReplace).toHaveBeenCalledWith(path);
  await act(async () => page.unmount());
});

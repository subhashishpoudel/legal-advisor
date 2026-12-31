import React, { act } from 'react';
import { useConsultation } from '../utils/useConsultation';
import * as store from '../utils/chatHistory';
import { ragChat } from '../utils/ragChat';

// Use the renderer matched to this Expo SDK's React version.
const { create } = require(require.resolve('react-test-renderer', {
  paths: [require.resolve('jest-expo/package.json')],
}));
jest.mock('../utils/chatHistory', () => ({
  createSession: jest.fn(), appendMessage: jest.fn(), touchSession: jest.fn(),
  loadMessages: jest.fn(), saveConsultation: jest.fn(),
}));
jest.mock('../utils/ragChat', () => ({ ragChat: jest.fn(), getWelcomeMessage: () => 'Welcome' }));
let state, root;
function Screen({ resume }) {
  state = useConsultation('user', 'vehicle', resume, true, jest.fn());
  return null;
}
async function mount(resume) {
  await act(async () => { root = create(React.createElement(Screen, { resume })); });
}
const answer = { answer: 'Test answer', sources: [], followUpQuestions: [] };
beforeEach(() => {
  jest.resetAllMocks();
  global.IS_REACT_ACT_ENVIRONMENT = true;
  store.createSession.mockResolvedValue('session');
  ragChat.mockResolvedValue(answer);
});
afterEach(async () => {
  if (root) await act(async () => { root.unmount(); });
  root = null;
});

test('saves the question first and retries generation without duplicate writes', async () => {
  ragChat.mockRejectedValueOnce(new Error('offline'));
  await mount();
  await act(async () => {
    expect(state.handleSendMessage('Divorce?')).toBe(false);
    expect(state.handleSendMessage('Traffic fine?')).toBe(true);
    expect(state.handleSendMessage('Traffic fine?')).toBe(false);
  });
  expect(store.appendMessage).toHaveBeenCalledWith('session', 'user', 'Traffic fine?');
  expect(store.appendMessage.mock.invocationCallOrder[0]).toBeLessThan(ragChat.mock.invocationCallOrder[0]);
  expect(state.failure).toMatch(/Question saved/);
  await act(async () => { state.retry(); });
  expect(store.appendMessage).toHaveBeenCalledTimes(2);
  expect(store.createSession).toHaveBeenCalledTimes(1);
  expect(state.failure).toBe('');
  expect(state.messages.map(m => m.text)).toEqual(['Welcome','Traffic fine?',answer.answer]);
});

test('retries saving a reply without regenerating it', async () => {
  store.appendMessage.mockResolvedValueOnce().mockRejectedValueOnce(new Error('offline'));
  await mount();
  await act(async () => { state.handleSendMessage('Vehicle?'); });
  expect(state.failure).toMatch(/save the reply/);
  await act(async () => { state.retry(); });
  expect(ragChat).toHaveBeenCalledTimes(1);
  expect(state.messages).toHaveLength(3);
  expect(state.failure).toBe('');
});

test('reopening an unanswered question offers recovery without inserting it again', async () => {
  store.loadMessages.mockResolvedValue([{id: 1, role:'user', content:'Vehicle?', created_at:'2026-01-01'}]);
  await mount('existing');
  expect(state.failure).toMatch(/no saved reply/);
  await act(async () => { state.retry(); });
  expect(store.appendMessage).toHaveBeenCalledTimes(1);
  expect(store.appendMessage).toHaveBeenCalledWith('existing','assistant',answer.answer,undefined);
  expect(store.createSession).not.toHaveBeenCalled();
});

import { ragChat } from '../utils/ragChat';
import { supabase } from '../utils/supabase';
const mode = require('../utils/development');
jest.mock('../utils/development', () => ({ localMode: false }));
jest.mock('../utils/preferences', () => ({ languages: { ne: 'Nepali' }, replyLanguage: async () => 'ne' }));
jest.mock('../utils/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const original = global.fetch;
const question = 'What if I lose my driving licence?';
const history = [{role: 'user', content: question}];
const response = json => ({ ok: true, json: async () => json });
const first = { article_ref: 'A', right_name: 'Traffic', content: 'Car' };
const second = { article_ref: 'B', right_name: 'Vehicle', content: 'Licence' };

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValueOnce(response({data: [{embedding: [1]}]}));
  supabase.rpc.mockReset();
});
afterEach(() => { global.fetch = original; mode.localMode = false; });

test('demo chat makes no AI or database calls', async () => {
  mode.localMode = true;
  expect((await ragChat(history, question)).answer).toMatch(/Demo/);
  expect(global.fetch).not.toHaveBeenCalled();
  expect(supabase.rpc).not.toHaveBeenCalled();
});

test('empty evidence skips generation', async () => {
  supabase.rpc.mockResolvedValue({ data: [] });
  const result = await ragChat(history, question, 'vehicle', true);
  expect(result.answer).toMatch(/could not verify/);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('renders only referenced sources and uses the preferred reply language', async () => {
  supabase.rpc.mockResolvedValue({ data: [first, second] });
  global.fetch.mockResolvedValueOnce(response({choices: [{message: {content: 'See [2]'}}]}));
  const result = await ragChat(history, question, 'vehicle', true);
  expect(result.sources.map(s => s.articleRef)).toEqual(['B']);
  expect(JSON.parse(global.fetch.mock.calls[1][1].body).messages[0].content).toContain('Respond in Nepali');
});

test('an invented reference produces a fallback', async () => {
  supabase.rpc.mockResolvedValue({ data: [first] });
  global.fetch.mockResolvedValueOnce(response({choices: [{message: {content: 'See [2]'}}]}));
  expect((await ragChat(history, question)).sources).toEqual([]);
});

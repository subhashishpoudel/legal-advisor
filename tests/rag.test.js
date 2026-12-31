import { categoryFor, CATEGORIES } from '../utils/categoryData';
import { offTopic, retrievalQuery, selectEvidence } from '../utils/chatRules';
import { ragChat, getWelcomeMessage } from '../utils/ragChat';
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

test.each([
  ['property', 'Property Law', 'home-city', 'land registration', 'divorce'],
  ['family', 'Family Law', 'account-group', 'child custody', 'bail'],
  ['criminal', 'Criminal Law', 'gavel', 'arrest', 'inheritance'],
  ['employment', 'Employment Law', 'briefcase', 'unpaid wages', 'land registration'],
  ['business', 'Business Law', 'store', 'company registration', 'divorce'],
  ['civil', 'Civil Law', 'scale-balance', 'compensation', 'company registration'],
])('%s dashboard, welcome, suggestions, lock and retrieval agree', (id, title, icon, relevant, other) => {
  const category = categoryFor(id);
  expect(CATEGORIES).toContain(category);
  expect(category).toMatchObject({id, title, icon});
  const greeting = getWelcomeMessage(id);
  expect(greeting).toContain(title);
  expect(greeting.toLowerCase()).toContain(relevant);
  expect(category.suggestions.length).toBeGreaterThan(0);
  category.suggestions.forEach(q => expect(category.keywords.test(q)).toBe(true));
  expect(offTopic(relevant, id)).toBe(false);
  expect(offTopic(other, id)).toBe(true);
  expect(retrievalQuery([], 'Question', id)).toContain(title.toLowerCase());
  const match = { rightName: relevant, articleRef: 'A', content: relevant };
  const mismatch = { rightName: other, articleRef: 'B', content: other };
  expect(selectEvidence([mismatch, match], id, true)).toEqual([match]);
});

test.each(['land','vehicle','women','theft','cybercrime'])('keeps %s sessions addressable', id => {
  expect(categoryFor(id).id).toBe(id);
  expect(getWelcomeMessage(id)).toContain(categoryFor(id).title);
});

test('locked business chat excludes unrelated evidence before generation', async () => {
  supabase.rpc.mockResolvedValue({data: [first, {article_ref:'C',right_name:'Company registration',content:'Commercial filing'}]});
  global.fetch.mockResolvedValueOnce(response({choices:[{message:{content:'See [1]'}}]}));
  const content = 'How do I register a company?';
  const result = await ragChat([{role:'user',content}], content, 'business', true);
  expect(result.sources.map(s => s.articleRef)).toEqual(['C']);
  const prompt = JSON.parse(global.fetch.mock.calls[1][1].body).messages[0].content;
  expect(prompt).toContain('Selected topic: Business Law');
  expect(prompt).not.toContain('Traffic');
});

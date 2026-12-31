import { checkedAnswer, offTopic, retrievalQuery, selectEvidence } from '../utils/chatRules';
import { demo } from '../utils/demoHistory';

test.each([
  ['vehicle', 'How can I file for divorce?'],
  ['land', 'What is the penalty for theft?'],
  ['cybercrime', 'जग्गा विवाद'],
  ['women', 'bike registration'],
  ['family', 'How do I report an online scam?'],
  ['theft', 'What is the weather?'],
])('filters unrelated questions for %s', (topic, query) => {
  expect(offTopic(query, topic)).toBe(true);
});

test('allows overlapping topics and neutral follow-ups', () => {
  expect(offTopic('Someone stole my car', 'vehicle')).toBe(false);
  expect(offTopic('Someone stole my car', 'theft')).toBe(false);
  expect(offTopic('How much is the fine?', 'vehicle')).toBe(false);
  expect(offTopic('jagga registration', 'land')).toBe(false);
  expect(retrievalQuery(['hello','My bike was stolen'], 'What now?', 'theft'))
    .toBe('theft law in Nepal\nMy bike was stolen\nWhat now?');
});

test('locked retrieval rejects mismatched sources and missing references', () => {
  const land = { articleRef: 'A', rightName: 'Land', content: 'Boundary disputes' };
  const car = { articleRef: 'B', rightName: 'Traffic', content: 'Car registration' };
  expect(selectEvidence([car, land, {...land, articleRef: ''}], 'land', true)).toEqual([land]);
  expect(selectEvidence([car], 'land', true)).toEqual([]);
});

test('requires in-range references and rejects free-form numbered citations', () => {
  expect(checkedAnswer('See [2] then [1] and [2]', 2)).toEqual([2, 1]);
  for (const answer of ['Nothing', 'See [0]', 'See [3]', 'Section 40 [1]', 'धारा १२ [1]']) {
    expect(checkedAnswer(answer, 2)).toBeNull();
  }
});

test('keeps new sessions separate, orders updates, isolates users and clears demo state', () => {
  const first = demo.create('a','vehicle','First');
  const second = demo.create('a','vehicle','Second');
  expect(demo.sessions('a').map(s => s.id)).toEqual([second, first]);
  demo.append(first,'user','Question');
  demo.append(first,'assistant','Reply');
  expect(demo.sessions('a')[0].id).toBe(first);
  expect(demo.read(first,'a').map(m => m.role)).toEqual(['user','assistant']);
  expect(demo.read(second,'a')).toEqual([]);
  expect(demo.sessions('b')).toEqual([]);
  expect(() => demo.read(first,'b')).toThrow();
  for (let i = 0; i < 2; i++) demo.save('a',first,'First','vehicle','Reply');
  expect(demo.saved('a')).toHaveLength(1);
  demo.unsave(demo.saved('a')[0].id);
  expect(demo.saved('a')).toEqual([]);
  demo.clear();
  expect(demo.sessions('a')).toEqual([]);
});

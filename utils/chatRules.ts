import { categoryFor, chatCategories } from './categoryData';

export function offTopic(text: string, category: string) {
  const selected = categoryFor(category).keywords;
  if (!selected || selected.test(text)) return false;
  return chatCategories.some(item => item.keywords.test(text)) ||
    /\b(weather|recipes?|cricket|football|jokes?|songs?|pizza|horoscope)\b/i.test(text);
}

export function retrievalQuery(previous: string[], question: string, category: string) {
  const prior = previous.filter(q => q.trim() && !/^(hi|hello|thanks|namaste)[!. ]*$/i.test(q));
  const followUp = question.length < 55 || /\b(it|they|that|this|those|he|she|its|them)\b/i.test(question);
  const context = followUp ? prior.slice(-2).map(q => q.slice(-400)) : [];
  return [categoryFor(category).title.toLowerCase() + ' in Nepal', ...context, question].join('\n');
}

export interface Evidence { articleRef: string; rightName: string; content: string }
export function selectEvidence<T extends Evidence>(rows: T[], category: string, locked: boolean) {
  const keywords = categoryFor(category).keywords;
  return rows.filter(row => row.content?.trim() && row.articleRef?.trim() &&
    (!locked || !keywords || keywords.test([row.rightName, row.articleRef, row.content].join(' ')))).slice(0, 3);
}

// References are rendered from retrieved metadata only. Reject unrecognized
// source markers and free-form numbered legal citations in model text.
export function checkedAnswer(text: string, count: number) {
  const ids = [...text.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1]));
  if (!ids.length || ids.some(n => n < 1 || n > count) ||
      /(?:\b(?:articles?|sections?|clauses?|acts?|rules?|art\.?|sec\.?)\s*(?:no\.?\s*)?|(?:धारा|दफा|उपदफा|नियम)\s*)[\d०-९]|§/i.test(text)) return null;
  return Array.from(new Set(ids));
}

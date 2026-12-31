const topics: Record<string, RegExp> = {
  vehicle: /\b(vehicles?|traffic|licen[sc]e|driv\w*|cars?|bikes?|motor\w*|road|accident|bus|scooter|bluebook|gadi|sawari)\b|सवारी|लाइसेन्स|गाडी|दुर्घटना/i,
  land: /\b(land|property|boundar\w*|title deed|tenant|rent|landlord|jagga|lalpurja|plot)\b|जग्गा|लालपुर्जा|सम्पत्ति/i,
  women: /\b(wom[ae]n|girls?|gender|harass\w*|dowry|maternity|domestic violence|mahila)\b|महिला|दाइजो|हिंसा/i,
  theft: /\b(theft|steal\w*|stole[n]?|rob\w*|burgl\w*|thief|chori)\b|चोरी|डकैती/i,
  cybercrime: /\b(cyber\w*|online|internet|digital|social media|facebook|phishing|hacked|scam)\b|साइबर|अनलाइन/i,
  family: /\b(divorc\w*|marri\w*|custody|family|spouse|child\w*|adoption|inherit\w*|alimony|bihe|sambandha)\b|विवाह|सम्बन्ध|परिवार|बच्चा/i,
};

export function offTopic(text: string, category: string) {
  const selected = topics[category];
  if (!selected || selected.test(text)) return false;
  return Object.values(topics).some(rule => rule.test(text)) ||
    /\b(weather|recipes?|cricket|football|jokes?|songs?|pizza|horoscope)\b/i.test(text);
}

export function retrievalQuery(previous: string[], question: string, category: string) {
  const prior = previous.filter(q => q.trim() && !/^(hi|hello|thanks|namaste)[!. ]*$/i.test(q));
  const followUp = question.length < 55 || /\b(it|they|that|this|those|he|she|its|them)\b/i.test(question);
  const context = followUp ? prior.slice(-2).map(q => q.slice(-400)) : [];
  return [category + ' law in Nepal', ...context, question].join('\n');
}

export interface Evidence { articleRef: string; rightName: string; content: string }
export function selectEvidence<T extends Evidence>(rows: T[], category: string, locked: boolean) {
  return rows.filter(row => row.content?.trim() && row.articleRef?.trim() &&
    (!locked || !topics[category] || topics[category].test([row.rightName, row.content].join(' ')))).slice(0, 3);
}

// References are rendered from retrieved metadata only. Reject unrecognized
// source markers and free-form numbered legal citations in model text.
export function checkedAnswer(text: string, count: number) {
  const ids = [...text.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1]));
  if (!ids.length || ids.some(n => n < 1 || n > count) ||
      /(?:\b(?:articles?|sections?|clauses?|acts?|rules?|art\.?|sec\.?)\s*(?:no\.?\s*)?|(?:धारा|दफा|उपदफा|नियम)\s*)[\d०-९]|§/i.test(text)) return null;
  return Array.from(new Set(ids));
}

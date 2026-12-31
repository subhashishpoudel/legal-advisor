// Shared by navigation, chat UI, search and evidence filtering.
interface Category {
  id: string;
  title: string;
  icon: string;
  description: string;
  gradient: string[];
  examples: string;
  suggestions: string[];
  keywords: RegExp;
}

export const CATEGORIES: Category[] = [
  {
    id: 'property',   title: 'Property Law',    icon: 'home-city',     description: 'Land rights, property transactions, and ownership disputes',
    gradient: ['#1E3A8A', '#2563EB'],
    examples: 'Land registration, ownership and boundary disputes',
    suggestions: ['What documents do I need for land registration?', 'How do I resolve a boundary dispute?'],
    keywords: /\b(land|property|boundar\w*|title deed|tenant|rent|landlord|jagga|lalpurja|plot)\b|जग्गा|लालपुर्जा|सम्पत्ति|\b(real estate|deeds?|lease|housing|ownership|eviction|tenancy)\b/i,
  },
  {
    id: 'family',     title: 'Family Law',       icon: 'account-group', description: 'Marriage, divorce, child custody, and inheritance',
    gradient: ['#047857', '#10B981'],
    examples: 'Marriage, divorce, child custody and inheritance',
    suggestions: ['How does child custody work in Nepal?', 'What documents are needed for divorce?'],
    keywords: /\b(divorc\w*|marri\w*|custody|family|spouse|child\w*|adoption|inherit\w*|alimony|bihe|sambandha)\b|विवाह|सम्बन्ध|परिवार|बच्चा/i,
  },
  {
    id: 'criminal',   title: 'Criminal Law',     icon: 'gavel',         description: 'Criminal offenses, procedures, and defense strategies',
    gradient: ['#9D174D', '#EC4899'],
    examples: 'Criminal complaints, arrests and defence rights',
    suggestions: ['What are my rights after an arrest?', 'How do I report a theft?'],
    keywords: /\b(theft|steal\w*|stole[n]?|rob\w*|burgl\w*|thief|chori)\b|चोरी|डकैती|\b(crim\w*|arrest\w*|bail|police|assault|offen[cs]es?|fraud|prosecution|cybercrime|detention|murder)\b|अपराध|पक्राउ|फौजदारी|प्रहरी/i,
  },
  {
    id: 'employment', title: 'Employment Law',   icon: 'briefcase',     description: 'Work contracts, rights, and employer-employee relations',
    gradient: ['#991B1B', '#EF4444'],
    examples: 'Employment contracts, unpaid wages and dismissal',
    suggestions: ['What can I do about unpaid wages?', 'How much notice must my employer give me?'],
    keywords: /\b(employ\w*|labou?r|jobs?|workplace|workers?|salary|salaries|wages?|overtime|dismissal|fired|layoffs?|termination|payroll|resign\w*|work contracts?|severance|talab|jagir)\b|रोजगार|श्रम|तलब|ज्याला|कामदार/i,
  },
  {
    id: 'business',   title: 'Business Law',     icon: 'store',         description: 'Company formation, regulations, and commercial transactions',
    gradient: ['#4F46E5', '#818CF8'],
    examples: 'Company registration, business contracts, taxes and commercial disputes',
    suggestions: ['How do I register a company in Nepal?', 'What should a business contract include?'],
    keywords: /\b(business\w*|compan(y|ies)|corporat\w*|commercial|partnerships?|firms?|shareholders?|startup\w*|entrepreneur\w*|tax(es|ation)?|vat|trade|trademark\w*|commerce|byapar)\b|कम्पनी|व्यवसाय|व्यापार|वाणिज्य|कर दर्ता/i,
  },
  {
    id: 'civil',      title: 'Civil Law',        icon: 'scale-balance', description: 'Civil disputes, contracts, and compensation claims',
    gradient: ['#B45309', '#F59E0B'],
    examples: 'Civil lawsuits, contract disputes and compensation claims',
    suggestions: ['How do I file a civil lawsuit?', 'What can I claim for a breach of contract?'],
    keywords: /\b(civil|lawsuits?|contracts?|compensation|damages|negligence|litigation|injunctions?|debts?|torts?|breach|mediation)\b|देवानी|क्षतिपूर्ति|करार/i,
  },
];

// Keep old IDs on saved sessions so opening one never rewrites its history.
const legacy = [
  { id: 'land', title: 'Land Law', icon: 'home-city', examples: 'Land registration and ownership',
    suggestions: ['What documents do I need for land registration?'], keywords: /\b(land|property|boundar\w*|title deed|tenant|rent|landlord|jagga|lalpurja|plot)\b|जग्गा|लालपुर्जा|सम्पत्ति/i },
  { id: 'vehicle', title: 'Vehicle Law', icon: 'car', examples: 'Traffic rules and driving licences',
    suggestions: ['How do I renew a driving licence?'], keywords: /\b(vehicles?|traffic|licen[sc]e|driv\w*|cars?|bikes?|motor\w*|road|accident|bus|scooter|bluebook|gadi|sawari)\b|सवारी|लाइसेन्स|गाडी|दुर्घटना/i },
  { id: 'theft', title: 'Theft Law', icon: 'gavel', examples: 'Theft reports and stolen property',
    suggestions: ['How do I report a stolen phone?'], keywords: /\b(theft|steal\w*|stole[n]?|rob\w*|burgl\w*|thief|chori)\b|चोरी|डकैती/i },
  { id: 'women', title: 'Women’s Rights', icon: 'human-female', examples: 'Workplace harassment and gender discrimination',
    suggestions: ['Where can I report workplace harassment?'], keywords: /\b(wom[ae]n|girls?|gender|harass\w*|dowry|maternity|domestic violence|mahila)\b|महिला|दाइजो|हिंसा/i },
  { id: 'cybercrime', title: 'Cybercrime Law', icon: 'shield-lock', examples: 'Online fraud and digital crime',
    suggestions: ['How can I report an online scam?'], keywords: /\b(cyber\w*|online|internet|digital|social media|facebook|phishing|hacked|scam)\b|साइबर|अनलाइन/i },
];
const general = {
  id: 'general', title: 'General Law', icon: 'scale-balance', examples: 'Legal questions',
  suggestions: [] as string[], keywords: undefined,
};

export const chatCategories = [...CATEGORIES, ...legacy];

export function categoryFor(id = 'general') {
  return chatCategories.find(category => category.id === id) ?? general;
}

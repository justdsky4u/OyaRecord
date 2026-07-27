import { VoiceIntentResponse, IntentType } from './types';

// Multi-lingual compound number replacements (Multipliers placed before/after digits)
const COMPOUND_REPLACEMENTS: { regex: RegExp; value: string }[] = [
  // English (Number + thousand)
  { regex: /\bone\s+thousand\b/gi, value: '1000' },
  { regex: /\btwo\s+thousand\b/gi, value: '2000' },
  { regex: /\bthree\s+thousand\b/gi, value: '3000' },
  { regex: /\bfour\s+thousand\b/gi, value: '4000' },
  { regex: /\bfive\s+thousand\b/gi, value: '5000' },
  { regex: /\bsix\s+thousand\b/gi, value: '6000' },
  { regex: /\bseven\s+thousand\b/gi, value: '7000' },
  { regex: /\beight\s+thousand\b/gi, value: '8000' },
  { regex: /\bnine\s+thousand\b/gi, value: '9000' },
  { regex: /\bten\s+thousand\b/gi, value: '10000' },

  // Hausa (dubu + Number)
  { regex: /\bdubu\s+(ɗaya|daya)\b/gi, value: '1000' },
  { regex: /\bdubu\s+biyu\b/gi, value: '2000' },
  { regex: /\bdubu\s+uku\b/gi, value: '3000' },
  { regex: /\bdubu\s+(huɗu|hudu)\b/gi, value: '4000' },
  { regex: /\bdubu\s+biyar\b/gi, value: '5000' },
  { regex: /\bdubu\s+shida\b/gi, value: '6000' },
  { regex: /\bdubu\s+bakwai\b/gi, value: '7000' },
  { regex: /\bdubu\s+takwas\b/gi, value: '8000' },
  { regex: /\bdubu\s+tara\b/gi, value: '9000' },
  { regex: /\bdubu\s+goma\b/gi, value: '10000' },

  // Igbo (puku + Number)
  { regex: /\bpuku\s+otu\b/gi, value: '1000' },
  { regex: /\bpuku\s+(abụọ|abuo)\b/gi, value: '2000' },
  { regex: /\bpuku\s+(atọ|ato)\b/gi, value: '3000' },
  { regex: /\bpuku\s+(anọ|ano)\b/gi, value: '4000' },
  { regex: /\bpuku\s+ise\b/gi, value: '5000' },
  { regex: /\bpuku\s+isii\b/gi, value: '6000' },
  { regex: /\bpuku\s+asaa\b/gi, value: '7000' },
  { regex: /\bpuku\s+(asatọ|asato)\b/gi, value: '8000' },
  { regex: /\bpuku\s+itolu\b/gi, value: '9000' },
  { regex: /\bpuku\s+iri\b/gi, value: '10000' },

  // Yoruba (ẹgbẹrun + Number)
  { regex: /\b(ẹgbẹrun|egberun)\s+ọkan\b/gi, value: '1000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹji|meji)\b/gi, value: '2000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹta|meta)\b/gi, value: '3000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹrin|merin)\b/gi, value: '4000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹrun|marun)\b/gi, value: '5000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹfa|mefa)\b/gi, value: '6000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹje|meje)\b/gi, value: '7000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹjọ|mejo)\b/gi, value: '8000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹsan|mesan)\b/gi, value: '9000' },
  { regex: /\b(ẹgbẹrun|egberun)\s+(mẹwa|mewa)\b/gi, value: '10000' },
];

const WORD_TO_DIGIT: Record<string, string> = {
  // English
  'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10',
  // Yoruba
  'okan': '1', 'ọkan': '1', 'meji': '2', 'mẹji': '2', 'meta': '3', 'mẹta': '3', 'merin': '4', 'mẹrin': '4', 'marun': '5', 'mẹrun': '5', 'mefa': '6', 'mẹfa': '6', 'meje': '7', 'mẹje': '7', 'mejo': '8', 'mẹjọ': '8', 'mesan': '9', 'mẹsan': '9', 'mewa': '10', 'mẹwa': '10',
  // Hausa
  'daya': '1', 'ɗaya': '1', 'biyu': '2', 'uku': '3', 'hudu': '4', 'huɗu': '4', 'biyar': '5', 'shida': '6', 'bakwai': '7', 'takwas': '8', 'tara': '9', 'goma': '10',
  // Igbo
  'otu': '1', 'abuo': '2', 'abụọ': '2', 'ato': '3', 'atọ': '3', 'ano': '4', 'anọ': '4', 'ise': '5', 'isii': '6', 'asaa': '7', 'asato': '8', 'asatọ': '8', 'itolu': '9', 'iri': '10'
};

function normalizeNumbers(text: string): string {
  let normalized = text.toLowerCase();
  
  // 1. Run compound word replacements first (e.g. "dubu tara" -> "9000")
  for (const item of COMPOUND_REPLACEMENTS) {
    normalized = normalized.replace(item.regex, item.value);
  }

  // 2. Replace individual word numbers with digits
  for (const [word, digit] of Object.entries(WORD_TO_DIGIT)) {
    const regex = new RegExp(`\\b${word}\\b`, 'g');
    normalized = normalized.replace(regex, digit);
  }

  return normalized;
}

function extractNumbers(text: string): number[] {
  const normalized = normalizeNumbers(text);
  const numbers: number[] = [];

  // Pattern 1: Number + k / thousand / million (e.g. "9k", "5k", "3 thousand")
  const suffixRegex = /\b(\d+)\s*(thousand|million|k)\b/g;
  let match;
  const processedIndices = new Set<number>();

  while ((match = suffixRegex.exec(normalized)) !== null) {
    const num = parseInt(match[1], 10);
    const unit = match[2];
    let val = num;
    if (unit === 'thousand' || unit === 'k') val = num * 1000;
    if (unit === 'million') val = num * 1000000;
    numbers.push(val);
    processedIndices.add(match.index);
  }

  // Pattern 2: Standalone numbers
  const standaloneRegex = /\b(\d+)\b/g;
  while ((match = standaloneRegex.exec(normalized)) !== null) {
    let alreadyProcessed = false;
    for (const idx of processedIndices) {
      if (Math.abs(match.index - idx) < 10) {
        alreadyProcessed = true;
        break;
      }
    }
    if (!alreadyProcessed) {
      numbers.push(parseInt(match[1], 10));
    }
  }

  return numbers;
}

export function parseVoiceInputLocal(text: string): VoiceIntentResponse {
  const cleanedText = text.toLowerCase().trim();

  // Initial Response Mock
  const response: VoiceIntentResponse = {
    intent: 'unknown',
    confidence: 0.5,
    raw_text: text,
    data: {}
  };

  // Define Keyword dictionaries
  const intents = {
    sale: [
      'sold', 'sell', 'sale', 'buy', 'bought', 'give', 'give am', 'pay for', // EN/Pidgin
      'ta', 'ra', 'fún', 'fun', 'ra fun', // Yoruba
      'sayar', 'sayar da', 'saye', 'sayi', // Hausa
      'zụrụ', 'zuru', 'rere', 'goro' // Igbo
    ],
    inventory: [
      'add', 'stock', 'store', 'restock', 'remain', 'inventory', 'quantity in', // EN/Pidgin
      'kún', 'fi kún', 'fi kun', 'ní', 'ni', 'ikojọpọ', // Yoruba
      'ƙara', 'kara', 'shigar', 'ajiye', 'kaya', // Hausa
      'gbakwunye', 'nweta', 'karia', 'ihe nkwakọba' // Igbo
    ],
    debt: [
      'owe', 'owes', 'owed', 'debt', 'borrow', 'never pay', 'credit', 'collect credit', // EN/Pidgin
      'gbese', 'jẹ gbese', 'je gbese', 'awin', // Yoruba
      'bashi', 'dauki bashi', 'bin bashi', // Hausa
      'ụgwọ', 'ugwo', 'ji ugwọ', 'ji ugwo' // Igbo
    ]
  };

  // Match Intent by evaluating keyword presence and weighting strong indicators
  let saleMatches = 0;
  let inventoryMatches = 0;
  let debtMatches = 0;

  for (const keyword of intents.sale) {
    if (new RegExp(`\\b${keyword}\\b`, 'i').test(cleanedText)) saleMatches++;
  }
  for (const keyword of intents.inventory) {
    if (new RegExp(`\\b${keyword}\\b`, 'i').test(cleanedText)) inventoryMatches++;
  }
  for (const keyword of intents.debt) {
    if (new RegExp(`\\b${keyword}\\b`, 'i').test(cleanedText)) debtMatches++;
  }

  // Strong overrides: "credit", "bashi", "gbese", "ugwo", "owe", "owes" heavily weigh towards debt
  const strongDebtIndicators = ['credit', 'bashi', 'gbese', 'ugwo', 'ụgwọ', 'owe', 'owes'];
  const hasStrongDebt = strongDebtIndicators.some(w => new RegExp(`\\b${w}\\b`, 'i').test(cleanedText));

  if (hasStrongDebt) {
    debtMatches += 5; // Heavily weight debt
  }

  let matchedIntent: IntentType = 'unknown';
  let maxMatches = Math.max(saleMatches, inventoryMatches, debtMatches);

  if (maxMatches > 0) {
    if (maxMatches === debtMatches) matchedIntent = 'debt';
    else if (maxMatches === inventoryMatches) matchedIntent = 'inventory';
    else matchedIntent = 'sale';
    
    response.intent = matchedIntent;
    response.confidence = Math.min(0.7 + (maxMatches * 0.05), 0.95);
  }

  // Common items in Nigeria
  const itemMap: Record<string, string> = {
    'rice': 'rice', 'shinkafa': 'rice', 'osikapa': 'rice',
    'beans': 'beans', 'wake': 'beans', 'agwa': 'beans',
    'garri': 'garri', 'gari': 'garri',
    'yam': 'yam', 'doya': 'yam', 'ji': 'yam',
    'oil': 'oil', 'mai': 'oil', 'mmanụ': 'oil', 'mmanu': 'oil',
    'bread': 'bread', 'burodi': 'bread',
    'sugar': 'sugar', 'sukari': 'sugar',
    'soap': 'soap', 'sabulun': 'soap', 'ncha': 'soap',
    'coke': 'coke', 'indomie': 'indomie', 'egg': 'egg', 'kwai': 'egg', 'akwa': 'egg'
  };

  // Identify Item
  let detectedItem: string | undefined;
  for (const [key, normalized] of Object.entries(itemMap)) {
    if (cleanedText.includes(key)) {
      detectedItem = normalized;
      break;
    }
  }

  // Extract Numbers (Quantity and Amount) using our advanced parser
  const extractedNumbers = extractNumbers(cleanedText);

  // Allocate values identically across all intents
  if (extractedNumbers.length > 0) {
    if (extractedNumbers.length === 1) {
      if (extractedNumbers[0] >= 100) {
        response.data.amount = extractedNumbers[0];
        response.data.quantity = 1;
      } else {
        response.data.quantity = extractedNumbers[0];
      }
    } else {
      const sorted = [...extractedNumbers].sort((a, b) => a - b);
      response.data.quantity = sorted[0];
      response.data.amount = sorted[sorted.length - 1];
    }
  }

  if (detectedItem) {
    response.data.item = detectedItem;
  }

  // Extract Customer Name for Debt
  if (response.intent === 'debt') {
    // Pattern 1: [Name] owes... or [Name] bashi... or [Name] ji ugwo...
    const subjectMatch = cleanedText.match(/\b([a-z]{3,15})\s+(?:owes?|owe|bashi|gbese|ugwo|ụgwọ|ji\s+ugwọ|ji\s+ụgwọ)\b/i);
    
    // Pattern 2: bashi [Name], gbese [Name], ugwo [Name], to [Name], for [Name]
    const objectMatch = cleanedText.match(/\b(?:bashi|gbese|ugwo|ụgwọ|to|for|from|debt)\s+([a-z]{3,15})\b/i);

    let customerName = 'Customer';
    if (subjectMatch && subjectMatch[1] && !['me', 'i', 'he', 'she', 'they'].includes(subjectMatch[1])) {
      customerName = subjectMatch[1];
    } else if (objectMatch && objectMatch[1] && !['me', 'him', 'her', 'them', 'naira', 'kobo', 'credit'].includes(objectMatch[1])) {
      customerName = objectMatch[1];
    }

    response.data.customer_name = customerName.charAt(0).toUpperCase() + customerName.slice(1);
    response.data.status = 'unpaid';
  }

  return response;
}

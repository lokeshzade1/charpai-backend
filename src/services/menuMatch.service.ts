import Fuse from 'fuse.js';
import menuItemModel, { MenuItem, MenuItemDocument, MenuVariant } from '@models/menuItem.model';
import { seedMenuItems } from '@/seeds/menu.seed';

export interface ExtractedClause {
  rawClause: string;
  quantity: number;
  portionHint: string | null;
  dishQuery: string;
}

export interface MatchedBillItem {
  menuItemId: string;
  name: string;
  category: string;
  dietType: string;
  variantLabel: string;
  variants: MenuVariant[];
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  matchScore: number;
}

export interface ConfirmationCandidate {
  menuItemId: string;
  name: string;
  category: string;
  dietType: string;
  variants: MenuVariant[];
  score: number;
}

export interface PendingConfirmation {
  rawClause: string;
  spokenQuery: string;
  quantity: number;
  portionHint: string | null;
  reason: 'AMBIGUOUS_ITEM' | 'NO_MATCH' | 'VARIANT_REQUIRED';
  matchedItem?: ConfirmationCandidate;
  candidates: ConfirmationCandidate[];
}

export interface VoiceOrderMatchResult {
  transcript: string;
  matchedItems: MatchedBillItem[];
  pendingConfirmations: PendingConfirmation[];
  billPreview: {
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    grandTotal: number;
  };
}

type LeanMenuItem = MenuItem & {
  _id: { toString(): string };
};

type CachedMenuItem = LeanMenuItem & {
  phoneticName: string;
  phoneticAliases: string[];
};

let cachedItems: CachedMenuItem[] = [];
let fuseIndex: Fuse<CachedMenuItem> | null = null;

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  won: 1,
  ek: 1,
  two: 2,
  to: 2,
  too: 2,
  do: 2,
  three: 3,
  tree: 3,
  teen: 3,
  tin: 3,
  four: 4,
  for: 4,
  char: 4,
  five: 5,
  paanch: 5,
  panch: 5,
  six: 6,
  chhah: 6,
  cheh: 6,
  seven: 7,
  saat: 7,
  eight: 8,
  ate: 8,
  aath: 8,
  nine: 9,
  nau: 9,
  ten: 10,
  das: 10,
  twelve: 12,
  dozen: 12,
};

// Multi-word patterns checked before single-word patterns
const PORTION_PATTERNS: Array<{ pattern: RegExp; normalized: string }> = [
  { pattern: /\bhalf\s+handi\b/i, normalized: 'half handi' },
  { pattern: /\baadha\s+handi\b/i, normalized: 'half handi' },
  { pattern: /\bfull\s+handi\b/i, normalized: 'full handi' },
  { pattern: /\bhalf\s+plate\b/i, normalized: 'half' },
  { pattern: /\bfull\s+plate\b/i, normalized: 'full' },
  { pattern: /\bhalf\b/i, normalized: 'half' },
  { pattern: /\baadha\b/i, normalized: 'half' },
  { pattern: /\bfull\b/i, normalized: 'full' },
  { pattern: /\bplate\b/i, normalized: 'plate' },
  { pattern: /\bplates\b/i, normalized: 'plate' },
  { pattern: /\bportion\b/i, normalized: 'portion' },
  { pattern: /\bdry\b/i, normalized: 'dry' },
  { pattern: /\bsauce\b/i, normalized: 'sauce' },
  { pattern: /\bgravy\b/i, normalized: 'sauce' },
  { pattern: /\bsmall\b/i, normalized: 'small' },
  { pattern: /\blarge\b/i, normalized: 'large' },
];

const FILLER_WORDS_REGEX =
  /\b(i would like|i want|can i get|could i get|give me|please|pls|add|want|need|order|bring|make|get me|we want|daal do|dal do|likho|chahiye|karo|dena|de do|lagao|laga do|banao|piece|pieces|pcs|nos|sir|bhaiya|the|some|of)\b/gi;

// Ignore common Whisper silence/noise hallucinations
const HALLUCINATION_SET = new Set([
  'thank you',
  'thanks',
  'thanks for watching',
  'you',
  'bye',
  'goodbye',
  'ok',
  'okay',
  'yes',
  'no',
  'hi',
  'hello',
  'hey',
  'hmm',
  'uh',
  'um',
  'blank audio',
  'music',
  'silence',
  'inaudible',
]);

// Split spoken text before inline quantities (e.g. "2 butter roti 1 chicken bhuna") without breaking "Chicken 65" / "Paneer 65"
const INLINE_QTY_SPLIT_REGEX =
  /\s+(?=(?:[1-9]|1[0-9]|20|one|ek|two|do|three|teen|tin|four|char|five|paanch|panch|six|chhah|cheh|seven|saat|eight|aath|nine|nau|ten|das)\b(?!\s*(?:pcs|pieces)))/gi;

/**
 * Normalizes common Whisper mishearings and Indian-English phonetic variations
 * so "chicken buna" -> "chicken bhuna", "panir tika" -> "paneer tikka", etc.
 */
export function normalizeDishPhrases(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bbetter\s+roti\b/g, 'butter roti')
    .replace(/\bwater\s+roti\b/g, 'butter roti')
    .replace(/\bbetter\s+naan\b/g, 'butter naan')
    .replace(/\bwater\s+naan\b/g, 'butter naan')
    .replace(/\bbetter\s+chicken\b/g, 'butter chicken')
    .replace(/\bpan\s+here\b/g, 'paneer')
    .replace(/\bpan\s+ear\b/g, 'paneer')
    .replace(/\bjeera\s+rise\b/g, 'jeera rice')
    .replace(/\bplain\s+rise\b/g, 'plain rice')
    .replace(/\bfried\s+rise\b/g, 'fried rice')
    .replace(/\bgarlic\s+rise\b/g, 'garlic rice')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toPhoneticKey(text: string): string {
  return normalizeDishPhrases(text)
    .replace(/ph/g, 'f')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/chh/g, 'ch')
    .replace(/([bdgkjt])h/g, '$1')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/([a-z])\1+/g, '$1')
    .trim();
}

function decorateForCache(doc: LeanMenuItem): CachedMenuItem {
  return {
    ...doc,
    phoneticName: toPhoneticKey(doc.name),
    phoneticAliases: (doc.aliases || []).map(a => toPhoneticKey(a)),
  };
}

/**
 * Loads active menu items from MongoDB into memory and builds the Fuse.js index.
 * Auto-seeds the menu collection if empty.
 */
export async function refreshMenuCache(): Promise<void> {
  let docs = (await menuItemModel.find({ isAvailable: true }).lean()) as unknown as LeanMenuItem[];

  if (docs.length === 0) {
    await seedMenuItems();
    docs = (await menuItemModel.find({ isAvailable: true }).lean()) as unknown as LeanMenuItem[];
  }

  cachedItems = docs.map(decorateForCache);
  fuseIndex = new Fuse(cachedItems, {
    includeScore: true,
    threshold: 0.48,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: 'name', weight: 0.45 },
      { name: 'aliases', weight: 0.25 },
      { name: 'phoneticName', weight: 0.2 },
      { name: 'phoneticAliases', weight: 0.1 },
    ],
  });
}

async function ensureMenuLoaded(): Promise<void> {
  if (!fuseIndex || cachedItems.length === 0) {
    await refreshMenuCache();
  }
}

export function getAllCachedMenuItems(): CachedMenuItem[] {
  return cachedItems;
}

/**
 * Splits a raw transcript into individual item order clauses and extracts quantity + portion + dish query.
 */
export function extractOrderClauses(transcript: string): ExtractedClause[] {
  const normalized = transcript
    .replace(/[.,;!?]+/g, ',')
    .replace(/\s+(?:and|aur|plus|\+|&)\s+/gi, ',')
    .trim();

  const rawSegments = normalized
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);

  const rawParts: string[] = [];
  for (const segment of rawSegments) {
    const cleanedSegment = segment.replace(FILLER_WORDS_REGEX, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanedSegment) continue;
    const splitByQty = cleanedSegment
      .split(INLINE_QTY_SPLIT_REGEX)
      .map(s => s.trim())
      .filter(Boolean);
    rawParts.push(...splitByQty);
  }

  const clauses: ExtractedClause[] = [];

  for (const part of rawParts) {
    let working = part.replace(/\s+/g, ' ').trim();
    if (!working) continue;

    // 1. Extract leading quantity (digits or number words / Whisper homophones)
    let quantity = 1;
    const tokens = working.split(' ');
    const firstLower = tokens[0].toLowerCase();

    if (/^\d+(\.\d+)?$/.test(firstLower)) {
      quantity = Math.max(0.5, parseFloat(firstLower));
      tokens.shift();
    } else if (NUMBER_WORDS[firstLower] !== undefined && tokens.length > 1) {
      quantity = NUMBER_WORDS[firstLower];
      tokens.shift();
    }

    working = tokens.join(' ').trim();
    if (!working) continue;

    // 2. Extract portion hint (preserve "half fry" as a dish name)
    let portionHint: string | null = null;
    const isHalfFry = /\bhalf\s+fry\b/i.test(working);

    if (!isHalfFry) {
      for (const { pattern, normalized: normPortion } of PORTION_PATTERNS) {
        if (pattern.test(working)) {
          portionHint = normPortion;
          working = working.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
          break;
        }
      }
    }

    // Handle cases where quantity appeared after portion (e.g. "half handi 2 chicken bhuna")
    const postTokens = working.split(' ').filter(Boolean);
    if (postTokens.length > 1 && quantity === 1) {
      const maybeNum = postTokens[0].toLowerCase();
      if (/^\d+(\.\d+)?$/.test(maybeNum)) {
        quantity = Math.max(0.5, parseFloat(maybeNum));
        postTokens.shift();
        working = postTokens.join(' ').trim();
      }
    }

    const dishQuery = normalizeDishPhrases(working);
    if (!dishQuery || HALLUCINATION_SET.has(dishQuery) || dishQuery.length < 2) {
      continue;
    }

    clauses.push({
      rawClause: part,
      quantity,
      portionHint,
      dishQuery,
    });
  }

  return clauses;
}

function findMatchingVariant(variants: MenuVariant[], portionHint: string | null, directMode: boolean): MenuVariant | null {
  if (variants.length === 1) {
    return variants[0];
  }

  if (portionHint) {
    const hint = portionHint.toLowerCase();
    const matched = variants.find(
      v => v.label.toLowerCase() === hint || v.label.toLowerCase().includes(hint) || v.aliases.some(a => a.toLowerCase() === hint),
    );
    if (matched) return matched;
  }

  const defaultVariant = variants.find(v => v.isDefault);
  if (defaultVariant) return defaultVariant;

  return directMode ? variants[0] : null;
}

function toCandidate(item: CachedMenuItem, score: number): ConfirmationCandidate {
  return {
    menuItemId: item._id.toString(),
    name: item.name,
    category: item.category,
    dietType: item.dietType,
    variants: item.variants,
    score: Math.round(score * 1000) / 1000,
  };
}

function computeCombinedRank(query: string, phoneticQuery: string, candidate: CachedMenuItem, fuseScore: number): number {
  const queryWords = query.split(' ').filter(Boolean);
  const nameWords = normalizeDishPhrases(candidate.name).split(' ').filter(Boolean);

  const overlapCount = queryWords.filter(w => nameWords.includes(w)).length;
  const overlapRatio = queryWords.length > 0 ? overlapCount / queryWords.length : 0;
  const lengthPenalty = Math.abs(nameWords.length - queryWords.length) * 0.05;
  const phoneticExactBonus = candidate.phoneticName === phoneticQuery || candidate.phoneticAliases.includes(phoneticQuery) ? 0.35 : 0;

  return fuseScore - overlapRatio * 0.25 - phoneticExactBonus + lengthPenalty;
}

/**
 * Matches a spoken transcript against MongoDB MenuItems using exact, phonetic, and Fuse.js fuzzy search.
 */
export async function matchVoiceOrder(transcript: string, taxRate = 0.05, directMode = true): Promise<VoiceOrderMatchResult> {
  await ensureMenuLoaded();

  const clauses = extractOrderClauses(transcript);
  const matchedItems: MatchedBillItem[] = [];
  const pendingConfirmations: PendingConfirmation[] = [];

  for (const clause of clauses) {
    const query = clause.dishQuery;
    const phoneticQuery = toPhoneticKey(query);

    // 1. Fast exact or phonetic-exact match on name or aliases
    const exactMatch = cachedItems.find(
      item =>
        item.name.toLowerCase() === query ||
        item.aliases.some(a => a.toLowerCase() === query) ||
        item.phoneticName === phoneticQuery ||
        item.phoneticAliases.includes(phoneticQuery),
    );

    if (exactMatch) {
      const variant = findMatchingVariant(exactMatch.variants, clause.portionHint, directMode);
      if (variant) {
        matchedItems.push({
          menuItemId: exactMatch._id.toString(),
          name: exactMatch.name,
          category: exactMatch.category,
          dietType: exactMatch.dietType,
          variantLabel: variant.label,
          variants: exactMatch.variants,
          quantity: clause.quantity,
          unitPrice: variant.price,
          totalPrice: Math.round(clause.quantity * variant.price * 100) / 100,
          matchScore: 0,
        });
      } else {
        pendingConfirmations.push({
          rawClause: clause.rawClause,
          spokenQuery: query,
          quantity: clause.quantity,
          portionHint: clause.portionHint,
          reason: 'VARIANT_REQUIRED',
          matchedItem: toCandidate(exactMatch, 0),
          candidates: [toCandidate(exactMatch, 0)],
        });
      }
      continue;
    }

    // 2. Fuzzy search via Fuse.js (search both original normalized query and phonetic key)
    const fuseResults = fuseIndex!.search(query, { limit: 6 });

    if (fuseResults.length === 0) {
      pendingConfirmations.push({
        rawClause: clause.rawClause,
        spokenQuery: query,
        quantity: clause.quantity,
        portionHint: clause.portionHint,
        reason: 'NO_MATCH',
        candidates: [],
      });
      continue;
    }

    // Re-rank top results using word overlap + length closeness + phonetic match
    const reranked = fuseResults
      .map(r => ({
        item: r.item,
        fuseScore: r.score ?? 1,
        combinedRank: computeCombinedRank(query, phoneticQuery, r.item, r.score ?? 1),
      }))
      .sort((a, b) => a.combinedRank - b.combinedRank);

    const top = reranked[0];
    const second = reranked[1];

    const isConfident = directMode ? top.fuseScore <= 0.48 : top.fuseScore <= 0.3 && (!second || second.combinedRank - top.combinedRank >= 0.08);

    if (!isConfident) {
      pendingConfirmations.push({
        rawClause: clause.rawClause,
        spokenQuery: query,
        quantity: clause.quantity,
        portionHint: clause.portionHint,
        reason: 'AMBIGUOUS_ITEM',
        candidates: reranked.slice(0, 3).map(r => toCandidate(r.item, r.fuseScore)),
      });
      continue;
    }

    const variant = findMatchingVariant(top.item.variants, clause.portionHint, directMode);
    if (!variant) {
      pendingConfirmations.push({
        rawClause: clause.rawClause,
        spokenQuery: query,
        quantity: clause.quantity,
        portionHint: clause.portionHint,
        reason: 'VARIANT_REQUIRED',
        matchedItem: toCandidate(top.item, top.fuseScore),
        candidates: [toCandidate(top.item, top.fuseScore)],
      });
      continue;
    }

    matchedItems.push({
      menuItemId: top.item._id.toString(),
      name: top.item.name,
      category: top.item.category,
      dietType: top.item.dietType,
      variantLabel: variant.label,
      variants: top.item.variants,
      quantity: clause.quantity,
      unitPrice: variant.price,
      totalPrice: Math.round(clause.quantity * variant.price * 100) / 100,
      matchScore: Math.round(top.fuseScore * 1000) / 1000,
    });
  }

  const subtotal = matchedItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
  const grandTotal = Math.round((subtotal + taxAmount) * 100) / 100;

  return {
    transcript,
    matchedItems,
    pendingConfirmations,
    billPreview: {
      subtotal,
      taxRate,
      taxAmount,
      grandTotal,
    },
  };
}

/**
 * Teaches MongoDB a new spoken alias after the owner confirms an ambiguous item,
 * and refreshes the in-memory search index.
 */
export async function learnMenuAlias(menuItemId: string, spokenAlias: string): Promise<MenuItemDocument | null> {
  const cleanAlias = normalizeDishPhrases(spokenAlias);
  if (!cleanAlias) return null;

  const updated = await menuItemModel.findByIdAndUpdate(menuItemId, { $addToSet: { aliases: cleanAlias } }, { new: true });

  await refreshMenuCache();
  return updated;
}

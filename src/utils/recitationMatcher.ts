/**
 * Pure Arabic recitation comparison & phrase segmentation utilities.
 * Keeps original authentic Arabic texts completely intact for display while
 * normalizing strictly for spoken-word matching.
 */

export interface HighlightClause {
  index: number;
  text: string;
  startRatio: number;
  endRatio: number;
}

export interface WordComparisonToken {
  word: string;
  normalized: string;
  status: 'matched' | 'missed';
}

export interface RecitationComparisonResult {
  expectedCount: number;
  matchedCount: number;
  missedCount: number;
  accuracyPct: number;
  grade: 'excellent' | 'good' | 'practice';
  tokens: WordComparisonToken[];
  extraWords: string[];
  spokenTranscript: string;
}

// Tashkeel (harakat), superscript alif, Quranic annotation marks, tatweel, and ornate verse end markers
const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DD]/g;
const NON_WORD_PUNCT_RE = /[^\u0621-\u064A0-9\s]/g;

/**
 * Normalize an Arabic string for spoken comparison (never used for display!).
 */
export function normalizeArabicForRecitation(input: string): string {
  return input
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // آ أ إ ٱ -> ا
    .replace(/\u0649/g, '\u064A') // ى -> ي
    .replace(/\u0629/g, '\u0647') // ة -> ه
    .replace(/\u0624/g, '\u0648') // ؤ -> و
    .replace(/\u0626/g, '\u064A') // ئ -> ي
    .replace(NON_WORD_PUNCT_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tokenize an authentic Arabic text while keeping original display spelling (with tashkeel).
 */
export function tokenizeDisplayWords(textAr: string): Array<{ display: string; normalized: string }> {
  const rawTokens = textAr
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const result: Array<{ display: string; normalized: string }> = [];
  for (const raw of rawTokens) {
    const normalized = normalizeArabicForRecitation(raw);
    if (!normalized) continue;
    // Strip trailing pure punctuation from display token only if needed, keep word intact
    const subNorms = normalized.split(' ').filter(Boolean);
    if (subNorms.length === 1) {
      result.push({ display: raw, normalized: subNorms[0] });
    } else {
      for (const sn of subNorms) {
        result.push({ display: sn, normalized: sn });
      }
    }
  }
  return result;
}

/**
 * Clean lightweight edit-distance similarity (0..1) for small Arabic STT variations
 * (e.g., missing/added definite article or minor consonant mismatch in a long word).
 */
function wordSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  // Ignore leading 'و' conjunction differences only for longer words
  if (a.length >= 4 && b.length >= 4 && (a === `و${b}` || b === `و${a}`)) return 0.92;
  const maxLen = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) > 2) return 0;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return (maxLen - dp[b.length]) / maxLen;
}

function isWordMatch(expectedNorm: string, spokenNorm: string): boolean {
  if (expectedNorm === spokenNorm) return true;
  if (expectedNorm.length <= 2 || spokenNorm.length <= 2) return false;
  return wordSimilarity(expectedNorm, spokenNorm) >= 0.78;
}

/**
 * Order-aware LCS comparison of spoken Arabic transcript against expected authentic text.
 */
export function compareRecitation(
  expectedAr: string,
  spokenTranscript: string,
): RecitationComparisonResult {
  const expectedWords = tokenizeDisplayWords(expectedAr);
  const spokenNormStr = normalizeArabicForRecitation(spokenTranscript);
  const spokenWords = spokenNormStr ? spokenNormStr.split(' ').filter(Boolean) : [];

  const n = expectedWords.length;
  const m = spokenWords.length;

  if (n === 0) {
    return {
      expectedCount: 0,
      matchedCount: 0,
      missedCount: 0,
      accuracyPct: 0,
      grade: 'practice',
      tokens: [],
      extraWords: spokenWords,
      spokenTranscript: spokenTranscript.trim(),
    };
  }

  // LCS matrix
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (isWordMatch(expectedWords[i].normalized, spokenWords[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchedExpected = new Set<number>();
  const matchedSpoken = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (isWordMatch(expectedWords[i].normalized, spokenWords[j])) {
      matchedExpected.add(i);
      matchedSpoken.add(j);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  const tokens: WordComparisonToken[] = expectedWords.map((w, idx) => ({
    word: w.display,
    normalized: w.normalized,
    status: matchedExpected.has(idx) ? 'matched' : 'missed',
  }));

  const extraWords = spokenWords.filter((_, idx) => !matchedSpoken.has(idx));
  const matchedCount = matchedExpected.size;
  const missedCount = n - matchedCount;
  const accuracyPct = Math.round((matchedCount / n) * 100);
  const grade: RecitationComparisonResult['grade'] =
    accuracyPct >= 88 ? 'excellent' : accuracyPct >= 62 ? 'good' : 'practice';

  return {
    expectedCount: n,
    matchedCount,
    missedCount,
    accuracyPct,
    grade,
    tokens,
    extraWords,
    spokenTranscript: spokenTranscript.trim(),
  };
}

/**
 * Split authentic Arabic text into natural recitation clauses preserving EVERY
 * character verbatim (including tashkeel & punctuation) and assigning proportional
 * playback progress ranges [startRatio, endRatio].
 */
export function splitIntoHighlightClauses(textAr: string): HighlightClause[] {
  const trimmed = textAr.trim();
  if (!trimmed) return [];

  // Break right after Quranic stop marks, verse markers, Arabic comma, or sentence period
  const rawParts = trimmed
    .split(/(?<=[،.۝ۚۗۖ])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Merge tiny fragments with neighbor to keep highlighting smooth and readable
  const merged: string[] = [];
  for (const part of rawParts) {
    const plainLen = normalizeArabicForRecitation(part).length;
    if (merged.length > 0 && plainLen < 8) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }

  const weights = merged.map((part) => {
    const letterLen = Math.max(4, normalizeArabicForRecitation(part).length);
    // Slight weight for natural breath pause at clause end
    return letterLen + 4;
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cursor = 0;
  return merged.map((text, index) => {
    const startRatio = cursor / totalWeight;
    cursor += weights[index];
    const endRatio = index === merged.length - 1 ? 1 : cursor / totalWeight;
    return { index, text, startRatio, endRatio };
  });
}

/**
 * Return the active clause index for a normalized playback ratio in [0, 1].
 */
export function findActiveClauseIndex(clauses: HighlightClause[], progressRatio: number): number {
  if (clauses.length === 0) return -1;
  if (progressRatio <= 0) return 0;
  if (progressRatio >= 1) return clauses.length - 1;
  const hit = clauses.find((c) => progressRatio >= c.startRatio && progressRatio < c.endRatio);
  return hit ? hit.index : clauses.length - 1;
}

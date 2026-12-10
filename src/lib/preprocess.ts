import { Stemmer } from "sastrawijs";

import { STOPWORDS } from "./stopwords";

/**
 * Tahapan preprocessing teks. Setiap tahap adalah fungsi terpisah dan dijalankan berurutan:
 * case folding -> hapus tanda baca -> tokenization -> stopword removal -> stemming.
 */

/** Tahap 1 — Case folding: seluruh huruf diubah menjadi huruf kecil. */
export function caseFolding(text: string): string {
  return text.toLowerCase();
}

/**
 * Tahap 2 — Hapus tanda baca: semua karakter selain huruf, angka dan spasi
 * diganti spasi (mis. "dan/atau" -> "dan atau"), lalu spasi berlebih dirapikan.
 */
export function removePunctuation(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tahap 3 — Tokenization: teks dipecah menjadi token berdasarkan spasi. */
export function tokenize(text: string): string[] {
  return text.split(/\s+/).filter((t) => t.length > 0);
}

/** Tahap 4 — Stopword removal: token yang termasuk stopword Indonesia dibuang. */
export function removeStopwords(tokens: string[]): string[] {
  return tokens.filter((t) => !STOPWORDS.has(t));
}

let stemmer: Stemmer | null = null;
const stemCache = new Map<string, string>();

/** Stemming satu token dengan sastrawijs (hasil di-cache agar cepat). */
export function stemToken(token: string): string {
  const cached = stemCache.get(token);
  if (cached !== undefined) return cached;
  if (!stemmer) stemmer = new Stemmer();
  // Token angka murni tidak perlu di-stem.
  const stemmed = /^\p{N}+$/u.test(token) ? token : stemmer.stem(token) || token;
  stemCache.set(token, stemmed);
  return stemmed;
}

/** Tahap 5 — Stemming: setiap token diubah ke kata dasarnya (algoritma Sastrawi). */
export function stemTokens(tokens: string[]): string[] {
  return tokens.map(stemToken);
}

export interface PreprocessResult {
  original: string;
  caseFolded: string;
  noPunctuation: string;
  tokens: string[];
  filtered: string[];
  stems: string[];
}

/** Menjalankan seluruh tahap dan mengembalikan hasil tiap tahap. */
export function preprocessStages(text: string): PreprocessResult {
  const caseFolded = caseFolding(text);
  const noPunctuation = removePunctuation(caseFolded);
  const tokens = tokenize(noPunctuation);
  const filtered = removeStopwords(tokens);
  const stems = stemTokens(filtered);
  return { original: text, caseFolded, noPunctuation, tokens, filtered, stems };
}

/** Pipeline lengkap: teks -> daftar term (hasil stemming). */
export function preprocess(text: string): string[] {
  return stemTokens(removeStopwords(tokenize(removePunctuation(caseFolding(text)))));
}

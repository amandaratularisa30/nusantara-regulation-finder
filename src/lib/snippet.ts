import { stemToken } from "./preprocess";

export interface SnippetPart {
  text: string;
  hit: boolean;
}

export interface Snippet {
  parts: SnippetPart[];
  truncatedStart: boolean;
  truncatedEnd: boolean;
}

/**
 * Cuplikan teks: memilih jendela `maxWords` kata yang memuat kata query
 * terbanyak, dan menandai kata yang kata dasarnya termasuk term query.
 */
export function buildSnippet(teks: string, terms: ReadonlySet<string>, maxWords = 45): Snippet {
  // Indeks ganjil = kata, indeks genap = pemisah (spasi / tanda baca).
  const pieces = teks.split(/([\p{L}\p{N}]+)/u);
  const words: { piece: number; hit: boolean }[] = [];
  for (let i = 1; i < pieces.length; i += 2) {
    const word = pieces[i] ?? "";
    words.push({ piece: i, hit: terms.size > 0 && terms.has(stemToken(word.toLowerCase())) });
  }

  let start = 0;
  if (words.length > maxWords) {
    let current = 0;
    for (let i = 0; i < maxWords; i++) if (words[i]?.hit) current++;
    let best = current;
    for (let s = 1; s + maxWords <= words.length; s++) {
      if (words[s - 1]?.hit) current--;
      if (words[s + maxWords - 1]?.hit) current++;
      if (current > best) {
        best = current;
        start = s;
      }
    }
  }
  const end = Math.min(words.length, start + maxWords);
  const first = words[start];
  const last = words[end - 1];
  if (!first || !last) return { parts: [{ text: teks, hit: false }], truncatedStart: false, truncatedEnd: false };

  const hitPieces = new Set(words.filter((w) => w.hit).map((w) => w.piece));
  const parts: SnippetPart[] = [];
  for (let i = first.piece; i <= last.piece; i++) {
    const text = pieces[i] ?? "";
    if (!text) continue;
    const hit = hitPieces.has(i);
    const prev = parts[parts.length - 1];
    if (prev && !hit && !prev.hit) prev.text += text;
    else parts.push({ text, hit });
  }
  return { parts, truncatedStart: start > 0, truncatedEnd: end < words.length };
}

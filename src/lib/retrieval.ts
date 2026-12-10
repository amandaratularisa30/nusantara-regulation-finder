import { preprocess } from "./preprocess";

/**
 * Model temu kembali yang ditulis sendiri (tanpa library IR):
 *   1. Boolean Model  — inverted index + operator AND, OR, NOT
 *   2. Vector Space Model — TF, IDF, TF-IDF, cosine similarity
 */

export interface Doc {
  id: string;
  judul: string;
  peraturan: string;
  kode_peraturan: string;
  pasal: string;
  teks: string;
  sumber_url: string;
}

/** Satu entri posting: dokumen ke-`doc` memuat term sebanyak `tf` kali. */
export interface Posting {
  doc: number;
  tf: number;
}

export interface Index {
  docs: Doc[];
  /** N = jumlah seluruh dokumen dalam koleksi. */
  N: number;
  /** Inverted index: term -> daftar posting, terurut menurut nomor dokumen. */
  postings: Map<string, Posting[]>;
  /** TF tiap term per dokumen: docTf[d].get(t) = tf(t, d). */
  docTf: Map<string, number>[];
  /** Panjang dokumen = jumlah token setelah preprocessing (untuk tie-break). */
  docLength: number[];
  /** Panjang vektor dokumen |d| = sqrt( Σ_t w(t,d)² ). */
  docNorm: number[];
}

export interface SearchResult {
  docIndex: number;
  doc: Doc;
  score: number;
  length: number;
}

export interface SearchOutput {
  /** Seluruh dokumen yang cocok, sudah terurut. */
  results: SearchResult[];
  /** Term query (hasil preprocessing) yang dipakai untuk highlight. */
  terms: string[];
}

export type Analyzer = (text: string) => string[];

/* ------------------------------------------------------------------ */
/* Pembobotan                                                          */
/* ------------------------------------------------------------------ */

/** DF: df(t) = banyaknya dokumen yang memuat term t. */
export function df(index: Index, term: string): number {
  return index.postings.get(term)?.length ?? 0;
}

/**
 * IDF: idf(t) = log10( N / df(t) ).
 * Term yang tidak ada di koleksi (df = 0) diberi idf = 0.
 */
export function idf(index: Index, term: string): number {
  const d = df(index, term);
  return d > 0 ? Math.log10(index.N / d) : 0;
}

/** TF: tf(t, d) = frekuensi mentah kemunculan term t pada dokumen d. */
export function tf(index: Index, term: string, docIndex: number): number {
  return index.docTf[docIndex]?.get(term) ?? 0;
}

/** TF-IDF: w(t, d) = tf(t, d) × idf(t). */
export function tfidf(index: Index, term: string, docIndex: number): number {
  return tf(index, term, docIndex) * idf(index, term);
}

/* ------------------------------------------------------------------ */
/* Pembangunan indeks                                                  */
/* ------------------------------------------------------------------ */

function countTerms(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
  return counts;
}

export function buildIndex(docs: Doc[], analyze: Analyzer = preprocess): Index {
  const postings = new Map<string, Posting[]>();
  const docTf: Map<string, number>[] = [];
  const docLength: number[] = [];

  docs.forEach((doc, d) => {
    const tokens = analyze(doc.teks);
    const counts = countTerms(tokens);
    docTf.push(counts);
    docLength.push(tokens.length);
    // Dokumen diproses berurutan sehingga tiap daftar posting otomatis terurut.
    for (const [term, freq] of counts) {
      const list = postings.get(term);
      if (list) list.push({ doc: d, tf: freq });
      else postings.set(term, [{ doc: d, tf: freq }]);
    }
  });

  const index: Index = { docs, N: docs.length, postings, docTf, docLength, docNorm: [] };

  // |d| = sqrt( Σ_t ( tf(t,d) × idf(t) )² ), dijumlahkan atas semua term dalam dokumen.
  index.docNorm = docTf.map((counts) => {
    let sum = 0;
    for (const [term, freq] of counts) {
      const w = freq * idf(index, term);
      sum += w * w;
    }
    return Math.sqrt(sum);
  });

  return index;
}

/* ------------------------------------------------------------------ */
/* Ranking                                                             */
/* ------------------------------------------------------------------ */

const EPS = 1e-12;

/**
 * Urutan ranking: skor menurun. Bila skor sama (tie):
 *   1) dokumen yang lebih pendek didahulukan, lalu
 *   2) id dokumen menaik (ascending).
 */
export function rankResults(results: SearchResult[]): SearchResult[] {
  return [...results].sort((a, b) => {
    if (Math.abs(a.score - b.score) > EPS) return b.score - a.score;
    if (a.length !== b.length) return a.length - b.length;
    return a.doc.id < b.doc.id ? -1 : a.doc.id > b.doc.id ? 1 : 0;
  });
}

function toResult(index: Index, docIndex: number, score: number): SearchResult | null {
  const doc = index.docs[docIndex];
  if (!doc) return null;
  return { docIndex, doc, score, length: index.docLength[docIndex] ?? 0 };
}

/* ------------------------------------------------------------------ */
/* 1. Boolean Model                                                    */
/* ------------------------------------------------------------------ */

type BoolNode =
  | { type: "term"; term: string }
  | { type: "and" | "or"; left: BoolNode; right: BoolNode }
  | { type: "not"; child: BoolNode };

const OPERATORS = new Set(["AND", "OR", "NOT"]);

/**
 * Parser query Boolean (recursive descent).
 * Prioritas operator: NOT > AND > OR; tanda kurung didukung;
 * dua term berdampingan tanpa operator dianggap AND.
 *   expr    := andExpr ( OR andExpr )*
 *   andExpr := notExpr ( [AND] notExpr )*
 *   notExpr := NOT notExpr | "(" expr ")" | term
 * Term yang habis setelah preprocessing (mis. stopword) diabaikan (null).
 */
export function parseBooleanQuery(query: string, analyze: Analyzer = preprocess): BoolNode | null {
  const tokens = query.match(/\(|\)|[^\s()]+/g) ?? [];
  let pos = 0;

  const peek = () => tokens[pos];
  const isOp = (tok: string | undefined, op: string) => tok !== undefined && tok.toUpperCase() === op;

  const combine = (type: "and" | "or", left: BoolNode | null, right: BoolNode | null) => {
    if (!left) return right;
    if (!right) return left;
    return { type, left, right } satisfies BoolNode;
  };

  const parseExpr = (): BoolNode | null => {
    let node = parseAnd();
    while (isOp(peek(), "OR")) {
      pos++;
      node = combine("or", node, parseAnd());
    }
    return node;
  };

  const parseAnd = (): BoolNode | null => {
    let node = parseNot();
    for (;;) {
      const tok = peek();
      if (tok === undefined || tok === ")" || isOp(tok, "OR")) break;
      if (isOp(tok, "AND")) pos++;
      node = combine("and", node, parseNot());
    }
    return node;
  };

  const parseNot = (): BoolNode | null => {
    const tok = peek();
    if (tok === undefined) throw new Error("Query Boolean tidak lengkap: operator tanpa term.");
    if (isOp(tok, "NOT")) {
      pos++;
      const child = parseNot();
      return child ? { type: "not", child } : null;
    }
    if (tok === "(") {
      pos++;
      const inner = peek() === ")" ? null : parseExpr();
      if (peek() !== ")") throw new Error("Tanda kurung pada query Boolean tidak seimbang.");
      pos++;
      return inner;
    }
    if (tok === ")") throw new Error("Tanda kurung pada query Boolean tidak seimbang.");
    if (OPERATORS.has(tok.toUpperCase())) {
      throw new Error(`Operator ${tok.toUpperCase()} tidak diikuti term.`);
    }
    pos++;
    // Satu kata bisa menjadi beberapa term (mis. "dan/atau") -> digabung dengan AND.
    let node: BoolNode | null = null;
    for (const term of analyze(tok)) node = combine("and", node, { type: "term", term });
    return node;
  };

  if (tokens.length === 0) return null;
  const root = parseExpr();
  if (pos < tokens.length) throw new Error("Tanda kurung pada query Boolean tidak seimbang.");
  return root;
}

/** AND = irisan dua daftar dokumen terurut. */
function intersect(a: number[], b: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const x = a[i] as number;
    const y = b[j] as number;
    if (x === y) {
      out.push(x);
      i++;
      j++;
    } else if (x < y) i++;
    else j++;
  }
  return out;
}

/** OR = gabungan dua daftar dokumen terurut. */
function union(a: number[], b: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const x = i < a.length ? (a[i] as number) : Infinity;
    const y = j < b.length ? (b[j] as number) : Infinity;
    if (x === y) {
      out.push(x);
      i++;
      j++;
    } else if (x < y) {
      out.push(x);
      i++;
    } else {
      out.push(y);
      j++;
    }
  }
  return out;
}

/** NOT = komplemen terhadap seluruh koleksi {0..N-1}. */
function complement(a: number[], N: number): number[] {
  const out: number[] = [];
  let i = 0;
  for (let d = 0; d < N; d++) {
    if (i < a.length && a[i] === d) i++;
    else out.push(d);
  }
  return out;
}

function evaluate(index: Index, node: BoolNode): number[] {
  switch (node.type) {
    case "term":
      return (index.postings.get(node.term) ?? []).map((p) => p.doc);
    case "and":
      return intersect(evaluate(index, node.left), evaluate(index, node.right));
    case "or":
      return union(evaluate(index, node.left), evaluate(index, node.right));
    case "not":
      return complement(evaluate(index, node.child), index.N);
  }
}

/** Term yang tidak berada di bawah NOT (dipakai untuk highlight). */
function positiveTerms(node: BoolNode, negated: boolean, out: Set<string>) {
  if (node.type === "term") {
    if (!negated) out.add(node.term);
  } else if (node.type === "not") positiveTerms(node.child, !negated, out);
  else {
    positiveTerms(node.left, negated, out);
    positiveTerms(node.right, negated, out);
  }
}

/**
 * Boolean retrieval. Model Boolean hanya menyatakan cocok / tidak cocok,
 * sehingga setiap dokumen yang cocok diberi skor 1 dan urutannya ditentukan
 * oleh aturan tie-break (dokumen lebih pendek dulu, lalu id menaik).
 */
export function searchBoolean(index: Index, query: string, analyze: Analyzer = preprocess): SearchOutput {
  const ast = parseBooleanQuery(query, analyze);
  if (!ast) return { results: [], terms: [] };
  const terms = new Set<string>();
  positiveTerms(ast, false, terms);
  const results = evaluate(index, ast)
    .map((d) => toResult(index, d, 1))
    .filter((r): r is SearchResult => r !== null);
  return { results: rankResults(results), terms: [...terms] };
}

/* ------------------------------------------------------------------ */
/* 2. Vector Space Model                                               */
/* ------------------------------------------------------------------ */

export interface QueryTermWeight {
  term: string;
  /** tf(t, q) = frekuensi term pada query. */
  tf: number;
  df: number;
  idf: number;
  /** w(t, q) = tf(t, q) × idf(t). */
  weight: number;
}

export interface QueryVector {
  terms: QueryTermWeight[];
  /** |q| = sqrt( Σ_t w(t,q)² ). */
  norm: number;
}

/** Vektor query: bobot w(t, q) = tf(t, q) × idf(t) untuk tiap term unik query. */
export function buildQueryVector(index: Index, query: string, analyze: Analyzer = preprocess): QueryVector {
  const counts = countTerms(analyze(query));
  const terms: QueryTermWeight[] = [];
  let sum = 0;
  for (const [term, freq] of counts) {
    const termIdf = idf(index, term);
    const weight = freq * termIdf;
    sum += weight * weight;
    terms.push({ term, tf: freq, df: df(index, term), idf: termIdf, weight });
  }
  return { terms, norm: Math.sqrt(sum) };
}

/**
 * VSM retrieval dengan cosine similarity:
 *
 *                    Σ_t w(t,q) × w(t,d)
 *   cos(q, d) = ---------------------------
 *                       |q| × |d|
 *
 * Hasil kali titik cukup dijumlahkan atas term query, karena term lain
 * berbobot 0 pada vektor query. Hanya dokumen dengan skor > 0 yang dikembalikan.
 */
export function searchVSM(index: Index, query: string, analyze: Analyzer = preprocess): SearchOutput {
  const q = buildQueryVector(index, query, analyze);
  const terms = q.terms.map((t) => t.term);
  if (q.norm === 0) return { results: [], terms };

  const dot = new Map<number, number>();
  for (const qt of q.terms) {
    if (qt.weight === 0) continue;
    for (const p of index.postings.get(qt.term) ?? []) {
      // w(t,d) = tf(t,d) × idf(t)
      dot.set(p.doc, (dot.get(p.doc) ?? 0) + qt.weight * p.tf * qt.idf);
    }
  }

  const results: SearchResult[] = [];
  for (const [d, product] of dot) {
    const norm = index.docNorm[d] ?? 0;
    if (norm === 0) continue;
    const r = toResult(index, d, product / (q.norm * norm));
    if (r && r.score > 0) results.push(r);
  }
  return { results: rankResults(results), terms };
}

export type Method = "boolean" | "vsm";

export function search(index: Index, method: Method, query: string): SearchOutput {
  return method === "boolean" ? searchBoolean(index, query) : searchVSM(index, query);
}

/* ------------------------------------------------------------------ */
/* Rincian perhitungan VSM untuk dokumen Top-k                         */
/* ------------------------------------------------------------------ */

export interface VsmDocDetail {
  rank: number;
  doc: Doc;
  /** tf(t, d) untuk tiap term query (urutan sama dengan `query.terms`). */
  tf: number[];
  /** w(t, d) = tf × idf untuk tiap term query. */
  weight: number[];
  /** q · d = Σ_t w(t,q) × w(t,d). */
  dot: number;
  /** |d| */
  norm: number;
  cosine: number;
}

export interface VsmExplanation {
  query: QueryVector;
  docs: VsmDocDetail[];
  totalMatches: number;
}

export function explainVSM(index: Index, query: string, k: number): VsmExplanation {
  const q = buildQueryVector(index, query);
  const { results } = searchVSM(index, query);
  const docs = results.slice(0, k).map((r, i): VsmDocDetail => {
    const tfs = q.terms.map((t) => tf(index, t.term, r.docIndex));
    const weights = q.terms.map((t, j) => (tfs[j] ?? 0) * t.idf);
    const dot = q.terms.reduce((s, t, j) => s + t.weight * (weights[j] ?? 0), 0);
    return {
      rank: i + 1,
      doc: r.doc,
      tf: tfs,
      weight: weights,
      dot,
      norm: index.docNorm[r.docIndex] ?? 0,
      cosine: r.score,
    };
  });
  return { query: q, docs, totalMatches: results.length };
}

import {
  computeMetrics,
  effectiveTotal,
  mean,
  type EvalQuery,
  type EvalState,
  type MethodMetrics,
} from "./evaluation";
import { search, type Index, type Method, type SearchResult } from "./retrieval";

export interface MethodRun {
  /** Top-10 hasil metode ini. */
  results: SearchResult[];
  terms: string[];
  error: string | null;
  metrics: MethodMetrics;
}

export interface QueryRun {
  boolean: MethodRun;
  vsm: MethodRun;
  /** Jumlah dokumen berbeda yang ditandai relevan pada kedua Top-10. */
  marked: number;
  /** Total relevan yang dipakai dalam perhitungan (null bila belum diisi). */
  total: number | null;
}

function top10(index: Index, method: Method, query: string) {
  try {
    const out = search(index, method, query);
    return { results: out.results.slice(0, 10), terms: out.terms, error: null };
  } catch (err) {
    return { results: [], terms: [], error: err instanceof Error ? err.message : "Query tidak dapat diproses." };
  }
}

export function runQuery(index: Index, q: EvalQuery): QueryRun {
  const relevant = new Set(q.relevan);
  const b = top10(index, "boolean", q.queryBoolean);
  const v = top10(index, "vsm", q.query);
  const shown = new Set([...b.results, ...v.results].map((r) => r.doc.id));
  const marked = [...shown].filter((id) => relevant.has(id)).length;
  const total = effectiveTotal(q.totalRelevan, marked);
  const metrics = (results: SearchResult[]) =>
    computeMetrics(
      results.map((r) => relevant.has(r.doc.id)),
      total,
    );
  return {
    boolean: { ...b, metrics: metrics(b.results) },
    vsm: { ...v, metrics: metrics(v.results) },
    marked,
    total,
  };
}

export interface Summary {
  p5: number | null;
  p10: number | null;
  r10: number | null;
  /** MAP = rata-rata AP atas query yang total relevannya sudah diisi. */
  map: number | null;
}

export function summarize(runs: QueryRun[], method: Method): Summary {
  const m = runs.map((r) => r[method].metrics);
  return {
    p5: mean(m.map((x) => x.p5)),
    p10: mean(m.map((x) => x.p10)),
    r10: mean(m.map((x) => x.r10)),
    map: mean(m.map((x) => x.ap)),
  };
}

/** Isi berkas ekspor: penilaian (dapat diimpor kembali) + ringkasan hasil. */
export function buildExport(state: EvalState, runs: QueryRun[]) {
  return {
    aplikasi: "Sistem Temu Kembali Dokumen Regulasi Keamanan Siber & PSE",
    versi: 1,
    diekspor: new Date().toISOString(),
    queries: state.queries,
    ringkasan: {
      boolean: summarize(runs, "boolean"),
      vsm: summarize(runs, "vsm"),
      perQuery: state.queries.map((q, i) => ({
        id: q.id,
        totalRelevanDipakai: runs[i]?.total ?? null,
        boolean: runs[i]?.boolean.metrics ?? null,
        vsm: runs[i]?.vsm.metrics ?? null,
      })),
    },
  };
}

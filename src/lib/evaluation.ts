import { z } from "zod";

/**
 * Metrik evaluasi. `rels[i]` = true bila dokumen pada ranking ke-(i+1) relevan.
 * Daftar yang dinilai adalah Top-10 hasil tiap metode.
 */

/** Precision@k = (jumlah dokumen relevan pada k teratas) / k. */
export function precisionAtK(rels: boolean[], k: number): number {
  return rels.slice(0, k).filter(Boolean).length / k;
}

/** Recall@k = (jumlah dokumen relevan pada k teratas) / (total dokumen relevan). */
export function recallAtK(rels: boolean[], k: number, totalRelevant: number): number | null {
  if (totalRelevant <= 0) return null;
  return rels.slice(0, k).filter(Boolean).length / totalRelevant;
}

/**
 * Average Precision:
 *   AP = (1 / R) × Σ_k ( Precision@k × rel_k )
 * R = total dokumen relevan, rel_k = 1 bila dokumen ranking k relevan.
 */
export function averagePrecision(rels: boolean[], totalRelevant: number): number | null {
  if (totalRelevant <= 0) return null;
  let hits = 0;
  let sum = 0;
  rels.forEach((rel, i) => {
    if (rel) {
      hits++;
      sum += hits / (i + 1);
    }
  });
  return sum / totalRelevant;
}

/** Rata-rata (dipakai untuk MAP = rata-rata AP seluruh query). */
export function mean(values: (number | null)[]): number | null {
  const nums = values.filter((v): v is number => v !== null);
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/* ---------------------- data penilaian ---------------------- */

const evalQuerySchema = z.object({
  id: z.string(),
  query: z.string(),
  queryBoolean: z.string(),
  totalRelevan: z.number().int().min(0).nullable(),
  relevan: z.array(z.string()),
});

const evalStateSchema = z.object({ queries: z.array(evalQuerySchema).min(1) });

export type EvalQuery = z.infer<typeof evalQuerySchema>;
export type EvalState = z.infer<typeof evalStateSchema>;

export function parseEvalState(raw: unknown): EvalState | null {
  const parsed = evalStateSchema.safeParse(raw);
  return parsed.success ? { queries: parsed.data.queries } : null;
}

const DEFAULT_QUERIES: [string, string][] = [
  ["perlindungan data pribadi", "perlindungan AND data AND pribadi"],
  ["kewajiban penyelenggara sistem elektronik", "kewajiban AND penyelenggara AND sistem AND elektronik"],
  ["pendaftaran penyelenggara sistem elektronik lingkup privat", "pendaftaran AND lingkup AND privat"],
  ["tanda tangan elektronik dan sertifikat elektronik", "tanda AND tangan AND sertifikat"],
  ["infrastruktur informasi vital", "infrastruktur AND informasi AND vital"],
  ["penanganan insiden siber", "insiden AND siber"],
  ["sanksi administratif", "sanksi AND administratif"],
  ["hak subjek data pribadi", "hak AND subjek AND data AND pribadi"],
  ["pemutusan akses konten yang dilarang", "pemutusan AND akses AND (dilarang OR melanggar)"],
  ["akses ilegal ke sistem elektronik", "akses AND komputer AND NOT sertifikat"],
];

export function defaultEvalState(): EvalState {
  return {
    queries: DEFAULT_QUERIES.map(([query, queryBoolean], i) => ({
      id: `Q${String(i + 1).padStart(2, "0")}`,
      query,
      queryBoolean,
      totalRelevan: null,
      relevan: [],
    })),
  };
}

export interface MethodMetrics {
  p5: number;
  p10: number;
  r10: number | null;
  ap: number | null;
}

/**
 * Menghitung metrik satu metode untuk satu query.
 * `totalRelevan` diisi manual; bila lebih kecil dari jumlah dokumen yang sudah
 * ditandai relevan (`marked`), dipakai `marked` agar recall tidak melebihi 1.
 */
export function effectiveTotal(totalRelevan: number | null, marked: number): number | null {
  if (totalRelevan === null) return null;
  return Math.max(totalRelevan, marked);
}

export function computeMetrics(rels: boolean[], total: number | null): MethodMetrics {
  return {
    p5: precisionAtK(rels, 5),
    p10: precisionAtK(rels, 10),
    r10: total === null ? null : recallAtK(rels, 10, total),
    ap: total === null ? null : averagePrecision(rels, total),
  };
}

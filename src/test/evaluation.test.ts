import { describe, expect, it } from "vitest";

import { averagePrecision, effectiveTotal, mean, precisionAtK, recallAtK } from "@/lib/evaluation";

// Relevan pada ranking 1, 3, 6 dan 10.
const rels = [true, false, true, false, false, true, false, false, false, true];

describe("metrik evaluasi", () => {
  it("Precision@5 dan Precision@10", () => {
    expect(precisionAtK(rels, 5)).toBeCloseTo(2 / 5);
    expect(precisionAtK(rels, 10)).toBeCloseTo(4 / 10);
    // Hasil kurang dari k tetap dibagi k.
    expect(precisionAtK([true, true], 5)).toBeCloseTo(2 / 5);
  });
  it("Recall@10 memakai total relevan yang diinput", () => {
    expect(recallAtK(rels, 10, 8)).toBeCloseTo(4 / 8);
    expect(recallAtK(rels, 10, 0)).toBeNull();
  });
  it("AP = rata-rata precision pada posisi relevan dibagi total relevan", () => {
    expect(averagePrecision(rels, 8)).toBeCloseTo((1 / 1 + 2 / 3 + 3 / 6 + 4 / 10) / 8);
  });
  it("MAP = rata-rata AP", () => {
    expect(mean([0.5, 0.25, null])).toBeCloseTo(0.375);
    expect(mean([null])).toBeNull();
  });
  it("total relevan tidak boleh lebih kecil dari jumlah yang ditandai", () => {
    expect(effectiveTotal(2, 4)).toBe(4);
    expect(effectiveTotal(null, 4)).toBeNull();
  });
});

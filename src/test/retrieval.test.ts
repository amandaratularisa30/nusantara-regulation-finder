import { describe, expect, it } from "vitest";

import { preprocess } from "@/lib/preprocess";
import { buildIndex, idf, searchBoolean, searchVSM, type Doc } from "@/lib/retrieval";

const doc = (id: string, teks: string): Doc => ({
  id,
  judul: id,
  peraturan: "",
  kode_peraturan: "",
  pasal: "",
  teks,
  sumber_url: "",
});

// Analyzer sederhana agar perhitungan dapat diperiksa dengan tangan.
const words = (t: string) => t.toLowerCase().split(/\s+/).filter(Boolean);

const docs = [
  doc("D3", "data pribadi data"),
  doc("D1", "data sistem"),
  doc("D2", "sistem elektronik aman"),
  doc("D4", "sistem data"),
];
const index = buildIndex(docs, words);
const ids = (q: string) => searchBoolean(index, q, words).results.map((r) => r.doc.id);

describe("preprocessing", () => {
  it("case folding, hapus tanda baca, stopword removal, lalu stemming", () => {
    expect(preprocess("Penyelenggara Sistem Elektronik wajib melindungi Data, dan/atau informasi.")).toEqual([
      "selenggara",
      "sistem",
      "elektronik",
      "wajib",
      "lindung",
      "data",
      "informasi",
    ]);
  });
});

describe("Boolean", () => {
  it("AND mengembalikan irisan", () => {
    expect(ids("data AND sistem").sort()).toEqual(["D1", "D4"]);
  });
  it("OR mengembalikan gabungan", () => {
    expect(ids("pribadi OR aman").sort()).toEqual(["D2", "D3"]);
  });
  it("NOT mengembalikan komplemen", () => {
    expect(ids("sistem AND NOT data")).toEqual(["D2"]);
    expect(ids("NOT sistem")).toEqual(["D3"]);
  });
  it("mendukung tanda kurung", () => {
    expect(ids("(pribadi OR aman) AND sistem")).toEqual(["D2"]);
  });
});

describe("VSM", () => {
  it("IDF = log10(N/df)", () => {
    expect(idf(index, "data")).toBeCloseTo(Math.log10(4 / 3), 12);
    expect(idf(index, "pribadi")).toBeCloseTo(Math.log10(4 / 1), 12);
    expect(idf(index, "tidakada")).toBe(0);
  });
  it("cosine similarity dihitung dari bobot TF-IDF", () => {
    const iData = Math.log10(4 / 3);
    const iPribadi = Math.log10(4);
    // D3: tf(data)=2, tf(pribadi)=1 ; query "pribadi"
    const expected = (iPribadi * iPribadi) / (iPribadi * Math.sqrt((2 * iData) ** 2 + iPribadi ** 2));
    const top = searchVSM(index, "pribadi", words).results[0];
    expect(top?.doc.id).toBe("D3");
    expect(top?.score).toBeCloseTo(expected, 12);
  });
});

describe("Ranking", () => {
  it("skor menurun; seri -> dokumen lebih pendek dulu, lalu id menaik", () => {
    // Boolean: semua skor 1. Panjang: D1=2, D4=2, D2=3, D3=3.
    expect(ids("data OR sistem")).toEqual(["D1", "D4", "D2", "D3"]);
    // VSM: D1 dan D4 berisi term yang sama (skor sama, panjang sama) -> id menaik.
    const vsm = searchVSM(index, "data sistem", words).results;
    expect(vsm.slice(0, 2).map((r) => r.doc.id)).toEqual(["D1", "D4"]);
    for (let i = 1; i < vsm.length; i++) {
      expect(vsm[i - 1]?.score ?? 0).toBeGreaterThanOrEqual((vsm[i]?.score ?? 0) - 1e-12);
    }
  });
});

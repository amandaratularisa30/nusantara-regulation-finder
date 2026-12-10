import { queryOptions, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { buildIndex, type Doc, type Index } from "@/lib/retrieval";

const docSchema = z.object({
  id: z.string(),
  judul: z.string(),
  peraturan: z.string(),
  kode_peraturan: z.string(),
  pasal: z.string(),
  teks: z.string(),
  sumber_url: z.string(),
});

// Koleksi dokumen dimuat dari /data/documents.json di browser (tanpa backend).
const corpusQuery = queryOptions({
  queryKey: ["documents"],
  queryFn: async (): Promise<Doc[]> => {
    const res = await fetch("/data/documents.json");
    if (!res.ok) throw new Error(`Gagal memuat documents.json (${res.status})`);
    return z.array(docSchema).parse(await res.json());
  },
  staleTime: Infinity,
  gcTime: Infinity,
});

// Indeks dibangun sekali per koleksi dan dipakai ulang di semua halaman.
const indexCache = new WeakMap<Doc[], Index>();

export function useCorpus(): { index: Index | null; isLoading: boolean; error: Error | null } {
  const { data, isPending, error } = useQuery(corpusQuery);
  let index: Index | null = null;
  if (data) {
    index = indexCache.get(data) ?? null;
    if (!index) {
      index = buildIndex(data);
      indexCache.set(data, index);
    }
  }
  return { index, isLoading: isPending, error };
}

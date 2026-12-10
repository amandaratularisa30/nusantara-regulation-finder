import { useCallback, useEffect, useState } from "react";

import { defaultEvalState, parseEvalState, type EvalQuery, type EvalState } from "@/lib/evaluation";

const STORAGE_KEY = "stki-evaluasi-v1";

/** Penilaian relevansi disimpan di localStorage browser. */
export function useEvaluation() {
  const [state, setState] = useState<EvalState>(defaultEvalState);
  const [loaded, setLoaded] = useState(false);

  // Dibaca setelah halaman tampil agar hasil render server dan browser sama.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const saved = raw ? parseEvalState(JSON.parse(raw)) : null;
      if (saved) setState(saved);
    } catch {
      // Data tersimpan rusak: pakai bawaan.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Penyimpanan penuh atau diblokir: penilaian tetap ada selama halaman terbuka.
    }
  }, [state, loaded]);

  const updateQuery = useCallback((id: string, patch: Partial<EvalQuery>) => {
    setState((prev) => ({ queries: prev.queries.map((q) => (q.id === id ? { ...q, ...patch } : q)) }));
  }, []);

  const toggleRelevant = useCallback((id: string, docId: string, relevant: boolean) => {
    setState((prev) => ({
      queries: prev.queries.map((q) => {
        if (q.id !== id) return q;
        const rest = q.relevan.filter((d) => d !== docId);
        return { ...q, relevan: relevant ? [...rest, docId] : rest };
      }),
    }));
  }, []);

  const reset = useCallback(() => setState(defaultEvalState()), []);

  return { state, loaded, setState, updateQuery, toggleRelevant, reset };
}

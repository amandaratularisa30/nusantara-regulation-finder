import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { CorpusStatus } from "@/components/corpus-status";
import { PageTitle } from "@/components/page-title";
import { Segmented } from "@/components/segmented";
import { SnippetText } from "@/components/snippet-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCorpus } from "@/hooks/use-corpus";
import { fmt } from "@/lib/format";
import { search, type Method, type SearchOutput } from "@/lib/retrieval";

interface SearchParams {
  q?: string;
  m?: Method;
  k?: 5 | 10;
}

const TITLE = "Pencarian — Sistem Temu Kembali Dokumen Regulasi Keamanan Siber & PSE";
const DESCRIPTION =
  "Cari pasal regulasi keamanan siber dan penyelenggara sistem elektronik dengan model Boolean atau Vector Space Model.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): SearchParams => {
    const out: SearchParams = {};
    const q = search["q"];
    if (typeof q === "string" && q.trim()) out.q = q;
    else if (typeof q === "number") out.q = String(q);
    if (search["m"] === "boolean" || search["m"] === "vsm") out.m = search["m"];
    if (search["k"] === 5 || search["k"] === 10) out.k = search["k"];
    return out;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const EXAMPLES: { q: string; m: Method }[] = [
  { q: "perlindungan data pribadi", m: "vsm" },
  { q: "kewajiban penyelenggara sistem elektronik", m: "vsm" },
  { q: "insiden AND siber", m: "boolean" },
  { q: "sanksi AND (administratif OR denda) AND NOT pidana", m: "boolean" },
];

function SearchPage() {
  const { q = "", m = "vsm", k = 5 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { index, isLoading, error } = useCorpus();
  const [input, setInput] = useState(q);

  useEffect(() => setInput(q), [q]);

  const update = (patch: SearchParams) =>
    navigate({
      to: ".",
      search: (prev) => {
        const next: SearchParams = { ...prev, ...patch };
        if (!next.q) delete next.q;
        return next;
      },
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void update({ q: input.trim() });
  };

  const outcome = useMemo((): { output: SearchOutput | null; error: string | null } => {
    if (!index || !q) return { output: null, error: null };
    try {
      return { output: search(index, m, q), error: null };
    } catch (err) {
      return { output: null, error: err instanceof Error ? err.message : "Query tidak dapat diproses." };
    }
  }, [index, m, q]);

  const termSet = useMemo(() => new Set(outcome.output?.terms ?? []), [outcome.output]);
  const top = outcome.output?.results.slice(0, k) ?? [];
  const total = outcome.output?.results.length ?? 0;

  return (
    <div>
      <PageTitle title="Pencarian Dokumen">
        {index
          ? `Koleksi berisi ${index.N} pasal dari regulasi keamanan siber dan penyelenggara sistem elektronik (PSE).`
          : "Cari pasal regulasi keamanan siber dan penyelenggara sistem elektronik (PSE)."}
      </PageTitle>

      <form onSubmit={onSubmit} className="rounded-lg border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Query"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={m === "boolean" ? "contoh: insiden AND siber AND NOT pidana" : "contoh: perlindungan data pribadi"}
            className="h-11 text-base"
          />
          <Button type="submit" className="h-11 px-6">
            Search
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented<Method>
            label="Metode"
            value={m}
            onChange={(value) => void update({ m: value })}
            options={[
              { value: "boolean", label: "Boolean" },
              { value: "vsm", label: "VSM (TF-IDF)" },
            ]}
          />
          <Segmented<5 | 10>
            label="Tampilkan"
            value={k}
            onChange={(value) => void update({ k: value })}
            options={[
              { value: 5, label: "Top-5" },
              { value: 10, label: "Top-10" },
            ]}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {m === "boolean"
            ? "Boolean: gunakan operator AND, OR, NOT dan tanda kurung. Kata berdampingan tanpa operator dianggap AND. Semua dokumen yang cocok berskor 1 dan diurutkan dari dokumen terpendek."
            : "VSM: dokumen diurutkan menurut cosine similarity antara vektor TF-IDF query dan dokumen."}
        </p>
      </form>

      <div className="mt-8">
        <CorpusStatus isLoading={isLoading} error={error} />

        {outcome.error ? (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {outcome.error}
          </p>
        ) : null}

        {index && !q ? (
          <div>
            <p className="text-sm text-muted-foreground">Masukkan query, atau coba salah satu contoh:</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <Link
                  key={ex.q}
                  to="/"
                  search={{ q: ex.q, m: ex.m, k }}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground transition-colors hover:border-ring hover:bg-accent"
                >
                  <span className="mr-2 font-mono text-[11px] uppercase text-muted-foreground">
                    {ex.m === "vsm" ? "VSM" : "Boolean"}
                  </span>
                  {ex.q}
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        {outcome.output ? (
          <section aria-label="Hasil pencarian">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
              <p className="text-sm text-muted-foreground">
                {total === 0 ? (
                  "Tidak ada dokumen yang cocok."
                ) : (
                  <>
                    Menampilkan <strong className="text-foreground">{top.length}</strong> teratas dari{" "}
                    <strong className="text-foreground">{total}</strong> dokumen yang cocok
                  </>
                )}
                {outcome.output.terms.length > 0 ? (
                  <>
                    {" · term query: "}
                    <span className="font-mono text-xs text-foreground">{outcome.output.terms.join(", ")}</span>
                  </>
                ) : null}
              </p>
              {m === "vsm" && total > 0 ? (
                <Link to="/perhitungan" search={{ q, k }} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                  Lihat detail perhitungan →
                </Link>
              ) : null}
            </div>

            <ol className="space-y-3">
              {top.map((r, i) => (
                <li
                  key={r.doc.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-lg border border-border bg-card p-4 sm:p-5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent font-mono text-sm font-medium text-accent-foreground">
                    {i + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h2 className="font-serif text-lg font-semibold leading-snug text-foreground">{r.doc.judul}</h2>
                      <p className="font-mono text-sm text-foreground">
                        <span className="text-muted-foreground">skor </span>
                        {fmt(r.score)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {r.doc.id} · {r.doc.peraturan}
                    </p>
                    <SnippetText teks={r.doc.teks} terms={termSet} className="mt-3 text-sm leading-relaxed text-foreground/90" />
                    {r.doc.sumber_url ? (
                      <a
                        href={r.doc.sumber_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Sumber
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </div>
  );
}

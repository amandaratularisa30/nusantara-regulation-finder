import { createFileRoute } from "@tanstack/react-router";
import { useMemo, type ReactNode } from "react";

import { CorpusStatus } from "@/components/corpus-status";
import { PageTitle } from "@/components/page-title";
import { useCorpus } from "@/hooks/use-corpus";
import { preprocessStages } from "@/lib/preprocess";

const TITLE = "Demo Preprocessing Teks — Sistem Temu Kembali Regulasi Siber";
const DESCRIPTION =
  "Lihat hasil case folding, hapus tanda baca, tokenization, stopword removal, dan stemming untuk satu dokumen.";

export const Route = createFileRoute("/preprocessing")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => {
    const id = search["id"];
    return typeof id === "string" && id ? { id } : {};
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
  component: PreprocessingPage,
});

function Stage({ step, title, meta, children }: { step: number; title: string; meta: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
      <div className="flex flex-col items-center">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-mono text-sm text-primary-foreground">
          {step}
        </span>
        <span className="mt-1 w-px grow bg-border" aria-hidden />
      </div>
      <div className="min-w-0 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-foreground">{title}</h2>
          <p className="font-mono text-xs text-muted-foreground">{meta}</p>
        </div>
        <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
          {children}
        </div>
      </div>
    </li>
  );
}

function Tokens({ tokens }: { tokens: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tokens.map((t, i) => (
        <span key={i} className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs text-secondary-foreground">
          {t}
        </span>
      ))}
    </div>
  );
}

function PreprocessingPage() {
  const { id } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { index, isLoading, error } = useCorpus();

  const doc = useMemo(() => {
    if (!index) return null;
    return (
      index.docs.find((d) => d.id === id) ??
      // Bawaan: dokumen pertama yang cukup ringkas untuk dibaca.
      index.docs.find((d) => d.teks.length >= 300 && d.teks.length <= 900) ??
      index.docs[0] ??
      null
    );
  }, [index, id]);

  const stages = useMemo(() => (doc ? preprocessStages(doc.teks) : null), [doc]);

  return (
    <div>
      <PageTitle title="Demo Preprocessing">
        Pilih satu dokumen untuk melihat teks aslinya dan hasil setiap tahap preprocessing secara berurutan.
      </PageTitle>

      <CorpusStatus isLoading={isLoading} error={error} />

      {index && doc && stages ? (
        <>
          <label className="mb-8 block max-w-xl">
            <span className="mb-1.5 block text-sm font-medium text-foreground">Dokumen</span>
            <select
              value={doc.id}
              onChange={(e) => void navigate({ to: ".", search: { id: e.target.value } })}
              className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {index.docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} — {d.judul}
                </option>
              ))}
            </select>
            <span className="mt-1.5 block text-xs text-muted-foreground">{doc.peraturan}</span>
          </label>

          <ol>
            <Stage step={0} title="Teks asli" meta={`${doc.teks.length} karakter`}>
              <p>{stages.original}</p>
            </Stage>
            <Stage step={1} title="Case folding" meta="semua huruf menjadi huruf kecil">
              <p>{stages.caseFolded}</p>
            </Stage>
            <Stage step={2} title="Hapus tanda baca" meta={`${stages.noPunctuation.length} karakter`}>
              <p>{stages.noPunctuation}</p>
            </Stage>
            <Stage step={3} title="Tokenization" meta={`${stages.tokens.length} token`}>
              <Tokens tokens={stages.tokens} />
            </Stage>
            <Stage
              step={4}
              title="Stopword removal"
              meta={`${stages.filtered.length} token · ${stages.tokens.length - stages.filtered.length} stopword dibuang`}
            >
              <Tokens tokens={stages.filtered} />
            </Stage>
            <Stage
              step={5}
              title="Stemming"
              meta={`${stages.stems.length} term · ${new Set(stages.stems).size} term unik`}
            >
              <div className="flex flex-wrap gap-1.5">
                {stages.stems.map((stem, i) => {
                  const source = stages.filtered[i] ?? stem;
                  const changed = source !== stem;
                  return (
                    <span
                      key={i}
                      className={
                        changed
                          ? "rounded-sm bg-highlight px-1.5 py-0.5 font-mono text-xs text-highlight-foreground"
                          : "rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-xs text-secondary-foreground"
                      }
                    >
                      {changed ? `${source} → ${stem}` : stem}
                    </span>
                  );
                })}
              </div>
            </Stage>
          </ol>
          <p className="text-xs text-muted-foreground">
            Pada tahap stemming, token yang berubah ditandai dengan warna kuning beserta bentuk asalnya.
          </p>
        </>
      ) : null}
    </div>
  );
}

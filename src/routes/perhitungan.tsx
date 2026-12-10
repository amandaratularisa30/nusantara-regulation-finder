import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

import { CorpusStatus } from "@/components/corpus-status";
import { PageTitle } from "@/components/page-title";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCorpus } from "@/hooks/use-corpus";
import { fmt } from "@/lib/format";
import { explainVSM } from "@/lib/retrieval";

interface CalcParams {
  q?: string;
  k?: 5 | 10;
}

const TITLE = "Detail Perhitungan TF-IDF & Cosine — Sistem Temu Kembali Regulasi Siber";
const DESCRIPTION =
  "Tabel TF, DF, IDF, TF-IDF, panjang vektor dan cosine similarity untuk dokumen Top-k pada Vector Space Model.";

export const Route = createFileRoute("/perhitungan")({
  validateSearch: (search: Record<string, unknown>): CalcParams => {
    const out: CalcParams = {};
    const q = search["q"];
    if (typeof q === "string" && q.trim()) out.q = q;
    else if (typeof q === "number") out.q = String(q);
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
  component: CalculationPage,
});

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-serif text-xl font-semibold text-foreground">{title}</h2>
      {note ? <p className="mt-1 text-sm text-muted-foreground">{note}</p> : null}
      <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card">{children}</div>
    </section>
  );
}

const num = "text-right font-mono tabular-nums";

function CalculationPage() {
  const { q = "", k = 5 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { index, isLoading, error } = useCorpus();
  const [input, setInput] = useState(q);

  useEffect(() => setInput(q), [q]);

  const update = (patch: CalcParams) =>
    navigate({
      to: ".",
      search: (prev) => {
        const next: CalcParams = { ...prev, ...patch };
        if (!next.q) delete next.q;
        return next;
      },
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void update({ q: input.trim() });
  };

  const detail = useMemo(() => (index && q ? explainVSM(index, q, k) : null), [index, q, k]);

  return (
    <div>
      <PageTitle title="Detail Perhitungan">
        Rincian perhitungan Vector Space Model untuk dokumen Top-k: TF, DF, IDF, bobot TF-IDF, panjang vektor, dan
        cosine similarity.
      </PageTitle>

      <form onSubmit={onSubmit} className="rounded-lg border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Query"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="contoh: perlindungan data pribadi"
            className="h-11 text-base"
          />
          <Button type="submit" className="h-11 px-6">
            Hitung
          </Button>
        </div>
        <div className="mt-4">
          <Segmented<5 | 10>
            label="Dokumen"
            value={k}
            onChange={(value) => void update({ k: value })}
            options={[
              { value: 5, label: "Top-5" },
              { value: 10, label: "Top-10" },
            ]}
          />
        </div>
      </form>

      <div className="mt-6 rounded-lg border border-border bg-secondary/60 p-4 font-mono text-[13px] leading-7 text-foreground sm:p-5">
        <p>tf(t,d) = frekuensi term t pada dokumen d</p>
        <p>idf(t) = log10( N / df(t) ){index ? `, N = ${index.N}` : ""}</p>
        <p>w(t,d) = tf(t,d) × idf(t)</p>
        <p>|d| = √( Σ w(t,d)² ) atas semua term dalam dokumen</p>
        <p>cos(q,d) = ( Σ w(t,q) × w(t,d) ) / ( |q| × |d| )</p>
      </div>

      <div className="mt-6">
        <CorpusStatus isLoading={isLoading} error={error} />
        {index && !q ? (
          <p className="text-sm text-muted-foreground">Masukkan query untuk melihat rincian perhitungannya.</p>
        ) : null}
      </div>

      {detail ? (
        <>
          <Section title="1. Vektor query" note="DF, IDF, dan bobot tiap term query setelah preprocessing.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead className="text-right">TF (query)</TableHead>
                  <TableHead className="text-right">DF</TableHead>
                  <TableHead className="text-right">IDF</TableHead>
                  <TableHead className="text-right">TF-IDF (query)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.query.terms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      Tidak ada term tersisa setelah preprocessing.
                    </TableCell>
                  </TableRow>
                ) : null}
                {detail.query.terms.map((t) => (
                  <TableRow key={t.term}>
                    <TableCell className="font-mono">{t.term}</TableCell>
                    <TableCell className={num}>{t.tf}</TableCell>
                    <TableCell className={num}>{t.df}</TableCell>
                    <TableCell className={num}>{fmt(t.idf)}</TableCell>
                    <TableCell className={num}>{fmt(t.weight)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/50 font-medium">
                  <TableCell colSpan={4}>Panjang vektor query |q|</TableCell>
                  <TableCell className={num}>{fmt(detail.query.norm)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Section>

          {detail.docs.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">Tidak ada dokumen yang cocok dengan query ini.</p>
          ) : (
            <>
              <Section title={`2. TF pada dokumen Top-${k}`} note="Frekuensi tiap term query pada dokumen.">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Term</TableHead>
                      {detail.docs.map((d) => (
                        <TableHead key={d.doc.id} className="text-right" title={d.doc.judul}>
                          #{d.rank} {d.doc.id}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.query.terms.map((t, j) => (
                      <TableRow key={t.term}>
                        <TableCell className="font-mono">{t.term}</TableCell>
                        {detail.docs.map((d) => (
                          <TableCell key={d.doc.id} className={num}>
                            {d.tf[j] ?? 0}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Section>

              <Section title={`3. TF-IDF pada dokumen Top-${k}`} note="Bobot w(t,d) = tf(t,d) × idf(t).">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Term</TableHead>
                      {detail.docs.map((d) => (
                        <TableHead key={d.doc.id} className="text-right" title={d.doc.judul}>
                          #{d.rank} {d.doc.id}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.query.terms.map((t, j) => (
                      <TableRow key={t.term}>
                        <TableCell className="font-mono">{t.term}</TableCell>
                        {detail.docs.map((d) => (
                          <TableCell key={d.doc.id} className={num}>
                            {fmt(d.weight[j] ?? 0)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Section>

              <Section
                title="4. Panjang vektor dan cosine similarity"
                note={`${detail.docs.length} teratas dari ${detail.totalMatches} dokumen yang cocok. |d| dihitung dari semua term dokumen, bukan hanya term query.`}
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Rank</TableHead>
                      <TableHead>Dokumen</TableHead>
                      <TableHead className="text-right">q · d</TableHead>
                      <TableHead className="text-right">|d|</TableHead>
                      <TableHead className="text-right">|q|</TableHead>
                      <TableHead className="text-right">Cosine</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.docs.map((d) => (
                      <TableRow key={d.doc.id}>
                        <TableCell className="font-mono">{d.rank}</TableCell>
                        <TableCell>
                          <span className="font-medium text-foreground">{d.doc.judul}</span>
                          <span className="ml-2 font-mono text-xs text-muted-foreground">{d.doc.id}</span>
                        </TableCell>
                        <TableCell className={num}>{fmt(d.dot)}</TableCell>
                        <TableCell className={num}>{fmt(d.norm)}</TableCell>
                        <TableCell className={num}>{fmt(detail.query.norm)}</TableCell>
                        <TableCell className={`${num} font-semibold text-primary`}>{fmt(d.cosine)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Section>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

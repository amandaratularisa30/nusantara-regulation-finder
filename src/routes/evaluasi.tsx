import { createFileRoute } from "@tanstack/react-router";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useMemo, useRef, type ChangeEvent } from "react";
import { toast } from "sonner";

import { CorpusStatus } from "@/components/corpus-status";
import { PageTitle } from "@/components/page-title";
import { SnippetText } from "@/components/snippet-text";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCorpus } from "@/hooks/use-corpus";
import { useEvaluation } from "@/hooks/use-evaluation";
import { downloadBlob } from "@/lib/download";
import { parseEvalState, type EvalQuery } from "@/lib/evaluation";
import { buildExport, runQuery, summarize, type MethodRun, type QueryRun } from "@/lib/evaluation-run";
import { fmt } from "@/lib/format";

const TITLE = "Evaluasi Boolean vs VSM — Sistem Temu Kembali Regulasi Siber";
const DESCRIPTION =
  "Nilai relevansi Top-10 untuk 10 query uji dan bandingkan Precision@5, Precision@10, Recall@10, AP, dan MAP model Boolean dan VSM.";

export const Route = createFileRoute("/evaluasi")({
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
  component: EvaluationPage,
});

const num = "text-right font-mono tabular-nums";

function MapCard({ label, value, count }: { label: string; value: number | null; count: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-3xl font-medium text-foreground">{fmt(value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {count === 0 ? "Isi total relevan untuk menghitung AP" : `rata-rata AP dari ${count} query`}
      </p>
    </div>
  );
}

function ResultList({
  title,
  run,
  query,
  relevant,
  onToggle,
}: {
  title: string;
  run: MethodRun;
  query: EvalQuery;
  relevant: ReadonlySet<string>;
  onToggle: (docId: string, value: boolean) => void;
}) {
  const termSet = useMemo(() => new Set(run.terms), [run.terms]);
  const m = run.metrics;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-base font-semibold text-foreground">{title}</h3>
        <p className="font-mono text-xs text-muted-foreground">
          P@5 {fmt(m.p5, 2)} · P@10 {fmt(m.p10, 2)} · R@10 {fmt(m.r10, 2)} · AP {fmt(m.ap, 3)}
        </p>
      </div>
      {run.error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {run.error}
        </p>
      ) : null}
      {!run.error && run.results.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Tidak ada dokumen yang cocok.</p>
      ) : null}
      <ol className="mt-2 divide-y divide-border rounded-lg border border-border bg-card">
        {run.results.map((r, i) => {
          const checkboxId = `${query.id}-${title.replace(/\s+/g, "-")}-${r.doc.id}`;
          const checked = relevant.has(r.doc.id);
          return (
            <li key={r.doc.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-3">
              <div className="flex flex-col items-center gap-2 pt-0.5">
                <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                <Checkbox
                  id={checkboxId}
                  checked={checked}
                  onCheckedChange={(value) => onToggle(r.doc.id, value === true)}
                  aria-label={`Relevan: ${r.doc.judul}`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <label htmlFor={checkboxId} className="cursor-pointer text-sm font-medium text-foreground">
                    {r.doc.judul}
                    {checked ? <span className="ml-2 text-xs font-medium text-success">relevan</span> : null}
                  </label>
                  <span className="font-mono text-xs text-muted-foreground">{fmt(r.score)}</span>
                </div>
                <SnippetText
                  teks={r.doc.teks}
                  terms={termSet}
                  maxWords={28}
                  className="mt-1 text-xs leading-relaxed text-muted-foreground"
                />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function EvaluationPage() {
  const { index, isLoading, error } = useCorpus();
  const { state, loaded, setState, updateQuery, toggleRelevant, reset } = useEvaluation();
  const fileRef = useRef<HTMLInputElement>(null);

  const runs = useMemo((): QueryRun[] => (index ? state.queries.map((q) => runQuery(index, q)) : []), [index, state]);
  const sumBoolean = useMemo(() => summarize(runs, "boolean"), [runs]);
  const sumVsm = useMemo(() => summarize(runs, "vsm"), [runs]);
  const judged = runs.filter((r) => r.total !== null).length;

  const onExport = () => {
    const data = buildExport(state, runs);
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "evaluasi-stki.json");
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = parseEvalState(JSON.parse(await file.text()));
      if (!parsed) throw new Error("format");
      setState(parsed);
      toast.success("Penilaian berhasil diimpor.");
    } catch {
      toast.error("Berkas tidak dapat dibaca. Gunakan berkas JSON hasil ekspor dari halaman ini.");
    }
  };

  const onReset = () => {
    if (window.confirm("Hapus semua penilaian dan kembalikan query uji ke bawaan?")) reset();
  };

  return (
    <div>
      <PageTitle title="Evaluasi">
        Tandai dokumen yang relevan pada Top-10 hasil Boolean dan VSM untuk setiap query uji, lalu isi total dokumen
        relevan di koleksi. Penilaian tersimpan otomatis di browser ini.
      </PageTitle>

      <CorpusStatus isLoading={isLoading} error={error} />

      {index && loaded ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onExport}>
              <Download className="h-4 w-4" aria-hidden />
              Export JSON
            </Button>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden />
              Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Berkas JSON penilaian"
              onChange={(e) => void onImport(e)}
            />
            <Button type="button" variant="ghost" onClick={onReset}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              Reset
            </Button>
          </div>

          <section className="mt-6" aria-label="Perbandingan Boolean dan VSM">
            <h2 className="font-serif text-xl font-semibold text-foreground">Perbandingan Boolean vs VSM</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <MapCard label="MAP Boolean" value={sumBoolean.map} count={judged} />
              <MapCard label="MAP VSM" value={sumVsm.map} count={judged} />
            </div>
            <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead rowSpan={2} className="align-bottom">
                      Query
                    </TableHead>
                    <TableHead rowSpan={2} className="text-right align-bottom">
                      Relevan
                    </TableHead>
                    <TableHead colSpan={4} className="border-l border-border text-center">
                      Boolean
                    </TableHead>
                    <TableHead colSpan={4} className="border-l border-border text-center">
                      VSM
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    {["boolean", "vsm"].flatMap((method) =>
                      ["P@5", "P@10", "R@10", "AP"].map((h, i) => (
                        <TableHead
                          key={`${method}-${h}`}
                          className={i === 0 ? "border-l border-border text-right" : "text-right"}
                        >
                          {h}
                        </TableHead>
                      )),
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.queries.map((q, i) => {
                    const run = runs[i];
                    if (!run) return null;
                    return (
                      <TableRow key={q.id}>
                        <TableCell>
                          <span className="mr-2 font-mono text-xs text-muted-foreground">{q.id}</span>
                          {q.query}
                        </TableCell>
                        <TableCell className={num}>{run.total ?? "—"}</TableCell>
                        {[run.boolean.metrics, run.vsm.metrics].flatMap((m, j) => [
                          <TableCell key={`${j}-p5`} className={`${num} border-l border-border`}>
                            {fmt(m.p5, 2)}
                          </TableCell>,
                          <TableCell key={`${j}-p10`} className={num}>
                            {fmt(m.p10, 2)}
                          </TableCell>,
                          <TableCell key={`${j}-r10`} className={num}>
                            {fmt(m.r10, 2)}
                          </TableCell>,
                          <TableCell key={`${j}-ap`} className={num}>
                            {fmt(m.ap, 3)}
                          </TableCell>,
                        ])}
                      </TableRow>
                    );
                  })}
                  <TableRow className="bg-muted/50 font-semibold">
                    <TableCell colSpan={2}>Rata-rata (kolom AP = MAP)</TableCell>
                    {[sumBoolean, sumVsm].flatMap((s, j) => [
                      <TableCell key={`${j}-p5`} className={`${num} border-l border-border`}>
                        {fmt(s.p5, 2)}
                      </TableCell>,
                      <TableCell key={`${j}-p10`} className={num}>
                        {fmt(s.p10, 2)}
                      </TableCell>,
                      <TableCell key={`${j}-r10`} className={num}>
                        {fmt(s.r10, 2)}
                      </TableCell>,
                      <TableCell key={`${j}-ap`} className={num}>
                        {fmt(s.map, 3)}
                      </TableCell>,
                    ])}
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Precision@k = relevan pada k teratas ÷ k. Recall@10 = relevan pada Top-10 ÷ total relevan. AP = jumlah
              Precision@k pada tiap posisi relevan ÷ total relevan. MAP = rata-rata AP. Recall dan AP baru dihitung
              setelah total relevan diisi.
            </p>
          </section>

          <section className="mt-10" aria-label="Penilaian relevansi">
            <h2 className="font-serif text-xl font-semibold text-foreground">Penilaian relevansi per query</h2>
            <Accordion type="single" collapsible defaultValue={state.queries[0]?.id ?? ""} className="mt-3">
              {state.queries.map((q, i) => {
                const run = runs[i];
                if (!run) return null;
                const relevant = new Set(q.relevan);
                const tooSmall = q.totalRelevan !== null && q.totalRelevan < run.marked;
                return (
                  <AccordionItem key={q.id} value={q.id}>
                    <AccordionTrigger className="gap-3 text-left hover:no-underline">
                      <span className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3">
                        <span className="font-mono text-xs text-muted-foreground">{q.id}</span>
                        <span className="truncate text-base font-medium text-foreground">{q.query || "(kosong)"}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs font-normal text-muted-foreground">
                        {run.marked} ditandai
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem]">
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-muted-foreground">Query VSM</span>
                          <Input value={q.query} onChange={(e) => updateQuery(q.id, { query: e.target.value })} />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-muted-foreground">Query Boolean</span>
                          <Input
                            value={q.queryBoolean}
                            onChange={(e) => updateQuery(q.id, { queryBoolean: e.target.value })}
                            className="font-mono text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-xs font-medium text-muted-foreground">Total relevan</span>
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="numeric"
                            placeholder="isi manual"
                            value={q.totalRelevan ?? ""}
                            onChange={(e) => {
                              const n = Math.floor(Number(e.target.value));
                              updateQuery(q.id, {
                                totalRelevan: e.target.value === "" || !Number.isFinite(n) || n < 0 ? null : n,
                              });
                            }}
                          />
                        </label>
                      </div>
                      {tooSmall ? (
                        <p className="mt-2 text-xs text-destructive">
                          Total relevan lebih kecil dari jumlah dokumen yang ditandai ({run.marked}); perhitungan
                          memakai {run.marked}.
                        </p>
                      ) : null}
                      <div className="mt-5 grid gap-6 lg:grid-cols-2">
                        <ResultList
                          title="Top-10 Boolean"
                          run={run.boolean}
                          query={q}
                          relevant={relevant}
                          onToggle={(docId, value) => toggleRelevant(q.id, docId, value)}
                        />
                        <ResultList
                          title="Top-10 VSM"
                          run={run.vsm}
                          query={q}
                          relevant={relevant}
                          onToggle={(docId, value) => toggleRelevant(q.id, docId, value)}
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </section>
        </>
      ) : null}
    </div>
  );
}

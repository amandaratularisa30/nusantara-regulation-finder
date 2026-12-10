export function CorpusStatus({ isLoading, error }: { isLoading: boolean; error: Error | null }) {
  if (error) {
    return (
      <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Dokumen tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.
      </p>
    );
  }
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Memuat dokumen dan membangun indeks…</p>;
  }
  return null;
}

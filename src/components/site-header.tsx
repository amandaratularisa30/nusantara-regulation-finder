import { Link } from "@tanstack/react-router";

const linkClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground";
const activeClass = "bg-accent text-accent-foreground";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <Link to="/" className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Sistem Temu Kembali Dokumen
          </p>
          <p className="font-serif text-xl font-semibold leading-tight text-foreground">
            Regulasi Keamanan Siber &amp; PSE
          </p>
        </Link>
        <nav aria-label="Navigasi utama" className="-mx-1 flex flex-wrap gap-1">
          <Link to="/" className={linkClass} activeProps={{ className: activeClass }} activeOptions={{ exact: true }}>
            Pencarian
          </Link>
          <Link to="/perhitungan" className={linkClass} activeProps={{ className: activeClass }}>
            Detail Perhitungan
          </Link>
          <Link to="/preprocessing" className={linkClass} activeProps={{ className: activeClass }}>
            Demo Preprocessing
          </Link>
          <Link to="/evaluasi" className={linkClass} activeProps={{ className: activeClass }}>
            Evaluasi
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** Format angka untuk tabel; nilai kosong ditampilkan sebagai tanda pisah. */
export function fmt(value: number | null | undefined, digits = 4): string {
  return value === null || value === undefined || Number.isNaN(value) ? "—" : value.toFixed(digits);
}

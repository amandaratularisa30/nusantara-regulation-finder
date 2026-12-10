# Nusantara Regulation Finder

Simpan file documents.json yang saya lampirkan ini ke dalam folder public/data/documents.json.

Lalu buat web app "Sistem Temu Kembali Dokumen Regulasi Keamanan Siber & PSE" (React + TypeScript, tanpa backend).

DATA: load /data/documents.json (id, judul, peraturan, kode_peraturan, pasal, teks, sumber_url). Jangan buat data dummy.

PREPROCESSING (src/lib/preprocess.ts, tiap tahap fungsi terpisah): case folding, hapus tanda baca, tokenization, stopword removal (stopword Indonesia), stemming (package sastrawijs).

MODEL (src/lib/retrieval.ts, tulis sendiri tanpa library IR, beri komentar rumus):
1. Boolean: inverted index, operator AND, OR, NOT.
2. VSM: TF, IDF = log10(N/df), TF-IDF, vektor dokumen & query, cosine similarity.
3. Ranking urut skor desc; tie-break: dokumen lebih pendek dulu, lalu id ascending.

HALAMAN:
- Search: input query, tombol Search, pilihan metode, pilihan Top-5/Top-10, hasil berisi ranking, skor, judul pasal, cuplikan dengan kata query di-highlight, link sumber.
- Detail perhitungan: tabel TF, DF, IDF, TF-IDF, panjang vektor, cosine untuk dokumen Top-k.
- Demo preprocessing: teks asli -> hasil tiap tahap untuk satu dokumen.
- Evaluasi: 10 query uji; checkbox "relevan" di Top-10 Boolean dan VSM; hitung Precision@5, Precision@10, Recall@10 (total relevan diinput manual), AP, MAP; tabel perbandingan Boolean vs VSM; simpan di localStorage dan bisa export/import JSON.
UI bahasa Indonesia, desain bersih.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nusantara-regulation-finder.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8833afc5-4786-4824-8ead-e47b48a8993c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

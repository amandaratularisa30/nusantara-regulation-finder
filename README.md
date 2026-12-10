# Sistem Temu Kembali Dokumen Regulasi Keamanan Siber & PSE

Aplikasi web *Information Retrieval* untuk mencari pasal-pasal peraturan keamanan siber dan Penyelenggara Sistem Elektronik (PSE) di Indonesia. Dibuat untuk UAS **Sistem Temu Kembali Informasi**, S1 Informatika, UPN "Veteran" Jakarta.

- **Kelompok:** 8, kelas C
- **Anggota:** Amanda Ratu Larisa - 2410511060, Marsella Lopes Dethan - 2410511034, Audi Devina Dewi - 2410511050
- **GitHub:** https://github.com/amandaratularisa30/nusantara-regulation-finder
- **Web demo:** https://bit.ly/3VC3DlK

## Deskripsi Aplikasi

Pengguna memasukkan query, memilih metode pencarian dan jumlah hasil (Top-5 / Top-10), lalu sistem menampilkan pasal yang paling relevan beserta peringkat dan skor.

| Komponen | Keterangan |
|---|---|
| Preprocessing (`preprocess.ts`) | Case folding → hapus tanda baca → tokenization → stopword removal → stemming (Sastrawi / `sastrawijs`) |
| Boolean Retrieval | Inverted index; operator `AND`, `OR`, `NOT`, tanda kurung; skor 1 untuk dokumen cocok |
| Vector Space Model | TF, IDF = log10(N/df), TF-IDF, cosine similarity |
| Ranking | Skor menurun; tie-break: dokumen lebih pendek → ID menaik |
| Evaluasi | 10 query, P@5, P@10, R@10, AP, MAP; penilaian relevansi dengan pooling Top-20 |

Algoritma retrieval (`retrieval.ts`) ditulis sendiri tanpa library IR.

### Empat Halaman Aplikasi

1. **Pencarian** — input query, metode, Top-k, hasil dengan peringkat, skor, dan highlight.
2. **Detail Perhitungan** — rincian tf, df, idf, bobot, dot product, |d|, dan cosine untuk dokumen Top-k.
3. **Demo Preprocessing** — keluaran setiap tahap preprocessing.
4. **Evaluasi** — metrik 10 query untuk Boolean vs VSM (dapat diekspor sebagai JSON).

## Dataset

372 dokumen (1 dokumen = 1 pasal) dari 7 peraturan resmi, diekstrak dari PDF dengan script Python (`pdfplumber`). Setiap dokumen memiliki field: `id`, `judul`, `peraturan`, `kode_peraturan`, `pasal`, `teks`, `sumber_url`.

### Sumber Dataset (7 URL)


| No | Peraturan | URL sumber |
|---|---|---|
| 1 | UU No. 11 Tahun 2008 tentang ITE | https://bpk.go.id |
| 2 | UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi | https://bpk.go.id |
| 3 | PP No. 71 Tahun 2019 tentang Penyelenggaraan Sistem dan Transaksi Elektronik | https://bpk.go.id |
| 4 | Permenkominfo No. 5 Tahun 2020 tentang PSE Lingkup Privat | https://bpk.go.id |
| 5 | Perpres No. 82 Tahun 2022 tentang Pelindungan Infrastruktur Informasi Vital | https://bpk.go.id |
| 6 | Perpres No. 47 Tahun 2023 tentang Strategi Keamanan Siber Nasional dan Manajemen Krisis Siber | https://bpk.go.id |
| 7 | Peraturan BSSN No. 8 Tahun 2020 tentang Sistem Pengamanan dalam Penyelenggaraan Sistem Elektronik | https://bpk.go.id |

## Dependensi (pengganti `requirements.txt`)

Proyek ini dibangun dengan **React + TypeScript**, sehingga daftar dependensi/library **tersimpan di `package.json`** (bukan `requirements.txt` seperti pada proyek Python). Seluruh paket dipasang otomatis dengan `npm install`. Library utama untuk preprocessing adalah `sastrawijs` (stemmer Bahasa Indonesia); script ekstraksi PDF terpisah memakai `pdfplumber` (Python) dan hanya diperlukan bila ingin membuat ulang dataset.

## Instalasi dan Menjalankan

Prasyarat: **Node.js** (disarankan versi LTS terbaru) dan **npm**.

```bash
# 1. Clone repositori
git clone https://github.com/amandaratularisa30/nusantara-regulation-finder.git
cd nusantara-regulation-finder

# 2. Pasang dependensi (sesuai package.json)
npm install

# 3. Jalankan mode pengembangan
npm run dev
```

Buka alamat yang ditampilkan di terminal (umumnya `http://localhost:5173`). Untuk versi tanpa instalasi, gunakan web demo di atas.

*(Opsional)* Membuat ulang dataset dari PDF: pasang dependensi dengan `pip install pdfplumber`, tempatkan file PDF peraturan di folder `pdf/`, lalu jalankan `python buat_dataset.py` untuk menghasilkan `documents.json` dan `documents.csv`.


## Cara Penggunaan

1. Buka halaman **Pencarian**.
2. Ketik query pada kolom input.
3. Pilih metode: **VSM** (query bahasa alami) atau **Boolean** (gunakan `AND`, `OR`, `NOT`, dan tanda kurung).
4. Pilih jumlah hasil **Top-5** atau **Top-10**, lalu klik **Search**.
5. Lihat peringkat, skor, dan pasal; buka **Detail Perhitungan** untuk rincian TF-IDF dan cosine.
6. Buka **Demo Preprocessing** untuk melihat tahapan preprocessing, dan **Evaluasi** untuk metrik.

Catatan Boolean: dua term tanpa operator dianggap `AND`; prioritas operator `NOT` > `AND` > `OR`.

## Contoh Query Pengujian

| ID | Query (VSM) | Query Boolean |
|---|---|---|
| Q01 | perlindungan data pribadi | `perlindungan AND data AND pribadi` |
| Q02 | kewajiban penyelenggara sistem elektronik | `kewajiban AND penyelenggara AND sistem AND elektronik` |
| Q03 | pendaftaran penyelenggara sistem elektronik lingkup privat | `pendaftaran AND lingkup AND privat` |
| Q04 | tanda tangan elektronik dan sertifikat elektronik | `tanda AND tangan AND sertifikat` |
| Q05 | infrastruktur informasi vital | `infrastruktur AND informasi AND vital` |
| Q06 | penanganan insiden siber | `insiden AND siber` |
| Q07 | sanksi administratif | `sanksi AND administratif` |
| Q08 | hak subjek data pribadi | `hak AND subjek AND data AND pribadi` |
| Q09 | pemutusan akses konten yang dilarang | `pemutusan AND akses AND (dilarang OR melanggar)` |
| Q10 | akses ilegal ke sistem elektronik | `akses AND komputer AND NOT sertifikat` |

## Ringkasan Hasil Evaluasi

| Metrik | Boolean | VSM |
|---|---|---|
| P@5 | 0,640 | 0,720 |
| P@10 | 0,560 | 0,630 |
| R@10 | 0,708 | 0,725 |
| MAP | 0,667 | 0,670 |

Penilaian relevansi bersifat parsial (pooling Top-20) sehingga Recall@10 relatif terhadap pool, bukan seluruh koleksi. Detail lengkap ada di Laporan Akhir Bab IV.

## Struktur Kode Utama

- `preprocess.ts` — tahapan preprocessing teks.
- `retrieval.ts` — inverted index, Boolean model, VSM (TF-IDF, cosine), ranking, tie-break, `explainVSM`.
- `stopwords.ts` — daftar stopword Bahasa Indonesia.

## Pernyataan Etika Akademik

Aplikasi dibuat dengan bantuan **Lovable** (kerangka antarmuka dan deployment) dan alat bantu AI (penyusunan draf dokumentasi). Algoritma inti retrieval ditulis, diperiksa, dan dipahami oleh anggota kelompok, yang bertanggung jawab atas seluruh isi proyek. Lihat Laporan Akhir Subbab 3.7.

## Lisensi dan Sumber Data

Teks peraturan bersumber dari dokumen resmi pemerintah; hak atas teks peraturan mengikuti ketentuan penerbit resminya. Kode sumber untuk keperluan akademik.

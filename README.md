# HC PKWT Management — Cloudflare Pages + Functions + D1

Versi ini memindahkan backend dari Netlify Functions + Supabase ke Cloudflare Pages Functions + D1. `public/index.html` dipertahankan tanpa redesign dan tetap menggunakan endpoint `/api/employees`.

## Arsitektur
- Cloudflare Pages: hosting UI.
- Pages Functions: API CRUD `GET/POST/PATCH/DELETE /api/employees`.
- Cloudflare D1: penyimpanan data karyawan.
- `functions/_middleware.js`: HTTP Basic Authentication untuk seluruh aplikasi.
- Field data disimpan sebagai JSON di kolom `data` agar struktur formulir dan riwayat aplikasi tetap terjaga.

## Deploy

### 1. Buat database D1
Di Cloudflare Dashboard:
1. Masuk ke **Workers & Pages > D1 SQL Database**.
2. Klik **Create database**.
3. Beri nama `hc-pkwt-db`.
4. Buka database > **Console**.
5. Jalankan seluruh SQL dari `migrations/0001_create_pkwt_employees.sql`.

### 2. Hubungkan project ke GitHub
1. Ekstrak ZIP.
2. Upload seluruh isi folder `hc-pkwt-cloudflare` ke repository GitHub.
3. Cloudflare Dashboard > **Workers & Pages > Create application > Pages > Connect to Git**.
4. Pilih repository.
5. Framework preset: **None**.
6. Build command: kosongkan.
7. Build output directory: `public`.
8. Deploy.

### 3. Hubungkan D1 ke Pages
Di project Pages:
1. **Settings > Functions > D1 database bindings**.
2. Add binding.
3. Variable name: `DB`.
4. Pilih database `hc-pkwt-db`.
5. Save dan redeploy.

### 4. Atur kredensial akses
Di project Pages > **Settings > Variables and Secrets**, tambahkan:
- `PKWT_ACCESS_USER` = username akses HC
- `PKWT_ACCESS_PASSWORD` = password kuat khusus aplikasi

Simpan sebagai secret bila tersedia, lalu redeploy. Jangan menaruh kredensial di HTML atau GitHub. Aplikasi ini menggunakan satu akun Basic Auth bersama, bukan akun individual/audit per pengguna.

### 5. Uji
- Buka URL `*.pages.dev`.
- Browser akan meminta username dan password.
- Coba tambah, ubah, dan hapus satu data uji.
- Refresh halaman dan pastikan data tetap tersimpan.

## Import Excel (langsung ke database)
Tombol **Import Excel** membaca file `.xlsx` di browser lalu mengirimnya ke `POST /api/employees/bulk`. Seluruh isi tabel **diganti** dengan isi Excel dalam satu transaksi (jika gagal, data lama tidak berubah). Maksimal 1500 baris per import.

Kolom wajib (sheet pertama, baris 1 = header): `No`, `NIP`, `Nama`, `Tanggal efektif`, `Tanggal berakhir PKWT`. Isi `TETAP`, `RESIGN` atau `TIDAK PERPANJANG` di kolom tanggal untuk status non-PKWT. Format kolom NIP sebagai Text.

**Mengaktifkan:** di Pages > Settings > Variables and Secrets tambahkan `IMPORT_ENABLED` = `true`, lalu redeploy.
**Menonaktifkan (setelah semua data masuk):** ubah menjadi `false` atau hapus variabelnya, lalu redeploy. Tombol import otomatis hilang dan server menolak import (403).

Tidak ada lagi data contoh/seed di browser; database yang kosong tetap kosong sampai Anda mengimpor atau menambah data.

## Pengembangan lokal
```bash
npm install
npx wrangler pages dev public
```
Untuk akses lokal, binding D1 dan environment variables perlu dikonfigurasi melalui Wrangler/local development sesuai dokumentasi Cloudflare.

## Catatan migrasi data
Database D1 baru akan kosong. Data yang hanya tersimpan di localStorage browser lama tidak otomatis tersedia di D1 kecuali dibuka dari browser/perangkat yang menyimpan data tersebut dan dilakukan ekspor/impor. Data yang sudah berada di Supabase juga tidak otomatis berpindah. Jangan hapus database lama atau data browser sampai jumlah dan isi data di D1 diverifikasi.

Jika aplikasi lama sudah berjalan di Netlify/Supabase, ekspor data dari database lama ke JSON/CSV terlebih dahulu, lalu lakukan import ke D1. Perlu perhatian pada kolom `data` yang berbentuk JSON. Jangan mengandalkan seed/demo browser sebagai data produksi.

## Yang dipertahankan
- HTML/CSS dan tampilan dashboard.
- Menu Dashboard/Visualisasi/Data PKWT.
- Perhitungan reminder H-40.
- Tahapan Evaluasi, Pembinaan, dan TTD PKWT.
- Kontrak baru, catatan HR, pencarian, filter, dialog, toast, dan ekspor Excel.
- Endpoint API dan format data kompatibel dengan adapter pada HTML.

## Batasan yang sudah ada pada sumber
- Tidak ada autentikasi individual/role.
- Akses Basic Auth adalah satu kredensial bersama.

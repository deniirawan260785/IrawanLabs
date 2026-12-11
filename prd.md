# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# Web Promosi & Kalkulator Estimasi Interaktif — Irawan Labs

> **Dokumen Resmi ZettBOT** | Versi: `1.2.4` (Implemented & Live via Clasp + GitHub + Vercel)  
> **Status:** Aktif & Terverifikasi (`v1.2.4`)  
> **Brand:** Irawan Labs  
> **Platform:** Vercel Edge (Frontend SPA) + Google Apps Script API + Google Sheets + Google Drive  

---

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Problem Statement

- **Nama Projek:** Web Promosi Jasa Pembuatan Aplikasi Operasional & Kalkulator Estimasi **Irawan Labs**
- **Latar Belakang Masalah (Problem Statement):**
  Banyak pemilik bisnis UMKM hingga manajer operasional masih mengandalkan spreadsheet manual yang rawan rusak (rumus tertimpa, bentrok edit antar-shift, rekap memakan waktu berjam-jam) atau terbebani biaya langganan SaaS per-pengguna (*per-seat fee*) yang terus membengkak. Di sisi lain, saat calon klien tertarik membuat sistem web operasional kustom, mereka sering ragu karena tidak ada transparansi kisaran biaya, durasi pengerjaan, perlindungan kerahasiaan data (NDA), dan batasan garansi.
- **Solusi yang Dibangun:**
  Single-Page Application (SPA) promosi berkonversi tinggi milik **Irawan Labs** yang memadukan:
  1. Penjelasan nilai jual instan (*no per-seat fee*, 100% sesuai SOP, NDA, garansi bug 3 bulan, selesai 2–6 hari kerja).
  2. Bukti nyata lintas industri melalui 3 studi kasus NDA berformat perbandingan langsung (*Kondisi Manual Lama* vs *Sistem Web Kustom*).
  3. **Kalkulator Estimasi Budget Interaktif** berbasis data dinamis Google Sheets (skala Rp200.000 – Rp1.000.000) dengan validasi ketergantungan modul, paket preset cepat, pencatatan prospek otomatis (`RiwayatEstimasi` berkode unik `EST-YYYYMM-XXX`), dan generator pesan WhatsApp terstruktur.
  4. Blok Garansi, SLA, & Batasan Kerja Anti-Sengketa.

---

## 2. Peran Pengguna

| Peran | Tujuan Utama | Akses & Interaksi |
| :--- | :--- | :--- |
| **Calon Klien (Pemilik Bisnis / Manajer Operasional)** | Memahami keunggulan sistem web kustom, membandingkan studi kasus industri serupa, mensimulasikan estimasi biaya & durasi kerja secara mandiri, lalu berkonsultasi via WhatsApp. | Akses publik Web App (HP & PC), tanpa perlu login. |
| **Admin / Pemilik Jasa (Irawan Labs)** | Mengubah harga modul, menambah/mengubah studi kasus NDA, mengatur paket preset, mengganti nomor WhatsApp & profil brand, serta memantau riwayat simulasi prospek. | Akses langsung melalui Google Sheets (5 tab terstruktur) + 1 fungsi *refresh cache* di Apps Script bila dibutuhkan. |

---

## 3. Arsitektur & Lingkungan Kerja

- **Lingkungan Hosting & Eksekusi:** Google Apps Script Web App (`Execute as: Me`, `Who has access: Anyone`). Dilengkapi `XFrameOptionsMode.ALLOWALL` agar dapat diakses langsung via tautan Web App maupun ditanam (*embed*) di domain sendiri (Google Sites / GitHub Pages / domain kustom `irawanlabs.com`) tanpa terhalang *iframe block*.
- **Pola Arsitektur:** **Monolith Ringkas (3 berkas utama)** — dipilih agar sangat mudah di-*copy-paste*, dipasang, dan dirawat di editor Google Apps Script:
  1. `Code.gs` — Backend controller (`doGet`, pengambilan data & cache server, pencarian/filter studi kasus di backend, pencatatan prospek dengan `LockService`, dan utilitas pembersih cache).
  2. `setup.gs` — Script inisialisasi & *Safe Migration* (idempoten, non-destruktif) untuk membuat otomatis 5 tab Google Sheets beserta header kolom dan contoh data awal.
  3. `Index.html` — Antarmuka SPA Mobile-First bergaya **Liquid Glass**, Tailwind CSS (CDN), ikon SVG vektor inline, dan Vanilla JavaScript modern tanpa framework berat.
- **Strategi Kinerja & Caching Ganda:**
  - **Server-Side Cache:** Menggunakan `CacheService.getScriptCache()` dengan durasi **6 jam (21.600 detik)** pada fungsi `getPricingAndPortfolioData()` agar pemuatan cepat dan hemat kuota API Google Sheets.
  - **Client-Side In-Memory Cache:** Data dari backend disimpan dalam objek state memori browser klien saat pertama dimuat sehingga perpindahan tab/filter dan navigasi antar-bagian berlangsung instan (0 detik) tanpa panggilan ulang server. Tersedia tombol kecil **Segarkan Data** jika pengguna/admin ingin menarik data terbaru.
- **Standar Keamanan & Integritas Kode:**
  - **Index-Based Column Mapping:** Seluruh pembacaan baris Google Sheets wajib memakai konstanta indeks kolom 0-based (`COL_*`), kebal terhadap perubahan huruf/spasi label header oleh admin.
  - **Anti-Dummy di Frontend:** Seluruh data modul, harga, studi kasus, paket preset, nomor WhatsApp, dan teks konfigurasi brand 100% ditarik dari Google Sheets.
  - **Anti-Nested Template Literals:** Perenderan DOM dinamis di frontend menggunakan string concatenation klasik (`+` dan `'...'`) beserta fungsi *HTML escaping* untuk mencegah crash parser dan serangan XSS.

---

## 4. Alur Kerja Aplikasi (User Flow)

1. **Inisialisasi Halaman & Skeleton Loader:**
   - Calon klien membuka Web App dari HP atau Laptop.
   - Kerangka halaman bergaya *Liquid Glass* langsung tampil disertai *frosted skeleton loader* sementara klien memanggil `google.script.run.getPricingAndPortfolioData()`.
2. **Eksplorasi Hero & Nilai Jual (`#beranda`):**
   - Data profil **Irawan Labs** tampil utuh: Headline efisiensi & 100% SOP, subheadline *No Per-Seat Fee*, 3 lencana kepercayaan (*100% NDA Protected & Data Terisolasi*, *Garansi Bebas Bug 3 Bulan*, *Selesai 2–6 Hari Kerja*), dan tombol kapsul kaca utama yang menggulir mulus ke `#cek-harga`.
3. **Meninjau Studi Kasus Komparatif (`#studi-kasus`):**
   - Calon klien dapat menyaring kategori industri (Semua / Logistik / Gudang / Properti — mendukung filter backend on-demand & cache lokal).
   - Pada setiap kartu studi kasus, pengguna memakai *Liquid Glass Segmented Control* untuk membandingkan **"Kondisi Manual Lama"** (aksen merah lembut) vs **"Sistem Web Kustom"** (aksen hijau lembut) atau melihat berdampingan di layar lebar, lengkap dengan lencana NDA dan metrik hasil nyata.
4. **Simulasi Budget di Kalkulator Interaktif (`#cek-harga`):**
   - **Cara Cepat (Preset):** Calon klien klik salah satu paket preset dinamis (*Paket Kasir/UMKM*, *Paket Operasional Gudang*, *Paket Absensi & Shift Staf*) -> sakelar geser (*glass toggle*) modul terkait otomatis menyala serentak.
   - **Cara Kustom (Toggle Modul):** Calon klien menyalakan/mematikan sakelar kaca pada 6 modul. Total harga (Rp200.000 – Rp1.000.000) dan estimasi durasi kerja (2–6 hari kerja) langsung terhitung seketika.
   - **Catatan Opsional:** Calon klien dapat mengisi kolom singkat opsional (Nama / Bidang Usaha) agar diskusi WA lebih cepat.
5. **Konversi WhatsApp & Auto-Log Prospek (`RiwayatEstimasi`):**
   - Calon klien menekan **"Konsultasikan Rincian Ini via WhatsApp"**.
   - Frontend mengirim payload simulasi ke backend `saveEstimationLead(payload)`.
   - Backend mengunci proses dengan `LockService`, menghasilkan kode referensi urut otomatis `EST-YYYYMM-XXX` (berdasarkan angka urut tertinggi `MAX + 1`, bukan jumlah baris), menyimpan baris baru ke tab `RiwayatEstimasi`, dan mengembalikan URL WhatsApp yang sudah terformat rapi dengan `encodeURIComponent`.
   - Frontend membuka tautan WhatsApp di tab baru sekaligus menampilkan kartu konfirmasi kaca berisi Kode Estimasi (`EST-YYYYMM-XXX`) dan tombol cadangan **"Buka WhatsApp Sekarang"** agar aman dari pemblokir pop-up browser HP.
6. **Membaca Jaminan Anti-Sengketa (`#garansi`):**
   - Calon klien meninjau 4 kartu kejelasan batas kerja (Garansi Bebas Bug 3 Bulan, Batasan Scope & Revisi, SLA 2–6 Hari Kerja, Kepemilikan Aset 100%).

---

## 5. Desain Basis Data (Google Sheets — 5 Tab Tanpa Underscore)

Seluruh nama tab mematuhi standar **tanpa karakter underscore (`_`)** menggunakan format PascalCase.

### A. Tab `Modul`
Menyimpan daftar modul kalkulator estimasi. Total seluruh 6 modul = **Rp1.000.000** (rentang Rp200.000 – Rp1.000.000).

| Indeks | Kolom | Nama Header | Tipe Data | Contoh Data Baris Awal |
| :---: | :---: | :--- | :--- | :--- |
| `0` | A | `id` | String (Unik) | `MOD-01`, `MOD-02`, `MOD-03`, `MOD-04`, `MOD-05`, `MOD-06` |
| `1` | B | `nama_modul` | String | `Form Input & Validasi Mobile` |
| `2` | C | `harga_dasar` | Number (IDR) | `200000` |
| `3` | D | `deskripsi_singkat` | String | `Dasar sistem input mobile anti-salah format dan anti-rumus rusak.` |
| `4` | E | `hari_kerja` | Number (Hari) | `2` |
| `5` | F | `wajib` | Boolean | `TRUE` (hanya untuk `MOD-01`), `FALSE` (lainnya) |
| `6` | G | `butuh_modul_id` | String | Kosong atau `MOD-01` (untuk `MOD-04` PDF & `MOD-05` Approval) |
| `7` | H | `ikon_key` | String | `form`, `roles`, `dashboard`, `pdf`, `audit`, `whatsapp` |

**Rincian 6 Baris Data Awal Tab `Modul`:**
1. `MOD-01` | Form Input & Validasi Mobile | **Rp200.000** | 2 hari | Wajib: `TRUE` | Prasyarat: `-` | Ikon: `form`
2. `MOD-02` | Multi-Level Role Access (Operator, Supervisor, Owner) | **Rp150.000** | 1 hari | Wajib: `FALSE` | Prasyarat: `-` | Ikon: `roles`
3. `MOD-03` | Dashboard Monitoring & Rekap Real-time | **Rp175.000** | 1 hari | Wajib: `FALSE` | Prasyarat: `-` | Ikon: `dashboard`
4. `MOD-04` | Otomasi Generator Dokumen / Slip / Surat Jalan PDF | **Rp150.000** | 1 hari | Wajib: `FALSE` | Prasyarat: `MOD-01` | Ikon: `pdf`
5. `MOD-05` | Fitur Approval & Log Audit Insiden Lapangan | **Rp150.000** | 1 hari | Wajib: `FALSE` | Prasyarat: `MOD-01` | Ikon: `audit`
6. `MOD-06` | Notifikasi Otomatis Terintegrasi (WhatsApp API / Webhook) | **Rp175.000** | 1 hari | Wajib: `FALSE` | Prasyarat: `-` | Ikon: `whatsapp`

### B. Tab `StudiKasus`
Menyimpan portofolio komparatif yang disamarkan sesuai NDA.

| Indeks | Kolom | Nama Header | Tipe Data | Contoh Data Baris Awal |
| :---: | :---: | :--- | :--- | :--- |
| `0` | A | `sektor` | String | `Penyedia Layanan Logistik & Kargo Nasional` |
| `1` | B | `masalah_lama` | String | `4 jam rekap surat jalan manual via spreadsheet; rumus sering tertimpa oleh tim shift malam.` |
| `2` | C | `solusi_sistem` | String | `Web form mobile dengan validasi input; rekap instan 1-klik dan auto-convert ke PDF siap cetak.` |
| `3` | D | `metrik_hasil` | String | `Human-error turun hingga 0%, waktu rekap berkurang 90%.` |
| `4` | E | `kategori` | String | `Logistik` / `Gudang` / `Properti` |
| `5` | F | `label_nda` | String | `100% NDA Protected • Identitas Klien Disamarkan` |

### C. Tab `PaketPreset`
Menyimpan tombol paket cepat kalkulator secara dinamis (tanpa hardcode di HTML).

| Indeks | Kolom | Nama Header | Tipe Data | Contoh Data Baris Awal |
| :---: | :---: | :--- | :--- | :--- |
| `0` | A | `id_preset` | String | `PRE-01`, `PRE-02`, `PRE-03` |
| `1` | B | `nama_paket` | String | `Paket Kasir/UMKM`, `Paket Operasional Gudang`, `Paket Absensi & Shift Staf` |
| `2` | C | `deskripsi_paket` | String | `Input transaksi, rekap harian, dan cetak struk/nota PDF.` |
| `3` | D | `daftar_modul_id` | String (CSV) | `MOD-01,MOD-03,MOD-04` / `MOD-01,MOD-02,MOD-03,MOD-05` / `MOD-01,MOD-02,MOD-03,MOD-06` |
| `4` | E | `badge_tag` | String | `Paling Laris`, `Anti Selisih Stok`, `Kontrol Tim Lapangan` |

### D. Tab `Pengaturan`
Menyimpan profil brand **Irawan Labs**, nomor WhatsApp, dan parameter SLA agar mudah diubah admin tanpa menyentuh kode.

| Indeks | Kolom | Nama Header | Tipe Data | Contoh Data Baris Awal |
| :---: | :---: | :--- | :--- | :--- |
| `0` | A | `kunci` | String (Unik) | `nama_brand`, `nomor_wa`, `sla_min_hari`, `sla_maks_hari`, `garansi_bulan`, `tagline_kecil` |
| `1` | B | `nilai` | String | `Irawan Labs`, `6281234567890`, `2`, `6`, `3`, `Jasa Aplikasi Web Operasional Kustom` |
| `2` | C | `keterangan` | String | `Ganti dengan nomor WA bisnis format 628xxx tanpa + atau spasi` |

### E. Tab `RiwayatEstimasi`
Menyimpan catatan prospek otomatis setiap kali calon klien menekan tombol konsultasi WhatsApp.

| Indeks | Kolom | Nama Header | Tipe Data | Contoh Data Baris Awal |
| :---: | :---: | :--- | :--- | :--- |
| `0` | A | `id_estimasi` | String (Auto) | `EST-202611-001` |
| `1` | B | `waktu_simulasi` | DateTime | `2026-11-30 21:55:00` |
| `2` | C | `paket_preset` | String | `Paket Operasional Gudang` atau `Kustom` |
| `3` | D | `daftar_modul` | String | `Form Input & Validasi Mobile; Multi-Level Role Access; ...` |
| `4` | E | `jumlah_modul` | Number | `4` |
| `5` | F | `total_biaya` | Number (IDR) | `675000` |
| `6` | G | `estimasi_hari` | Number (Hari) | `5` |
| `7` | H | `identitas_opsional` | String | `Budi - Gudang Sparepart` (atau `-` jika dikosongkan) |
| `8` | I | `status_prospek` | String | `Baru` |

---

## 6. Aturan Validasi & Logika Khusus

1. **Modul Wajib & Ketergantungan (Dependency Lock):**
   - `MOD-01` (`wajib = TRUE`) selalu dalam kondisi aktif (*ON*) dan terkunci dengan indikator gembok halus sehingga tidak bisa dimatikan.
   - Setiap modul yang memiliki nilai pada kolom `butuh_modul_id` (misal `MOD-04` PDF dan `MOD-05` Approval membutuhkan `MOD-01`) memverifikasi status modul prasyaratnya sebelum dapat diaktifkan. Jika suatu saat admin mengubah prasyarat di Google Sheets (misal modul X butuh `MOD-02`), logika frontend otomatis mengunci/menonaktifkan modul X selama `MOD-02` mati dan memunculkan pesan bantuan singkat.
2. **Rumus Estimasi Harga & Anti-Bentrok SLA (2–6 Hari Kerja):**
   - **Total Biaya:** Penjumlahan murni kolom `harga_dasar` dari semua modul yang aktif.
     - Minimum (1 modul wajib): `Rp200.000`
     - Paket Kasir/UMKM (`MOD-01,03,04`): `Rp525.000` (4 hari kerja)
     - Paket Operasional Gudang (`MOD-01,02,03,05`): `Rp675.000` (5 hari kerja)
     - Paket Absensi & Shift Staf (`MOD-01,02,03,06`): `Rp700.000` (5 hari kerja)
     - Paket Penuh (6 modul aktif): `Rp1.000.000`
   - **Total Hari Kerja:** `Math.min(slaMaksHari, Math.max(slaMinHari, totalHariModulAktif))`. Jika penjumlahan modul melebihi batas `sla_maks_hari` (6 hari), durasi terkunci di **6 hari kerja** disertai catatan kecil *"Pengerjaan modul paralel agar selesai sesuai SLA 2–6 hari kerja"*.
3. **Penomoran Kode Estimasi Sekuensial Anti-Tabrakan (`EST-YYYYMM-XXX`):**
   - Dihitung 100% di backend (`Code.gs`) di dalam `LockService.getScriptLock()`.
   - Memindai seluruh kode berawalan `EST-YYYYMM-` pada periode bulan berjalan untuk mengambil nomor urut tertinggi (`MAX + 1`), bukan `rowCount + 1`, sehingga aman meski ada baris riwayat yang dihapus admin.
4. **Sanitasi Input & Format Pesan WhatsApp:**
   - Input opsional nama/usaha disanitasi (trim, maksimal 100 karakter, dilindungi dari formula injection `=`, `+`, `-`, `@` di Google Sheets).
   - Pesan WhatsApp dibentuk dengan `encodeURIComponent`:
     ```text
     Halo Irawan Labs, saya ingin konsultasi pembuatan web operasional berdasarkan estimasi kalkulator:
     - Kode Referensi: [EST-YYYYMM-XXX]
     - Paket / Modul yang dipilih: [Daftar modul yang dicentang]
     - Estimasi Biaya: Rp[Total]
     - Target Pengerjaan: [X] Hari Kerja
     Bisa dijadwalkan diskusi singkat untuk alur sistem saya?
     ```
5. **Safe Migration (`setup.gs`):**
   - Menjalankan `setupDatabase()` berulang kali tidak akan pernah menghapus/mengosongkan tab yang sudah ada.
   - Jika ada kolom baru di versi mendatang, header ditambahkan di kolom paling kanan tanpa menggeser data lama.
   - Data contoh awal hanya diisi bila tab baru dibuat / baris data masih kosong.

---

## 7. Rencana Antarmuka (Liquid Glass UI — Fokus Gaya Gambar 2)

- **Arah Visual & Token Desain (Liquid Glass / Frosted Acrylic):**
  - **Kanvas Latar:** Abu terang dingin & lembut (`#E6EAEE` hingga `#F1F4F8`) dengan pendaran cahaya ambien sangat halus (biru es & hijau mint super lembut di latar belakang) agar efek bias kaca (*backdrop blur*) tampak nyata dan elegan.
  - **Permukaan Kaca (Glass Panels & Cards):** Latar semi-transparan (`rgba(255, 255, 255, 0.58)`), `backdrop-filter: blur(18px) saturate(160%)`, tepi spekular putih cerah (`1px solid rgba(255, 255, 255, 0.85)`), kilau tepi atas (*inner top-edge highlight*), dan bayangan jatuh lembut berlapis.
  - **Tombol Kapsul Kaca (Pill Buttons):** Sudut penuh (`rounded-full`), tinggi minimal `48px` (ramah jari `>=44x44px`), varian **Emerald Glass** (`#059669` transparan berkilau) untuk CTA konversi utama & WhatsApp, **Icy Blue Glass** (`#3B82F6` transparan) untuk aksi aktif & preset, serta **Clear Frosted Glass** untuk tombol sekunder.
  - **Sakelar Geser Kaca (Liquid Glass Toggle Switches):** Terinspirasi langsung dari komponen toggle di Gambar 2 — setiap modul di kalkulator memakai sakelar kaca timbul yang halus saat disentuh/diklik, berubah warna biru-emerald transparan saat aktif.
  - **Kontrol Tersegmentasi Kaca (Segmented Pill Tabs):** Terinspirasi dari `Today | Week` dan `Home | Library | Profile` di Gambar 2 — dipakai untuk bilah navigasi melayang, filter kategori studi kasus, serta sakelar tab *"Kondisi Manual Lama"* (merah kaca lembut) vs *"Sistem Web Kustom"* (hijau kaca lembut).
  - **Tipografi & Keterbacaan:** Teks utama Navy Slate gelap (`#0F172A`) dan teks sekunder Slate (`#475569`) dengan font geometris bersih (*Plus Jakarta Sans* / *Inter*), baris teks lega anti-potong (*anti-ellipsis*).
  - **Ikonografi:** 100% ikon SVG vektor inline minimalis dengan ketebalan garis konsisten (`stroke-width="1.75"`), tanpa emoji berlebihan.
- **Tata Letak & Komponen Halaman (Mobile-First Responsif HP & PC):**
  1. **Floating Glass Navbar:** Kiri: Logo mark SVG + **Irawan Labs**; Tengah (Desktop): Pill navigasi `Beranda | Studi Kasus | Cek Harga | Garansi`; Kanan: Tombol kecil Segarkan Data + Tombol CTA singkat / Menu Drawer kaca di layar HP.
  2. **Hero Section (`#beranda`):** Badge status kaca, Headline tegas, Subheadline *No Per-Seat Fee*, Grid 3 lencana kepercayaan kaca (3 kolom rapi di PC, grid ringkas di HP), dan tombol kapsul CTA menuju `#cek-harga`.
  3. **Showcase Studi Kasus NDA (`#studi-kasus`):** Segmented filter sektor + 3 kartu kaca komparatif berdampingan (desktop) / tab interaktif (mobile) dengan blok merah lembut (*Kondisi Manual Lama*), blok hijau lembut (*Sistem Web Kustom*), pita metrik hasil, dan lencana NDA.
  4. **Kalkulator Estimasi Interaktif (`#cek-harga`):**
     - Baris 3 tombol kapsul **Paket Preset Cepat** dinamis dari Sheets.
     - Layout 2 kolom di PC (kiri: daftar 6 kartu kaca modul dengan *Liquid Glass Toggle*; kanan: panel ringkasan kaca *sticky* yang menampilkan total biaya, durasi kerja 2–6 hari, input catatan opsional, disclaimer transparansi, dan tombol kapsul WhatsApp CTA). Di layar HP tersusun rapi dengan bar ringkasan yang selalu mudah dijangkau.
  5. **Blok Garansi, SLA, & Batasan Jasa (`#garansi`):** Grid 2x2 (4 kartu kaca rapi, anti-tumpuk vertikal 1 kolom di desktop/tablet) mencakup Garansi Bebas Bug 3 Bulan, Batasan Scope & Revisi, SLA 2–6 Hari Kerja, dan Kepemilikan Aset 100%.
  6. **Footer Kaca Minimalis:** Identitas **Irawan Labs**, status perlindungan NDA, dan tautan cepat kembali ke atas.

---

## 8. Kriteria Pengujian (Checklist Verifikasi Pengguna)

- [ ] **Setup Database:** Jalankan `setupDatabase()` di `setup.gs` 2 kali berturut-turut -> ke-5 tab (`Modul`, `StudiKasus`, `PaketPreset`, `Pengaturan`, `RiwayatEstimasi`) tercipta tanpa karakter `_`, contoh data awal terisi sekali dan tidak terduplikasi pada eksekusi ke-2.
- [ ] **Kinerja & Skeleton:** Saat Web App pertama dibuka, *skeleton loader* kaca tampil rapi lalu tergantikan data riil dari Google Sheets tanpa data *hardcoded*.
- [ ] **Visual Liquid Glass & Mobile-First:** Buka di layar HP (~375px) dan Desktop (~1280px) -> seluruh tombol/toggle nyaman disentuh (`>=44px`), tidak ada teks terpotong paksa, tidak ada *horizontal overflow*, menu drawer HP berfungsi normal.
- [ ] **Studi Kasus NDA:** Filter kategori dan perpindahan tab *"Kondisi Manual Lama"* vs *"Sistem Web Kustom"* berjalan mulus dengan pembeda warna merah lembut vs hijau lembut.
- [ ] **Kalkulator & Dependensi:**
  - Modul 1 (`MOD-01`) tidak dapat dimatikan (terkunci wajib).
  - Memilih 1 modul wajib = Rp200.000 (2 hari kerja); memilih semua 6 modul = Rp1.000.000 (maksimal 6 hari kerja).
  - Klik masing-masing 3 Paket Preset otomatis menyalakan kombinasi modul yang sesuai dari tab `PaketPreset`.
  - Modul dengan prasyarat (`butuh_modul_id`) mengikuti validasi ketergantungan secara ketat.
- [ ] **WhatsApp CTA & Auto-Log Prospek:** Klik **"Konsultasikan Rincian Ini via WhatsApp"** -> 1 baris baru masuk ke tab `RiwayatEstimasi` dengan kode urut `EST-YYYYMM-001`, dan teks WhatsApp terbuka dengan format rincian & kode referensi yang tepat.
- [ ] **Sinkronisasi Pengaturan:** Ubah nomor WA di tab `Pengaturan` lalu bersihkan cache (`clearAppCache()`) atau klik Segarkan Data -> tautan WhatsApp otomatis mengarah ke nomor baru tanpa mengubah 1 baris kode pun.

---

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### 1. Status Arsitektur & Lingkungan Aktif
- **Brand Aktif:** Irawan Labs — Web Apps Developer
- **Status Fase:** Implementasi **v2.19.0** selesai dan terverifikasi (`Code.gs`, `setup.gs`, `Index.html`: sintaks V8 GAS + SPA lolos `vm.Script`, zero backticks, 194 DOM ID unik & 0 missing DOM ID, 148 kunci `I18N` × 6 bahasa, seluruh 7 seksi `.section-fit-screen`; pada `#cek-harga` ditambahkan **fitur Diskon yang diatur Admin** langsung via tombol **`Atur Diskon`** (`#btn-edit-discount.pf-admin-only`) & modal `#modal-edit-discount` mendukung **mode Persentase (`%`) atau Nominal (`Rp`)**, syarat minimal sebelum diskon berlaku wajib **`>= Rp200.000`**, lantai harga akhir tetap minimal **`Rp200.000`**, tampilan harga normal dicoret + badge hemat + petunjuk promo di bar atas, pencatatan server-side via `calculateEstimationPricing_()` & `savePortfolioProfile()` ke tab `Beranda` [`27` kunci] + `Riwayat Estimasi` + teks WhatsApp 6 bahasa; `#karya` memakai multi-engine preview anti-blank `>= 45 KB`; `#kontak` tanpa Email + input wajib WA; serta **Smart WhatsApp (Pilihan 1A)**).
- **Arsitektur File & Hosting Ganda:** Monolith Google Apps Script (`Code.gs`, `setup.gs`, `Index.html`, `appsscript.json`) terhubung via `clasp` v3.4.1 (`.clasp.json`, `.claspignore`), sekaligus tersinkronisasi ke GitHub (`deniirawan260785/IrawanLabs`) dan di-deploy sebagai frontend mandiri cepat di **Vercel** (`vercel.json` mem-build hanya `dist/index.html` sehingga `.gs` & dokumentasi tidak pernah terekspos publik).
- **Jembatan API Vercel <-> Google Apps Script (`v2.3.0`):** Saat `Index.html` dibuka dari domain Vercel (`irawanlabs.vercel.app`), `installExternalGasBridge()` otomatis mem-polyfill `window.google.script.run` ke endpoint JSON CORS-friendly `doPost(e)` pada Google Apps Script menggunakan *strict allowlist* **17 aksi RPC** (fungsi internal `setupDatabase` / `setupAdminAccount` / `clearAppCache` / `aktifkanIzinGoogleDrive` / `cleanupLegacyDatabaseItems` diblokir total dari HTTP; seluruh operasi tulis tetap terproteksi token sesi SHA-256 + `LockService`).
- **Koneksi Cloud Aktif:**
  - GitHub Repository: `https://github.com/deniirawan260785/IrawanLabs` (branch `main`)
  - Vercel Domain: `https://irawanlabs.vercel.app` (akun `appsheetsystem01-8351` / `appsheetsystem01@gmail.com`)
  - Google Apps Script Web App & API URL: `https://script.google.com/macros/s/AKfycbyxVKq4D2uCp5mp5nIEuVSRw4xoE6RVu0VH7b9vouHnxRbPPBPSj2XS2hOHvydrkFM8/exec`
  - Deployment ID Aktif (Manage Deployment): `AKfycbyxVKq4D2uCp5mp5nIEuVSRw4xoE6RVu0VH7b9vouHnxRbPPBPSj2XS2hOHvydrkFM8`
- **Gaya Desain Aktif (`v2.0.0` — Unified Single-Flow Midnight Navy & Electric Cyan Bento Glass):**
  - **Default Tema:** **Dark Mode Midnight Navy (`#030816` / `#08152E`) + Electric Cyan (`#22D3EE` / `#06B6D4`)** (`sessionStorage` dengan kunci `irawan_labs_theme_session_v1`) sehingga setiap kunjungan sesi/tab baru selalu dibuka dalam **Mode Gelap**, dilengkapi tombol **Light/Dark Mode** (*Dimmed Dusk Sky Blue Glass* `#AECBEB` / `#BFD9F3` redup & nyaman di mata, tanpa putih atau silau) di sudut kanan atas.
  - **Navigasi:** **Sticky Top Navbar** transparan kaca gelap (*Midnight Navy Glass*) menggantikan Left Sidebar, berisi Logo "iL" + Brand (kompak di HP agar seluruh ikon kanan & Menu Hamburger 100% utuh), **7 tautan seksi** (`Beranda`, `Karya`, `Studi Kasus`, `Proses`, `Estimasi Custom Web Apps`, `Testimoni`, `Kontak`) dengan *scroll-spy* cyan aktif + *mobile slide-down drawer*, tombol **`Admin Edit`** (atau badge + **`Keluar`**), pemilih **6 Bahasa (`ID v`)**, toggle **Tema**, dan tombol **Refresh Live**.
  - **7 Seksi Bento Terpadu (Atas ke Bawah — Full-Viewport `.section-fit-screen` Opsi B):** Setiap seksi menggunakan class `.section-fit-screen` (`scroll-margin-top: 59px`, dan pada `lg:` `min-height: calc(100vh - 59px)` rata tengah vertikal dengan `#app-main` `lg:space-y-0`) sehingga klik menu apa pun menampilkan seksi tersebut 1 layar penuh tanpa memunculkan isi menu sebelum/sesudahnya:
    1. `#beranda` **Hero Bento Split:** Role pill (`jabatan`), **baris sapaan (`sapaan` + `nama_lengkap`)**, headline besar beraksen gradien cyan (`headline_hero`), bio singkat (`bio_singkat`), CTA **Glowing Cyan** (`Lihat Karya →`) & **Dark Glass** (`Hitung Estimasi`), 2 ikon cepat (WA dari `kontak_telepon`, Web — tanpa email), potret ber-halo cahaya cyan + **3 Kartu Stat Melayang** + **Floating Code Badge (`</>` / `badge_kode`)**.
    2. `#karya` **Selected Work:** Grid **4 kolom × 1 baris awal (`lg:grid-cols-4`, `limit: 4`) + tombol `Muat Karya Lainnya` yang sekali klik memuat semua sisa karya (`limit: 100`)**, filter kategori dinamis, visual **gambar terbaik anti-blank otomatis dari tautan web**: foto upload manual (`#ew-gambar`) menjadi prioritas 1; bila kosong & `tautanDemo` terisi maka backend `resolveBestWebPreviewImage_()` menolak meta lokal/`.svg`/`.ico`, mengecek `og:image`/`twitter:image`, **Microlink JSON API**, serta memilih mesin screenshot sesuai target (`image.thum.io` untuk web modern / `s0.wp.com` untuk `script.google.com`) dengan validasi ukuran minimal `45 KB` sebelum disimpan ke Google Drive (`lh3.googleusercontent.com/d/<fileId>`); di frontend `getWorkVisualCandidates()` + `buildWorkVisualHtml()` otomatis menukar URL `s0.wp.com` lama untuk web non-GAS ke `thum.io` dengan fallback berantai aman ke kartu gradien; dilengkapi tombol **`Demo`** langsung di footer kartu dan modal pratinjau gambar detail.
    3. `#studi-kasus` **Studi Kasus NDA (Sebelum vs. Sesudah — Infinite Horizontal Marquee):** Pencarian backend khusus seksi ini (`#input-search-kasus`) & filter kategori dinamis (`limit: 50`), menampilkan kartu-kartu studi kasus dalam **Infinite Horizontal Marquee** seperti seksi Testimoni (`mask-image` pudar di kiri/kanan, auto-pause saat `:hover`/`:focus-within`) dengan susunan vertikal: **Atas (`KONDISI MANUAL SEBELUMNYA`)**, **Bawah (`SOLUSI WEB KUSTOM`)**, dan **`Dampak Terukur`** di footer kartu (tanpa 3 tombol pengalih tab).
    4. `#proses` **My Work Process (`01–06`) & Garansi SLA (`#garansi`):** Timeline horizontal 6 langkah dengan lingkaran ikon cyan berpendar (`44px`) terhubung garis neon (`PortfolioProses`), diikuti 4 kartu **Garansi & SLA Transparan** dengan jarak vertikal terpadatkan agar tampil utuh 1 layar penuh pada viewport desktop.
    5. `#cek-harga` **Estimasi Custom Web Apps:** Tata letak horizontal **1 layar penuh laptop (`lg:!py-1`)**: bar atas terpadatkan (`p-2 sm:px-3 sm:py-2`, tombol WhatsApp 1 baris `lg:col-span-4 whitespace-nowrap`) berisi judul, **petunjuk promo (`#summary-discount-hint`)**, total IDR (`#summary-total-price`, maks. `harga_maksimal` default `Rp1.000.000`) lengkap dengan **harga normal dicoret (`#summary-original-price`) + badge diskon (`#summary-discount-badge`)** bila diskon aktif, badge SLA (`#summary-work-days`, maks. `sla_maks_hari` default `5` hari), tombol **`Reset`**, serta tombol khusus Admin **`Atur Diskon`** (`#btn-edit-discount.pf-admin-only.hidden`) untuk membuka modal `#modal-edit-discount`; diikuti baris aksi 4 kontrol sejajar (**`Nama *` wajib, `Kontak / WhatsApp *` wajib, `Fitur Opsional`, & CTA WhatsApp**); diikuti **grid ceklist modul `3` kolom × `4` baris (`12` slot)** (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, `px-2 py-1.5 sm:px-2.5 sm:py-1.5`, `gap-1.5`, toggle `scale-90`, ikon SVG unik otomatis via `resolveModuleIconSvg()`, judul `11px` & deskripsi `10px` **utuh tanpa terpotong**) agar muat utuh 1 layar penuh di laptop.
    6. `#testimoni` **What Clients Say (Full-Width Infinite Marquee Slider) + By The Numbers:** Atas: **Infinite Horizontal Marquee** testimoni klien penuh selebar layar dengan animasi CSS `translate3d` tanpa putus (`Set A + Set A` adaptif), CSS gradient `mask-image` pudar transparan di tepi kiri/kanan, serta auto-pause saat `:hover`/`:focus-within`; bawah: 4 kartu metrik **By The Numbers** (`stat1..stat4`) berjajar 4 kolom di desktop (`grid-cols-2 lg:grid-cols-4`), dipadatkan secara vertikal agar utuh 1 layar tanpa terpotong di bagian bawah.
    7. `#kontak` **Let's Build Something Great:** Kartu 3 kolom berisi ajakan kolaborasi (tanpa tombol `#btn-contact-direct-wa`), 3 baris info kontak (Telepon/WA, Website, Ketersediaan `●` — tanpa email), serta **Form Pesan Cepat** (**Nama Anda** + **Kontak / WhatsApp \*** wajib sejajar 2 kolom, Subjek Proyek, Pesan — tanpa input email) yang langsung memformat & membuka WhatsApp.
  - **7 Modal Interaktif:** Login Admin, Pratinjau Detail Karya, Edit Profil (`PortfolioProfil` tanpa field About/Layanan/Lokasi usang), CRUD Karya, CRUD Testimoni, CRUD Proses Kerja (`PortfolioProses`), dan **Atur Diskon Estimasi (`#modal-edit-discount`, khusus Admin)** (`7` modal total).
- **Sistem Login Admin, Mode Edit & Hybrid Upload Foto:**
  - Kredensial admin (**Username + Password**) tidak pernah di-*hardcode*; disimpan sebagai **SHA-256 Hash + Salt acak** di `PropertiesService.getScriptProperties()` lewat menu Google Sheets **`Irawan Labs Admin > 2. Atur Username & Password Admin Portfolio`** atau `setupAdminAccount(username, password)`.
  - `adminLogin()` menerbitkan token sesi acak di server `CacheService` selama **2 jam (7.200 detik)** dan disimpan di `sessionStorage`. Seluruh endpoint tulis memverifikasi token di server + `LockService` + proteksi *formula-injection*.
  - Mode Edit selalu memuat data master Bahasa Indonesia (`getPortfolioAdminData`) agar terjemahan asing tidak menimpa master, dan menyimpan data otomatis membersihkan cache seluruh 6 bahasa.
  - **Hybrid Upload Foto & Auto-Preview Web Karya:** Ketiga modal foto (**Foto Profil**, **Thumbnail Karya**, **Foto Klien Testimoni**) mendukung pemilihan file langsung dari Laptop/HP (maks 20 MB mentah) dengan penyimpanan HD Google Drive (`IrawanLabsPortfolioMedia`) serta fallback Data URI terkompresi aman (`<= 38.000` char via `sanitizeImageSource_()`). Pada **Karya**, apabila **Gambar Thumbnail** dikosongkan dan **Tautan Demo / Web** diisi saat simpan, backend `savePortfolioWorkItem()` memanggil `resolveBestWebPreviewImage_()` untuk meng-cache gambar terbaik (OG banner / screenshot) ke Google Drive secara otomatis.
- **Dukungan Bahasa Aktif (6 Bahasa — Register B2B Profesional):** `Bahasa Indonesia` (`id`, default), `English` (`en`), `简体中文` (`zh-CN`), `日本語` (`ja`), `Tiếng Việt` (`vi`), dan `한국어` (`ko`) dengan **148 kunci `I18N`** identik per bahasa.
- **Caching Aktif:** Server-Side `CacheService` terpisah per bahasa (`IRAWAN_LABS_DATA_V3_<LANG>` & `IRAWAN_LABS_PORTFOLIO_V4_<LANG>`, durasi 6 jam / 21.600 detik) + Client-Side In-Memory Cache (`STATE.langCache`, `STATE.caseQueryCache`, `STATE.portfolioCache`, `STATE.portfolioWorkQueryCache`) + `clearAppCache()`.

### 2. Skema Kolom Database Terkini (7 Tab Sesuai Menu Web — Index-Based 0-Based)
- **`Beranda`** (`COL_SETTING` & `COL_P_PROFIL` — gabungan `PortfolioProfil` + `Pengaturan`): `0:kunci`, `1:nilai`, `2:keterangan` (**27 kunci unik aktif**: `sapaan`, `nama_lengkap`, `jabatan`, `headline_hero`, `bio_singkat`, `foto_profil_url`, `badge_kode`, `ketersediaan`, `stat1..4`, `kontak_intro`, `kontak_telepon`, `kontak_website`, `nama_brand`, `sla_min_hari`, `sla_maks_hari` [default `5`], `harga_maksimal` [default `1000000`], `diskon_tipe` [`percent`/`nominal`], `diskon_nilai` [default `0`], `diskon_min_harga` [default/min `200000`], `garansi_bulan` — seluruh batas estimasi & diskon tetap dapat diedit Admin via web maupun Sheets)
- **`Estimasi Custom Web Apps`** (`COL_MODUL` — sebelumnya `Modul`): `0:id`, `1:nama_modul`, `2:harga_dasar`, `3:deskripsi_singkat`, `4:hari_kerja`, `5:wajib`, `6:butuh_modul_id`, `7:ikon_key`
- **`Studi Kasus`** (`COL_KASUS` — sebelumnya `StudiKasus`): `0:sektor`, `1:masalah_lama`, `2:solusi_sistem`, `3:metrik_hasil`, `4:kategori`, `5:label_nda`
- **`Riwayat Estimasi`** (`COL_LEAD` — sebelumnya `RiwayatEstimasi`, **11 kolom**): `0:id_estimasi`, `1:waktu_simulasi`, `2:paket_preset` (diisi `Konfigurasi Dasar`/`Konfigurasi Kustom`), `3:daftar_modul`, `4:jumlah_modul`, `5:total_biaya`, `6:estimasi_hari`, `7:nama`, `8:kontak_whatsapp`, `9:fitur_opsional`, `10:status_prospek` (migrasi non-destruktif `upgradeRiwayatEstimasiColumns_()` dari skema 9 kolom lama)
- **`Karya`** (`COL_P_KARYA` — sebelumnya `PortfolioKarya`, **8 kolom**): `0:id` (`PRJ-YYYYMM-XXX`), `1:judul`, `2:kategori`, `3:gambar_url`, `4:deskripsi`, `5:tautan_demo`, `6:tahun`, `7:urutan`
- **`Testimoni`** (`COL_P_TESTI` — sebelumnya `PortfolioTestimoni`): `0:id` (`TST-YYYYMM-XXX`), `1:nama`, `2:jabatan`, `3:kutipan`, `4:rating` (1–5), `5:foto_url`, `6:urutan`
- **`Proses`** (`COL_P_PROSES` — sebelumnya `PortfolioProses`): `0:id` (`PRC-YYYYMM-XXX`), `1:nomor` (`01`..`06`), `2:judul`, `3:deskripsi`, `4:ikon_key`, `5:urutan`

### 3. Logika Bisnis & Formula Hitung Berlaku Saat Ini
- **Rentang Harga Awal & Rumus Diskon:** Rp200.000 (Modul 1 wajib) s.d. batas `harga_maksimal` (default **Rp1.000.000**, dapat diedit Admin). Jika `diskon_nilai > 0` dan `basePrice >= Math.max(200000, diskon_min_harga)`, potongan (`percent` atau `nominal`) diterapkan di server (`calculateEstimationPricing_()`) maupun frontend (`computeEstimateDiscountBreakdown()`) dengan menjaga **harga akhir minimal tetap Rp200.000** (`finalPrice = basePrice - Math.min(rawDiscount, Math.max(0, basePrice - 200000))`). Mata uang konsisten dalam **Rp / IDR**.
- **Rumus Estimasi Hari Kerja:** `clamp(sum(hari_kerja_aktif), min=sla_min_hari, max=sla_maks_hari)` dengan default **`2–5` hari kerja** (dapat diedit Admin).
- **Validasi Modul:** `MOD-01` wajib aktif; modul dengan `butuh_modul_id` memvalidasi prasyaratnya secara ketat.
- **Mesin Terjemahan Dinamis:** Konten Google Sheets (Layanan & Portfolio termasuk `proses`) diterjemahkan via **Batch HTML `LanguageApp.translate()`** di `Code.gs` dengan pengecualian nama brand, nama orang (`nama_lengkap`, nama klien testimoni), URL, kontak, dan angka statistik.
- **Generator Kode Sekuensial Anti-Tabrakan:** `EST-YYYYMM-XXX`, `PRJ-YYYYMM-XXX`, `TST-YYYYMM-XXX`, `PRC-YYYYMM-XXX` seluruhnya dihitung di backend memakai `LockService` + `MAX + 1`.

### 4. Log Pembaruan Resmi
- `v2.19.0` (2026-12-11): Menambahkan **fitur Diskon yang dapat diatur Admin** pada Menu `#cek-harga` (*Estimasi Custom Web Apps*): menambahkan 3 kunci pengaturan di tab `Beranda` ([setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs) & `savePortfolioProfile()` di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs): `diskon_tipe` [`percent`/`nominal`], `diskon_nilai`, dan `diskon_min_harga` wajib `>= 200000`), helper terpusat server `calculateEstimationPricing_()` + pembaruan `saveEstimationLead()` & `buildLocalizedWhatsAppText_()` (6 bahasa) untuk mencatat harga final + tag `[Diskon Rp...]` ke `Riwayat Estimasi` dan pesan WhatsApp; serta di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) menambahkan tombol khusus Admin **`Atur Diskon`** (`#btn-edit-discount.pf-admin-only.hidden`) di sebelah `Reset`, modal **`Atur Diskon Estimasi`** (`#modal-edit-discount`) lengkap dengan simulasi hitungan langsung, tampilan **harga normal dicoret + badge hemat + petunjuk syarat promo**, helper `computeEstimateDiscountBreakdown()`, dan `4` kunci `I18N` baru × `6` bahasa (`144 -> 148` kunci).
- `v2.18.1` (2026-12-11): Memperbaiki bug thumbnail putih bertuliskan `"Application error: a client-side exception has occurred"` pada kartu karya berbasis Next.js/SPA modern (`ecommerce-phone-puce.vercel.app`) saat dipotret `s0.wp.com/mshots`: pada [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) menambahkan filter `isUsablePreviewImageUrl_()` (menolak URL `localhost`/`.svg`/`.ico` di metadata), beralih ke **Microlink JSON API**, menerapkan pemilihan engine pintar (`image.thum.io` untuk web modern vs `s0.wp.com` untuk `script.google.com`) dengan guard minimal `45.000 bytes` di `cacheRemoteImageToDriveOrUrl_()` agar layar error/blank `12–22 KB` otomatis ditolak; serta pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) (`buildWorkScreenshotPair()`, `getWorkVisualCandidates()`, `buildWorkVisualHtml()`) otomatis mengalihkan `s0.wp.com` terlanjur tersimpan untuk web non-GAS ke `image.thum.io` lengkap dengan rantai `onerror` fallback aman.
- `v2.18.0` (2026-12-11): Menghapus bersih seluruh fitur upload & pemutar video pada Menu `#karya` (`#ew-video` / `#ew-video-file`, pemutar kartu/modal, mute/unmute, `uploadPortfolioVideo()` di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) & `installExternalGasBridge()` sehingga allowlist `18 -> 17` aksi, 13 kunci `I18N` video sehingga `157 -> 144` kunci × 6 bahasa, serta kolom `video_url` pada [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs) kembali `8` kolom); dan menambahkan sistem **Opsi B otomatis menampilkan gambar terbaik dari tautan web karya (`tautanDemo`)**: foto manual `#ew-gambar` tetap prioritas 1, bila kosong maka backend `resolveBestWebPreviewImage_()` mengekstrak `og:image:secure_url` / `og:image` / `twitter:image` / `apple-touch-icon` atau screenshot `api.microlink.io` lalu menyimpan ke Google Drive saat simpan karya, sementara kartu & modal pratinjau di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) otomatis merender `getWorkVisualSrc()` (`s0.wp.com/mshots/v1`) dengan fallback aman kartu gradien lewat `buildWorkVisualHtml()`.
- `v2.17.0` (2026-12-09): Memperbarui seksi `#kontak` pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html): menghapus tombol `#btn-contact-direct-wa` (*Diskusikan via WhatsApp*) beserta kunci `contactDirectWa` (`158 -> 157` kunci `I18N` × 6 bahasa) & referensinya di `renderContactQuickLinks()`; serta menambahkan input wajib **`Kontak / WhatsApp *`** (`#qc-contact`, `required`) sejajar di samping `Nama Anda` (`#qc-name`) dalam grid `sm:grid-cols-2` pada `#form-quick-contact` lengkap dengan validasi mandatori & format pesan di `handleQuickContactSubmit()`.
- `v2.16.0` (2026-12-09): Menghapus bersih seluruh simbol, kartu, input form, field modal Admin, kunci I18N (`qcEmailPh`, `159 -> 158` kunci), allowlist `Code.gs`, & seed `Beranda` (`kontak_email`, `25 -> 24` kunci) terkait **Email** (serta menambahkan `kontak_email: true` ke `cleanupLegacyDatabaseItems()` di [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs)); dan mengubah tampilan awal Menu `#karya` menjadi **1 baris (`4` kartu desktop)** pada [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) & [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) dengan tombol **`Muat Karya Lainnya`** yang sekali klik memuat **semua sisa karya** sekaligus (`limit: 100`).
- `v2.15.1` (2026-12-09): Memadatkan proporsi vertikal `#cek-harga` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) agar baris ke-4 (`Maps`, `Hosting`, `APK`) tidak terpotong di layar laptop (`~600px` viewport): membuat tombol `#btn-whatsapp-cta` tetap 1 baris (`lg:col-span-4 whitespace-nowrap text-[11px]`), merampingkan kontrol bar (`p-2 sm:px-3 sm:py-2`, input & tombol `!min-h-[30px]`), merapatkan `#cek-harga` (`lg:!py-1 space-y-1.5`) + grid (`gap-1.5`), serta memperpadat kartu modul (`px-2 py-1.5 sm:px-2.5 sm:py-1.5`, judul `11px` / deskripsi `10px` `leading-[1.2]`, toggle `scale-90`).
- `v2.15.0` (2026-12-09): Memperbaiki tampilan grid `3 × 4` modul pada `#cek-harga` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html): menambahkan 6 ikon SVG vektor khusus ke `MODULE_ICONS` (`barcode`, `gallery`, `camera`, `map`, `hosting`, `apk`) beserta alias & helper pintar `resolveModuleIconSvg(mod)` (auto-deteksi kata kunci modul saat `ikon_key` di Sheets kosong/`layers` sehingga seluruh 12 modul tampil dengan simbol unik); menghapus `line-clamp-1`, `line-clamp-2`, dan `truncate` di `renderModulesList()` agar judul, deskripsi, dan prasyarat tampil utuh; serta memadatkan padding, tinggi input/tombol (`!min-h-[32px]`), ukuran ikon (`w-7 h-7`), tipografi kartu (`11.5px`/`10.5px`), dan jarak `#cek-harga` (`lg:!py-2`, `gap-1.5`) agar seluruh seksi muat utuh 1 layar penuh di tampilan laptop.
- `v2.14.0` (2026-12-08): Menerapkan perilaku **Smart WhatsApp (Pilihan 1A)** secara seragam di seluruh **5 titik WhatsApp** (`#beranda` `#hero-icon-wa`, `#cek-harga` `handleWhatsappCheckout()` & `#wa-direct-link`, serta `#kontak` `#btn-contact-direct-wa`, `#pf-contact-phone-link`, & `handleQuickContactSubmit()`) di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) lewat helper `isMobileDevice()`, `buildWhatsappWebUrl()`, `buildSmartWhatsappUrl()`, `applySmartWaAnchor()`, dan `openWhatsappSmart()`: perangkat mobile langsung membuka aplikasi WhatsApp (`whatsapp://send?...` tanpa tab baru), sedangkan perangkat desktop langsung membuka **tab baru** ke **`https://web.whatsapp.com/send?...`** tanpa singgah di halaman perantara `wa.me`.
- `v2.13.0` (2026-12-08): Menghapus pembukaan tab baru (`window.open(..., '_blank')` dan atribut `target="_blank"`) pada seluruh **5 titik WhatsApp** di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) (`#cek-harga` `handleWhatsappCheckout()` + `#wa-direct-link`, `#beranda` `#hero-icon-wa`, `#kontak` `#btn-contact-direct-wa` + `#pf-contact-phone-link` + `handleQuickContactSubmit()`); menambahkan properti `waAppUrl` (`whatsapp://send?...`) di `saveEstimationLead()` [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) serta helper terpusat `getOwnerWaDigits()`, `buildWhatsappAppUrl()`, `buildWhatsappFallbackUrl()`, dan `openWhatsappDirect()` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) agar klik WhatsApp langsung membuka aplikasi WhatsApp owner tanpa tab baru dan tanpa singgah di halaman perantara `wa.me`, dengan `#wa-direct-link` tetap tersedia sebagai cadangan WhatsApp Web di tab aktif (`web.whatsapp.com/send` di desktop / `wa.me` di mobile).
- `v2.12.0` (2026-12-08): Menghapus `#summary-disclaimer` dari `#cek-harga` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) serta kunci `disclaimer_harga` dari seed `Beranda` (`26 -> 25` kunci), `translateDatasetBatch_()` di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs), dan daftar cleanup usang `cleanupLegacyDatabaseItems()` di [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs); mengganti baris aksi `#cek-harga` menjadi 4 kontrol sejajar (`Nama *` `#input-client-name` wajib, `Kontak / WhatsApp *` `#input-client-contact` wajib, `Fitur Opsional` `#input-client-feature`, dan `#btn-whatsapp-cta`), disertai validasi mandatori frontend-backend, pembaruan 6 bahasa `I18N` (`159 × 6` kunci), perbaikan pembacaan `res.waText || res.whatsappText` & `res.waUrl || res.whatsappUrl`, serta migrasi kolom `Riwayat Estimasi` dari `9` kolom (`identitas_opsional`) menjadi `11` kolom (`nama`, `kontak_whatsapp` berformat teks polos `@`, `fitur_opsional`, `status_prospek`) lengkap dengan `upgradeRiwayatEstimasiColumns_()`.
- `v2.11.0` (2026-12-08): Menghapus tampilan daftar chip fitur terpilih (`#summary-selected-list`) & catatan SLA tambahan (`#summary-parallel-note`) pada `#cek-harga` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html), mengubah grid daftar fitur menjadi **`3` kolom × `4` baris** (`lg:grid-cols-3`, `p-2.5 sm:p-3`, `line-clamp-2`) agar hingga `12` modul muat utuh 1 layar penuh; serta menyelaraskan batas **estimasi pengerjaan maksimal `5` hari kerja** (`sla_maks_hari`, default `5`) dan **estimasi harga maksimal `Rp1.000.000`** (`harga_maksimal`, default `1000000`) pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html), [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs), dan [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs), lengkap dengan input `#ep-sla-maks` dan `#ep-harga-maks` pada modal **Edit Profil** Admin agar kedua batas tetap fleksibel diedit.
- `v2.10.0` (2026-12-07): Merombak tata letak `#cek-harga` (`Estimasi Custom Web Apps`) pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) agar seluruh komponen muat dalam **1 layar penuh** (`section-fit-screen`): memindahkan ringkasan **Estimasi Harga, SLA, tombol `Reset`, chip modul terpilih, input identitas, & CTA WhatsApp** ke bar atas yang ringkas, menata **ceklist 6 modul menjadi grid 2 kolom × 3 baris** (`grid-cols-1 md:grid-cols-2`, kartu `p-3 sm:p-3.5`, `line-clamp-2`), serta mengganti label tombol **`Kembalikan ke Modul Dasar` -> `Reset`** (`btnResetBase`) di seluruh 6 bahasa `I18N`.
- `v2.9.0` (2026-12-07): Menerapkan **Opsi B (Full-Viewport Fit Per Menu Seksi)** di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) melalui class terpusat `.section-fit-screen` (`scroll-margin-top: 59px`, dan pada `min-width: 1024px`: `min-height: calc(100vh - 59px)` rata tengah vertikal) pada seluruh 7 seksi (`#beranda`, `#karya`, `#studi-kasus`, `#proses`, `#cek-harga`, `#testimoni`, `#kontak`), menghapus celah antar-seksi desktop (`#app-main` `lg:space-y-0`), memadatkan tata letak `#cek-harga`, dan menyelaraskan `setupScrollSpy()` (`window.scrollY + 120`) agar tiap menu yang diklik tampil pas 1 layar tanpa membocorkan menu lain.
- `v2.8.0` (2026-12-07): Menyelaraskan 100% isi database tab `Beranda` dengan tampilan web serta menghapus 4 kunci duplikat/usang (`nomor_wa`, `subheadline_hero`, `tagline_kecil`, `kontak_penutup`) di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs), [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs), dan [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) sehingga tab `Beranda` menyisakan **25 kunci unik aktif**; menambahkan baris sapaan **`sapaan` + `nama_lengkap`** (`#hero-greeting-line`) di Hero `#beranda`; menambahkan input **`Headline Utama Hero`** (`#ep-headline-hero`) pada modal **Edit Profil** (memanggil `clearAppCache()` + `fetchDataForLanguage()` saat simpan); mengarahkan seluruh nomor WA Kontak & Checkout ke satu sumber **`kontak_telepon`**; serta menambahkan keempat kunci usang ke `cleanupLegacyDatabaseItems()` (`Irawan Labs Admin > 5`) untuk pembersihan otomatis di Google Sheets.
- `v2.7.0` (2026-12-07): Menyeragamkan seluruh penamaan tab Google Sheets agar persis mengikuti Menu Web menjadi **7 tab aktif** (`Beranda` [gabungan `PortfolioProfil` + `Pengaturan` sebanyak `29` kunci unik], `Estimasi Custom Web Apps`, `Studi Kasus`, `Riwayat Estimasi`, `Karya`, `Testimoni`, `Proses`) di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) dan [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs), lengkap dengan helper `getSheetByKey_()` untuk fallback tab lama agar transisi tanpa *downtime* serta menu konfirmasi **`Irawan Labs Admin > 6. Migrasi & Gabung Nama Tab Sesuai Menu Web (Aman)`** (`migrateTabsToWebMenuNames()`); serta mengubah seksi `#studi-kasus` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) menjadi **Infinite Horizontal Marquee** seperti `#testimoni` (memakai shared helper `renderMarqueeTrackHtml()`) dengan menghapus 3 tombol pengalih tab dan menumpuk panel secara vertikal (**Atas:** Kondisi Manual Sebelumnya, **Bawah:** Solusi Web Kustom, **Footer:** Dampak Terukur).
- `v2.6.0` (2026-12-07): Merombak seksi `#karya` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) dan pagination di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) menjadi **grid 4 kolom × 2 baris (`limit: 8`) yang dipadatkan agar muat fit 1 layar penuh**; menambahkan tombol **`Demo`** langsung di footer setiap kartu karya (membuka URL web di tab baru jika tersedia, atau tetap tampil nonaktif jika kosong); serta menambahkan pemutar **video auto-play tanpa suara langsung di kotak media kartu depan** (untuk video upload HP/Laptop ke Google Drive, direct MP4/WEBM/MOV, maupun YouTube), tombol **Mute / Unmute langsung di kartu** maupun di dalam modal pratinjau `#modal-work-preview` (yang terbuka dengan suara aktif + auto-mute kartu belakang saat diklik), lengkap dengan 6 kunci `I18N` baru di 6 bahasa (`163 × 6` kunci).
- `v2.5.0` (2026-12-07): Memadatkan tinggi vertikal seksi `#proses` (`Alur Proses Kerja` 6 langkah + 4 kartu `#garansi`) agar tampil utuh 1 layar penuh tanpa terpotong di bagian bawah pada viewport desktop; menghapus permanen menu, seksi, modal, CRUD, skema database, dan terjemahan **`Tentang` (`#tentang`), `PortfolioResume`, `PortfolioSkill`, serta kunci usang `PortfolioProfil`** (`about_judul`, `about_deskripsi`, `lokasi`, `layanan1..3`) di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html), [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs), dan [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs) (disertai menu konfirmasi `cleanupLegacyDatabaseItems()` untuk membersihkan tab/baris lama di Google Sheets + memperkecil allowlist `doPost(e)` ke 18 aksi); serta memperbaiki pemetaan kunci tab `Pengaturan` (`headline_hero`, `subheadline_hero`, `tagline_kecil`, `disclaimer_harga`, `sla_min_hari`, `sla_maks_hari`) di `Index.html`.
- `v2.4.0` (2026-12-07): Mengubah menu & judul seksi kalkulator menjadi **`Estimasi Custom Web Apps`** (di 6 bahasa `I18N` + penyesuaian spasi/font navbar desktop agar tetap muat rapi di `1024px+`); menghapus komponen kartu **Paket Preset** dari [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html), pembacaan/translasi `PaketPreset` dari [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs), serta skema `PaketPreset` dari [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs) (disertai menu konfirmasi `removeLegacyPaketPresetSheet()` untuk menghapus tab lama di Google Sheets); serta memadatkan tinggi vertikal seksi `#testimoni` (`Kata Klien Kami` + `Dalam Angka`) dan menghapus `line-clamp-3` pada kutipan testimoni agar tampil utuh 1 layar penuh.
- `v2.3.0` (2026-12-04): Menambahkan **menu upload video langsung dari Laptop / HP** (`.mp4` / `.webm` / `.mov` maks. 15 MB ke Google Drive `IrawanLabsPortfolioMedia`) pada modal **Tambah / Edit Karya** (`#ew-video-file`, `#ew-video-info-wrap`, `#ew-video-clear`) + endpoint allowlist ke-22 `uploadPortfolioVideo()` di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Portofolio%20Deni%20Irawan/Code.gs) + 5 kunci `I18N` baru di 6 bahasa (`177 × 6` kunci); serta **meredupkan Mode Terang** ke palet **Dimmed Dusk Sky Blue** (`#AECBEB` / `#9DBEE2`, kartu `rgba(186, 214, 242, 0.80)`, modal/input `#BFD9F3`) agar jauh lebih adem tanpa silau — di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.2.0` (2026-12-04): Memperbaiki **tampilan navbar HP agar menu hamburger & seluruh ikon tidak terpotong** (`px-2.5 sm:px-6`, logo `w-8 h-8 sm:w-10 sm:h-10`, brand `min-w-0 truncate`, tombol kanan `!w-8 !h-8 sm:!w-[38px] sm:!h-[38px]`); memastikan **Mode Gelap sebagai default strict setiap kali membuka web** melalui `sessionStorage` (`irawan_labs_theme_session_v1`, **Opsi 2A**); serta merombak seksi `#testimoni` (**Opsi 3B Full-Width**) menjadi komponen **Infinite Client Testimonials Marquee** horizontal tanpa putus dengan animasi CSS `translate3d`, gradient `mask-image` pudar di tepi kiri/kanan, pause otomatis saat `:hover`/`:focus-within`, serta menata kartu **Dalam Angka** 4 kolom sejajar tepat di bawahnya — di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.1.0` (2026-12-04): Menambahkan menu **`Testimoni`** di Desktop Top Navbar tepat di antara **`Estimasi`** dan **`Kontak`** (+ sinkronisasi `setupScrollSpy()`); mengubah **Mode Terang** ke palet **Soft Sky Blue Glass (`#CFE6F9` / `#DCEEFB`)** yang teduh di mata beserta adaptasi warna partikel ocean-sky; serta menambahkan **Opsi Insert Video pada Menu Karya (Opsi A — Smart Universal Video Link Embed)** dengan kolom ke-9 Safe Migration `video_url` (`setup.gs` + auto-upgrade header di `Code.gs` + bump cache `V4`), input `#ew-video` pada form Admin Karya (mendukung YouTube / Shorts / Google Drive / Vimeo / `.mp4`), badge **`▶ Video`** & auto-thumbnail YouTube HD pada kartu karya, pemutar video inline 16:9 dengan tab **`Putar Video | Lihat Gambar`**, sanitasi anti-XSS `https?://`, dan auto-stop otomatis saat modal pratinjau ditutup — di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.0.3` (2026-12-02): Menghilangkan margin "hantu" `40px` dari `space-y-10` dan padding atas `16px` pada desktop (`#app-main` `lg:pt-0`, `#beranda` `!mt-0 lg:min-h-[calc(100vh-58px)] lg:flex lg:items-center lg:py-4`) agar tampilan awal Hero berada tepat **simetris 50/50 (jarak atas = jarak bawah)** di seluruh resolusi layar laptop & desktop — di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.0.2` (2026-12-02): Memperbaiki format persen statistik (`100%` / `99%`) pada `Code.gs` via `getDisplayValues()` di `readSettingRows_()` + format teks polos `@` pada `savePortfolioProfile()` & bump cache ke `V3`; memadatkan proporsi Hero above-the-fold pada `Index.html` (navbar `58px`, spasi vertikal ringkas, headline responsif `38–44px`, halo `292–312px`) agar 100% area awal termasuk 4 tombol shortcut (**WA, Email, Website, Resume**) tampil utuh 1 layar penuh; serta mengganti kolom **Lokasi &rarr; Website** (tautan aktif + ikon Globe + 6 bahasa `metaWebsite`) secara konsisten di kartu **Tentang Saya** maupun **Kontak** (**Opsi B**) — di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.0.1` (2026-12-02): Menambahkan latar belakang interaktif **Neon Particle Network** berbasis **HTML5 2D Canvas** (`#bg-particle-canvas`, `position: fixed; z-index: 0; pointer-events: none;`) di balik seluruh kartu kaca Bento — menggerakkan puluhan titik neon secara adaptif (72 Desktop / 48 Tablet / 28 Mobile, HiDPI `max DPR 2`), menarik garis jaring otomatis antar-titik berdekatan, interaksi kursor/sentuhan magnetis + efek riak klik lembut, adaptasi warna otomatis **Dark Midnight Cyan** vs **Light Arctic Sapphire**, jeda hemat baterai `document.hidden`, dan dukungan aksesibilitas `prefers-reduced-motion`, lalu di-deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v2.0.0` (2026-12-02): **Perombakan Total Desain & Tata Letak ke Midnight Navy + Electric Cyan Bento Glass** persis gambar referensi — mengganti Left Sidebar dengan **Sticky Top Navbar**, menyatukan seluruh fitur layanan & portfolio dalam 8 seksi Bento terpadu (Hero Split ber-halo cahaya cyan + 3 Floating Stats + Code Badge, About Me + **My Expertise** skill progress bars %, Selected Work 3-kolom, Studi Kasus NDA, **My Work Process 01–06** connected glowing timeline + Garansi SLA, Kalkulator Estimasi Interaktif, What Clients Say Carousel + By The Numbers, Let's Build Something Great Contact + Quick WhatsApp Form), menambah 2 tab Safe Migration baru (**`PortfolioSkill`** & **`PortfolioProses`** -> 11 tab total) + 3 kunci profil (`lokasi`, `ketersediaan`, `badge_kode`), memperluas allowlist `doPost(e)` ke 21 aksi + Admin CRUD penuh Skill & Proses, default Dark Mode (`irawan_labs_theme_v2`) + switch Light Mode, serta deploy serentak ke GAS, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v1.2.4` (2026-12-02): Menyempurnakan **Sidebar Kiri** ke proporsi desktop ringkas (~`500px`, `lg:top-3`, logo `w-14 h-14`, menu desktop `38px`) agar 100% utuh anti-terpotong sampai guliran terbawah; menerapkan **Opsi B Dual Sticky Top Bar** (`#main-sticky-top.is-pf-sticky` menyatukan header `Portfolio & Profil` + bilah kuning mustard `INTRO..CONTACT` + `Admin Edit`, `body { overflow-x: clip }`, `scroll-mt-36`); serta menyembunyikan kotak pencarian (`#topbar-search-wrap`) khusus saat berada di menu **Portfolio** — di-deploy serentak ke Apps Script, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v1.2.3` (2026-12-02): Merapikan **Sidebar Kiri** pada `Index.html` agar 100% **fit tanpa scrollbar vertikal** di desktop (`sidebar-no-scroll`, `lg:overflow-visible`, proporsi logo `w-16 h-16` & spacing kompak, tinggi tombol tetap `>= 44px`), menyeragamkan subjudul brand menjadi **`Web Apps Developer`** di seluruh 6 bahasa, dan memindahkan menu **`Portfolio`** ke posisi ke-2 tepat di bawah **Beranda** dan di atas **Studi Kasus**, lalu di-deploy serentak ke Apps Script, GitHub, dan Vercel (`https://irawanlabs.vercel.app`).
- `v1.2.2` (2026-12-02): Menambahkan jembatan JSON API CORS-friendly `doPost(e)` ber-allowlist ketat di `Code.gs` + `installExternalGasBridge()` di `Index.html` agar tampilan SPA berjalan 100% live tanpa banner Google Apps Script pada domain mandiri Vercel (`https://irawanlabs.vercel.app`), menambahkan `.gitignore` & `vercel.json` (output `dist/index.html` aman tanpa mengekspos `.gs`), push repositori ke GitHub (`deniirawan260785/IrawanLabs`), dan deploy produksi ke Vercel.
- `v1.2.1` (2026-12-01): Memperbaiki kegagalan upload foto (`DriveApp` permission) pada seluruh 3 modal Portfolio (**Foto Profil**, **Thumbnail Karya**, **Foto Klien Testimoni**) melalui arsitektur **Hybrid Upload Laptop / HP Anti-Gagal** (Dual-Canvas HD Google Drive + fallback otomatis Data URI terkompresi aman `<= 38.000` char via `sanitizeImageSource_()` & `isSafeImageSrc()`, batas file mentah 20 MB, pratinjau langsung + tombol hapus foto) serta penambahan menu **`Irawan Labs Admin > 3. Aktifkan Izin Upload Google Drive (Opsional HD)`** (`aktifkanIzinGoogleDrive()`) di `setup.gs`.
- `v1.2.0` (2026-12-01): Menambahkan menu **`Portfolio`** di Left Sidebar dengan tampilan 6 seksi gaya **Editorial Mustard-Black** (`#F5B727` & `#141414`, adaptif Terang/Gelap & 6 bahasa), 4 tab Safe Migration baru (`PortfolioProfil`, `PortfolioResume`, `PortfolioKarya`, `PortfolioTestimoni`), menu Sheets **`Irawan Labs Admin`**, sistem **Login Admin SHA-256 + salt** (`ScriptProperties` + token `CacheService` 2 jam), editor CRUD penuh di web (selalu mengedit master ID), serta **Upload Foto langsung ke Google Drive + Tempel URL**.
- `v1.1.2` (2026-11-30): Mengganti ikon generik medali sidebar kiri dengan **logo resmi 3D monogram "iL" Irawan Labs** (resolusi `200×200px` circle-safe 4,7 KB tertanam sebagai Base64 Data URI pada `Index.html`), sekaligus membersihkan duplikasi kunci `I18N` akibat auto-format editor dan ter-deploy otomatis melalui `clasp` auto-push watcher.
- `v1.1.1-clasp` (2026-11-30): Menghubungkan workspace lokal ke proyek Google Apps Script (`1PF5j9zeE6ZKO1t8TRRW0zd4UBKsapEAXA161IeViS7IbAQT_E17oEdnK`) via `clasp` (`appsheetsystem01@gmail.com`), menambahkan `.claspignore`, `appsscript.json`, skrip `auto-deploy.js` (Smart New/Manage Deployment + `--watch`), serta push & update deployment aktif ke versi `@4`.
- `v1.1.1` (2026-11-30): Audit dan penyempurnaan menyeluruh copywriting profesional B2B pada seluruh 6 bahasa (`Index.html`, `Code.gs`, `setup.gs`), penutupan 100% teks bocor (dropdown *endonym*, grafik Hero, tooltip/aria, error API, stempel waktu `WIB`/`GMT+7`), penghapusan klaim pajak `税込` di JA & sisa `H+1` di bahasa asing, serta pembaruan kunci cache ke `V3`.
- `v1.1.0` (2026-11-30): Perombakan desain penuh ke **Soft 3D Claymorphism** (Dashboard Shell + Left Sidebar + Mode Terang & Gelap tersimpan di `localStorage`) serta penambahan **6 Bahasa (`ID`, `EN`, `ZH-CN`, `JA`, `VI`, `KO`)** menggunakan kamus UI `I18N`, batch `LanguageApp.translate()`, cache 6 jam per bahasa, dan pesan WhatsApp multi-bahasa.
- `v1.0.0` (2026-11-30): Implementasi awal 3 berkas Google Apps Script (`setup.gs` Safe Migration 5 tab, `Code.gs` controller + CacheService 6 jam + `queryStudiKasus` + `saveEstimationLead` LockService `EST-YYYYMM-XXX`, dan `Index.html`).

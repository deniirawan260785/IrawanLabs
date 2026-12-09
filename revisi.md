# CATATAN PERUBAHAN & REVISI TERKINI (v2.16.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.16.0 (2026-12-09)
- **Penghapusan Bersih Semua Email:** Menghapus `#hero-icon-email`, `#pf-contact-email-link`/`#pf-contact-email`, `#qc-email`, `#ep-kontak-email`, kunci `qcEmailPh` di 6 bahasa `I18N` (`158` kunci), serta `kontak_email` dari `Code.gs` & `setup.gs` (`Beranda` `24` kunci aktif + `kontak_email: true` di `cleanupLegacyDatabaseItems()`).
- **Menu Karya 1 Baris + Muat Semua Sekaligus (Opsi B):** Memperbarui `pageLimit = 4` di [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) & `limit: 4` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) (`lg:grid-cols-4` tampil **1 baris awal / 4 karya**), serta mengonfigurasi klik `#btn-pf-load-more` agar sekali klik memuat semua sisa karya (`limit: 100`).

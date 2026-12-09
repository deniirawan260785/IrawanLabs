# CATATAN PERUBAHAN & REVISI TERKINI (v2.15.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.15.0 (2026-12-09)
- Perbaikan UI `#cek-harga` (*Estimasi Custom Web Apps*) pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html):
  1. **12 Ikon Modul Unik:** Menambahkan 6 ikon SVG vektor khusus (`barcode`, `gallery`, `camera`, `map`, `hosting`, `apk`) ke `MODULE_ICONS` plus `MODULE_ICON_ALIASES` & helper `resolveModuleIconSvg(mod)` yang otomatis mencocokkan nama/deskripsi modul saat `ikon_key` di Sheets masih kosong atau `'layers'`.
  2. **Teks Utuh Anti-Potong:** Menghapus `line-clamp-1`, `line-clamp-2`, dan `truncate` di `renderModulesList()` agar judul, deskripsi, dan info prasyarat modul tampil utuh 100%.
  3. **Fit 1 Layar Penuh Laptop:** Memadatkan `#cek-harga` (`space-y-1.5 lg:!py-2`, kontrol bar atas `p-2.5 sm:p-3`, input & tombol `!min-h-[32px]`, kartu `p-2 sm:p-2.5`, ikon `w-7 h-7`, teks `11.5px`/`10.5px`, `gap-1.5 sm:gap-2`) agar panel atas beserta seluruh 12 kartu (`3 × 4`) tampil penuh dalam 1 layar laptop.

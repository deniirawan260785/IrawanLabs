# CATATAN PERUBAHAN & REVISI TERKINI (v2.12.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.12.0 (2026-12-08)
1. **Penghapusan `disclaimer_harga`:**
   - Menghapus elemen `#summary-disclaimer` dan pembaruannya di `renderBrandAndHero()` pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html).
   - Menghapus `disclaimer_harga` dari `Beranda` `seedRows` (`26 -> 25` kunci) di [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs) serta menambahkan `disclaimer_harga: true` ke `cleanupLegacyDatabaseItems()`.
   - Menghapus pembacaan/terjemahan `disclaimer_harga` di `translateDatasetBatch_()` pada [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs).
2. **Baris Aksi `#cek-harga` (4 Kontrol Sejajar) + Validasi Mandatori:**
   - Mengganti disclaimer + `#input-client-identity` + tombol WhatsApp pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) menjadi 4 kontrol responsif sejajar: `Nama *` (`#input-client-name`, wajib), `Kontak / WhatsApp *` (`#input-client-contact`, wajib), `Fitur Opsional` (`#input-client-feature`), dan `#btn-whatsapp-cta` (`Diskusikan Estimasi Ini via WhatsApp`).
   - Memperbarui 6 bahasa `I18N` (`159` kunci per bahasa) dan fungsi `applyLanguage()` / `handleWhatsappCheckout()` (validasi mandatori + perbaikan pembacaan `res.waText || res.whatsappText` & `res.waUrl || res.whatsappUrl`).
3. **Skema 11 Kolom Tab `Riwayat Estimasi`:**
   - Mengganti `identitas_opsional` pada `COL_LEAD` ([Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs)) dan `Riwayat Estimasi` ([setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs)) menjadi kolom terpisah `7:nama`, `8:kontak_whatsapp` (format teks polos `@`), `9:fitur_opsional`, `10:status_prospek`, lengkap dengan migrasi aman `upgradeRiwayatEstimasiColumns_()` yang menjaga kolom `status_prospek` lama tetap utuh.

## Verifikasi Terakhir
- `vm.Script` pada `Code.gs`, `setup.gs`, dan seluruh `<script>` di `Index.html`: **LOLOS**.
- Zero backticks pada `Code.gs`, `setup.gs`, `Index.html`: **LOLOS**.
- DOM IDs: `196` ID unik, `0` duplikat, `0` missing `byId(...)`.
- `I18N`: `6` bahasa (`id`, `en`, `zh-CN`, `ja`, `vi`, `ko`) × `159` kunci identik.
- `Beranda` seedRows: `25` kunci (tanpa `disclaimer_harga`); `Riwayat Estimasi`: `11` kolom.

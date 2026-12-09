# CATATAN PERUBAHAN & REVISI TERKINI (v2.17.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.17.0 (2026-12-09)
- Pembaruan seksi `#kontak` pada [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html):
  1. Menghapus tombol `#btn-contact-direct-wa` (*Diskusikan via WhatsApp*), referensinya di `renderContactQuickLinks()`, serta kunci `contactDirectWa` (`157` kunci `I18N` × 6 bahasa).
  2. Menambahkan input wajib **`Kontak / WhatsApp *`** (`#qc-contact`, `required`) di samping `Nama Anda` (`#qc-name`) pada `#form-quick-contact` (`sm:grid-cols-2`), diperbarui di `applyLanguage()` (`clientContactPh`) serta divalidasi & dikirim dalam pesan WhatsApp pada `handleQuickContactSubmit()`.

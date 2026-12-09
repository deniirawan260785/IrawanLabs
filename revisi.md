# CATATAN PERUBAHAN & REVISI TERKINI (v2.14.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.14.0 (2026-12-08)
- Menerapkan **Smart WhatsApp (Pilihan 1A)** pada seluruh **5 titik WhatsApp** di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html) (`#beranda` `#hero-icon-wa`, `#cek-harga` `handleWhatsappCheckout()` & `#wa-direct-link`, serta `#kontak` `#btn-contact-direct-wa`, `#pf-contact-phone-link`, & `handleQuickContactSubmit()`):
  - **Mobile (HP):** Membuka langsung aplikasi WhatsApp via `whatsapp://send?...` tanpa membuka tab browser baru.
  - **Desktop (Laptop / PC):** Membuka langsung tab baru menuju `https://web.whatsapp.com/send?...` tanpa singgah di halaman perantara `wa.me`.
- Helper terpusat di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html): `isMobileDevice()`, `buildWhatsappAppUrl()`, `buildWhatsappWebUrl()`, `buildSmartWhatsappUrl()`, `applySmartWaAnchor()`, dan `openWhatsappSmart()`.

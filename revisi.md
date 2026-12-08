# CATATAN PERUBAHAN & REVISI TERKINI (v2.13.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.13.0 (2026-12-08)
- Menghilangkan `window.open(..., '_blank')` dan atribut `target="_blank" rel="noopener noreferrer"` pada seluruh **5 titik WhatsApp** (`#cek-harga` `handleWhatsappCheckout()` & `#wa-direct-link`, `#beranda` `#hero-icon-wa`, `#kontak` `#btn-contact-direct-wa`, `#pf-contact-phone-link`, & `handleQuickContactSubmit()`).
- Menambahkan `waAppUrl` (`whatsapp://send?...`) di `saveEstimationLead()` pada [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs) serta helper terpusat `getOwnerWaDigits()`, `buildWhatsappAppUrl()`, `buildWhatsappFallbackUrl()`, dan `openWhatsappDirect()` di [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html).
- Tombol `#wa-direct-link` pada kartu konfirmasi `#wa-confirmation-card` diarahkan ke `web.whatsapp.com/send?...` (desktop) / `wa.me/...` (mobile) tanpa tab baru sebagai fallback jika WhatsApp Desktop belum terpasang.

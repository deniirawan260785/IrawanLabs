# CATATAN PERUBAHAN & REVISI TERKINI (v2.15.0)

Status: **SELESAI & TERVERIFIKASI** (Clean Context siap untuk sesi berikutnya)

## Ringkasan Perubahan v2.15.0 (2026-12-08)
- Menambahkan pengiriman notifikasi otomatis ke WhatsApp owner saat klik tombol `#cek-harga` (`Diskusikan Estimasi Ini via WhatsApp`) via **CallMeBot Free WhatsApp API**:
  - [Code.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Code.gs): menambahkan `CALLMEBOT_APIKEY_PROP` (`'IRAWAN_CALLMEBOT_APIKEY'`) dan `sendCallMeBotOwnerAlert_(nomorWa, messageText)` yang dipanggil *non-blocking* oleh `saveEstimationLead()` dengan format teks Bahasa Indonesia (`ownerWaText`), mengembalikan `waAutoSent` & `waNotifyStatus`.
  - [setup.gs](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/setup.gs): menambahkan menu **`Irawan Labs Admin > 7. Atur API Key WhatsApp CallMeBot (Notif Owner)`** (`promptSetCallMeBotApiKey_()`) & `setupCallMeBotApiKey(apiKey)` untuk menyimpan API Key aman di `ScriptProperties` sekaligus menguji kirim & otorisasi `UrlFetchApp`.
  - [Index.html](file:///c:/Users/lenovo/.gemini/antigravity-ide/Project/Irawan%20Labs/Index.html): menghapus pembukaan tab/app WhatsApp (`openWhatsappSmart`) dan tombol `#wa-direct-link` / kunci `waOpenNow` pada `#cek-harga`, mempertahankan `#wa-confirmation-card` + tombol `Salin Pesan`, serta memperbarui teks konfirmasi di 6 bahasa `I18N` (`158 × 6` kunci). Seksi `#beranda` dan `#kontak` dibiarkan tetap sesuai `v2.14.0`.

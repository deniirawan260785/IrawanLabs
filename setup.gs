/**
 * ============================================================================
 * IRAWAN LABS — SETUP & SAFE MIGRATION DATABASE GOOGLE SHEETS (setup.gs)
 * ============================================================================
 * Cara Penggunaan:
 * 1. Tempelkan Code.gs, setup.gs, dan Index.html pada proyek Google Apps Script
 *    yang terikat (bound) dengan Google Sheets Anda.
 * 2. Pilih fungsi setupDatabase di toolbar editor Apps Script lalu klik Run.
 * 3. Script ini bersifat IDEMPOTEN & NON-DESTRUKTIF (Safe Migration):
 *    - Tidak pernah menghapus atau membersihkan tab yang sudah ada.
 *    - Menambahkan header kolom baru di posisi paling kanan tanpa menggeser data lama.
 *    - Hanya mengisi data contoh awal jika tab benar-benar baru / masih kosong.
 *    - Nama seluruh tab bebas karakter underscore (_) sesuai standar arsitektur.
 *
 * Catatan: Konstanta SHEET_NAMES & CACHE_KEY_MAIN didefinisikan di Code.gs
 * (satu ruang lingkup global pada Google Apps Script).
 */

/**
 * Menambahkan menu praktis di Google Sheets agar admin mudah menjalankan
 * inisialisasi database, pengaturan password login, dan pembersihan cache
 * tanpa perlu menulis password di dalam kode sumber.
 */
function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('Irawan Labs Admin')
      .addItem('1. Inisialisasi / Migrasi Aman Database', 'setupDatabase')
      .addItem('2. Atur Username & Password Admin Portfolio', 'promptSetAdminCredentials_')
      .addItem('3. Aktifkan Izin Upload Google Drive (Opsional HD)', 'aktifkanIzinGoogleDrive')
      .addSeparator()
      .addItem('4. Bersihkan Cache 6 Bahasa', 'clearAppCache')
      .addItem('5. Bersihkan Tab & Data Usang (Konfirmasi)', 'cleanupLegacyDatabaseItems')
      .addItem('6. Migrasi & Gabung Nama Tab Sesuai Menu Web (Aman)', 'migrateTabsToWebMenuNames')
      .addSeparator()
      .addItem('7. Atur API Key WhatsApp CallMeBot (Notif Owner)', 'promptSetCallMeBotApiKey_')
      .addToUi();
  } catch (e) {
    // Abaikan jika dijalankan di luar konteks UI Google Sheets
  }
}

/**
 * Memicu persetujuan izin Google Drive secara langsung (tanpa try/catch yang menyembunyikan error)
 * agar unggahan foto HD dapat disimpan langsung ke folder Drive IrawanLabsPortfolioMedia.
 */
function aktifkanIzinGoogleDrive() {
  var folderInfo = ensurePortfolioMediaFolder_();
  Logger.log('Izin Google Drive aktif. Folder media: ' + folderInfo.name + ' (' + folderInfo.id + ')');
  try {
    SpreadsheetApp.getUi().alert(
      'Izin Google Drive Aktif!\n\nFolder media "' + folderInfo.name + '" siap digunakan untuk menyimpan foto HD dari Laptop & HP.'
    );
  } catch (e) {
    // Dijalankan dari editor Apps Script
  }
  return { ok: true, folderId: folderInfo.id, folderName: folderInfo.name };
}

/**
 * Dialog aman dari menu Google Sheets untuk menyetel username & password admin
 * ke ScriptProperties (SHA-256 + salt acak, tidak pernah disimpan dalam teks biasa).
 */
function promptSetAdminCredentials_() {
  var ui = SpreadsheetApp.getUi();
  var userResp = ui.prompt(
    'Pengaturan Login Admin Portfolio',
    'Masukkan Username Admin (minimal 3 karakter):',
    ui.ButtonSet.OK_CANCEL
  );
  if (userResp.getSelectedButton() !== ui.Button.OK) return;
  var username = String(userResp.getResponseText() || '').trim();
  if (username.length < 3) {
    ui.alert('Username minimal 3 karakter.');
    return;
  }

  var passResp = ui.prompt(
    'Pengaturan Password Admin Portfolio',
    'Masukkan Password Admin untuk "' + username + '" (minimal 6 karakter):',
    ui.ButtonSet.OK_CANCEL
  );
  if (passResp.getSelectedButton() !== ui.Button.OK) return;
  var password = String(passResp.getResponseText() || '');
  if (password.length < 6) {
    ui.alert('Password minimal 6 karakter.');
    return;
  }

  var res = setupAdminAccount(username, password);
  ui.alert(res.ok ? 'Berhasil! ' + res.message : 'Gagal: ' + res.message);
}

/**
 * Menyimpan kredensial admin secara aman ke ScriptProperties dalam bentuk hash SHA-256 + salt.
 * Dapat dipanggil lewat menu Sheets (promptSetAdminCredentials_) atau sekali jalan dari editor.
 *
 * @param {string} username Username login admin (min 3 karakter).
 * @param {string} password Password login admin (min 6 karakter).
 */
function setupAdminAccount(username, password) {
  var cleanUser = String(username || '').trim();
  var cleanPass = String(password || '');

  if (cleanUser.length < 3) {
    throw new Error('Username admin minimal 3 karakter.');
  }
  if (cleanPass.length < 6) {
    throw new Error('Password admin minimal 6 karakter.');
  }

  var salt = Utilities.getUuid();
  var hashHex = computeSha256Hex_(salt + ':' + cleanPass);
  var props = PropertiesService.getScriptProperties();

  props.setProperties({
    ADMIN_USERNAME: cleanUser,
    ADMIN_PASSWORD_SALT: salt,
    ADMIN_PASSWORD_HASH: hashHex
  });

  Logger.log('Akun admin Portfolio berhasil disimpan aman ke ScriptProperties untuk user: ' + cleanUser);
  return {
    ok: true,
    username: cleanUser,
    message: 'Kredensial admin "' + cleanUser + '" tersimpan aman (SHA-256 + salt).'
  };
}

/**
 * Dialog menu Google Sheets untuk menyetel & mengetes API Key CallMeBot WhatsApp Owner.
 */
function promptSetCallMeBotApiKey_() {
  var ui = SpreadsheetApp.getUi();
  var resp = ui.prompt(
    'Atur API Key WhatsApp CallMeBot (Notif Owner)',
    'Langkah aktivasi:\n' +
    '1. Simpan kontak bot CallMeBot (lihat nomor aktif di callmebot.com) di HP WhatsApp Owner.\n' +
    '2. Kirim chat: I allow callmebot to send me messages\n' +
    '3. Masukkan kode apikey balasan dari CallMeBot di bawah ini:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  var res = setupCallMeBotApiKey(resp.getResponseText());
  ui.alert(res.message);
}

/**
 * Menyimpan API Key CallMeBot ke ScriptProperties dan mengirim tes notif ke WA Owner
 * sekaligus memicu persetujuan izin External Request (UrlFetchApp).
 */
function setupCallMeBotApiKey(apiKey) {
  var cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    return { ok: false, message: 'API Key CallMeBot tidak boleh kosong.' };
  }
  PropertiesService.getScriptProperties().setProperty(CALLMEBOT_APIKEY_PROP, cleanKey);

  var ownerWa = '6281234567890';
  try {
    var ds = loadBaseDataset_();
    if (ds && ds.pengaturan) {
      ownerWa = normalizeWhatsAppNumber_(ds.pengaturan.kontak_telepon || ds.pengaturan.nomor_wa || '');
    }
  } catch (e) {}

  var testMsg = '[TES Irawan Labs] Koneksi notifikasi pesanan otomatis via CallMeBot ke WA Owner (+' + ownerWa + ') berhasil diaktifkan.';
  var sendRes = sendCallMeBotOwnerAlert_(ownerWa, testMsg);
  if (sendRes && sendRes.ok) {
    return {
      ok: true,
      message: 'API Key CallMeBot tersimpan & pesan tes berhasil dikirim ke +' + ownerWa + '.'
    };
  }
  return {
    ok: true,
    warning: true,
    message: 'API Key tersimpan, namun tes kirim gagal (' + (sendRes && sendRes.detail ? sendRes.detail : 'cek nomor kontak & apikey') + ').'
  };
}

/**
 * Helper SHA-256 hex untuk hashing password di sisi server.
 */
function computeSha256Hex_(rawText) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(rawText || ''),
    Utilities.Charset.UTF_8
  );
  var hex = [];
  for (var i = 0; i < digest.length; i++) {
    var b = (digest[i] < 0 ? digest[i] + 256 : digest[i]).toString(16);
    hex.push(b.length === 1 ? '0' + b : b);
  }
  return hex.join('');
}

/**
 * Titik masuk utama untuk inisialisasi & migrasi aman seluruh tab Google Sheets.
 * Aman dijalankan berulang kali kapan saja.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'Spreadsheet aktif tidak ditemukan. Pastikan proyek Apps Script ini dibuat melalui Ekstensi > Apps Script dari dalam Google Sheets.'
    );
  }

  var schemas = getDatabaseSchemas_();
  var summary = [];

  for (var i = 0; i < schemas.length; i++) {
    var schema = schemas[i];
    var result = migrateSheetSafely_(ss, schema);
    summary.push(result);
  }

  // Pastikan folder media Portfolio di Google Drive siap (sekaligus memicu izin DriveApp saat setup)
  if (typeof ensurePortfolioMediaFolder_ === 'function') {
    try {
      var folderInfo = ensurePortfolioMediaFolder_();
      summary.push('Folder Media Drive: ' + folderInfo.name + ' (' + folderInfo.id + ')');
    } catch (driveErr) {
      summary.push('Folder Media Drive ditunda: ' + driveErr.message);
    }
  }

  // Bersihkan cache server agar data baru langsung terbaca oleh Web App
  if (typeof clearAppCache === 'function') {
    clearAppCache();
  }

  Logger.log('=== LAPORAN SAFE MIGRATION IRAWAN LABS ===');
  for (var j = 0; j < summary.length; j++) {
    Logger.log(summary[j]);
  }

  try {
    if (typeof ss.toast === 'function') {
      ss.toast('Migrasi aman selesai: ' + schemas.length + ' tab siap & cache 6 bahasa dibersihkan.', 'Irawan Labs Admin', 6);
    }
  } catch (toastErr) {}

  return summary;
}

/**
 * Menghapus tab usang (PaketPreset, PortfolioResume, PortfolioSkill) serta
 * baris kunci Tentang/Layanan pada PortfolioProfil dari Google Sheets dengan
 * konfirmasi eksplisit admin, lalu membersihkan cache 6 bahasa.
 */
function cleanupLegacyDatabaseItems() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan.');
  }

  var obsoleteSheets = ['PaketPreset', 'PortfolioResume', 'PortfolioSkill'];
  var obsoleteProfilKeys = {
    about_judul: true,
    about_deskripsi: true,
    lokasi: true,
    layanan1_judul: true,
    layanan1_desc: true,
    layanan1_ikon: true,
    layanan2_judul: true,
    layanan2_desc: true,
    layanan2_ikon: true,
    layanan3_judul: true,
    layanan3_desc: true,
    layanan3_ikon: true,
    nomor_wa: true,
    subheadline_hero: true,
    tagline_kecil: true,
    kontak_penutup: true,
    disclaimer_harga: true
  };

  try {
    var ui = SpreadsheetApp.getUi();
    var confirm = ui.alert(
      'Konfirmasi Bersihkan Data Usang',
      'Hapus tab usang (PaketPreset, PortfolioResume, PortfolioSkill jika ada) serta baris duplikat/usang di tab Beranda (nomor_wa, subheadline_hero, tagline_kecil, kontak_penutup, disclaimer_harga, About/Layanan) sekarang?',
      ui.ButtonSet.YES_NO
    );
    if (confirm !== ui.Button.YES) {
      return { ok: false, removed: false, message: 'Dibatalkan oleh pengguna.' };
    }
  } catch (uiErr) {
    // Jika dipanggil langsung dari Apps Script editor tanpa UI prompt
  }

  var removedTabs = [];
  for (var i = 0; i < obsoleteSheets.length; i++) {
    var s = ss.getSheetByName(obsoleteSheets[i]);
    if (s && ss.getSheets().length > 1) {
      ss.deleteSheet(s);
      removedTabs.push(obsoleteSheets[i]);
    }
  }

  var removedKeys = 0;
  var profilSheet = ss.getSheetByName('Beranda') || ss.getSheetByName('PortfolioProfil');
  if (profilSheet && profilSheet.getLastRow() > 1) {
    var lastRow = profilSheet.getLastRow();
    var keyVals = profilSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var r = keyVals.length - 1; r >= 0; r--) {
      var k = String(keyVals[r][0] || '').trim();
      if (obsoleteProfilKeys[k]) {
        profilSheet.deleteRow(r + 2);
        removedKeys++;
      }
    }
  }

  if (typeof clearAppCache === 'function') {
    clearAppCache();
  }

  var msg = 'Selesai! Tab dihapus: ' + (removedTabs.length ? removedTabs.join(', ') : '-') +
    ' | Baris profil usang dihapus: ' + removedKeys + ' | Cache 6 bahasa dibersihkan.';
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {}
  return { ok: true, removedTabs: removedTabs, removedKeys: removedKeys, message: msg };
}

/**
 * Mengubah nama tab Google Sheets lama agar sama dengan Menu Web (7 tab)
 * sekaligus menggabungkan isi tab Pengaturan ke dalam tab Beranda tanpa menghapus data.
 */
function migrateTabsToWebMenuNames() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan.');
  }

  try {
    var ui = SpreadsheetApp.getUi();
    var confirmResp = ui.alert(
      'Konfirmasi Penyeragaman Nama Tab',
      'Ubah nama tab lama (PortfolioProfil -> Beranda, Modul -> Estimasi Custom Web Apps, StudiKasus -> Studi Kasus, PortfolioProses -> Proses, PortfolioKarya -> Karya, PortfolioTestimoni -> Testimoni, RiwayatEstimasi -> Riwayat Estimasi) serta gabungkan isi Pengaturan ke Beranda tanpa menghilangkan data?',
      ui.ButtonSet.YES_NO
    );
    if (confirmResp !== ui.Button.YES) {
      return { ok: false, cancelled: true };
    }
  } catch (uiErr) {}

  var renamePairs = [
    ['PortfolioProfil', 'Beranda'],
    ['Modul', 'Estimasi Custom Web Apps'],
    ['StudiKasus', 'Studi Kasus'],
    ['PortfolioProses', 'Proses'],
    ['PortfolioKarya', 'Karya'],
    ['PortfolioTestimoni', 'Testimoni'],
    ['RiwayatEstimasi', 'Riwayat Estimasi']
  ];

  var renamed = [];
  var skipped = [];
  for (var i = 0; i < renamePairs.length; i++) {
    var oldName = renamePairs[i][0];
    var newName = renamePairs[i][1];
    var oldSheet = ss.getSheetByName(oldName);
    if (!oldSheet) continue;
    if (ss.getSheetByName(newName)) {
      skipped.push(oldName + ' (tab ' + newName + ' sudah ada)');
      continue;
    }
    oldSheet.setName(newName);
    renamed.push(oldName + ' -> ' + newName);
  }

  // Gabungkan isi Pengaturan ke dalam Beranda
  var mergedCount = 0;
  var deletedPengaturan = false;
  var settingSheet = ss.getSheetByName('Pengaturan');
  var berandaSheet = ss.getSheetByName('Beranda');

  if (settingSheet && !berandaSheet) {
    settingSheet.setName('Beranda');
    renamed.push('Pengaturan -> Beranda');
    berandaSheet = settingSheet;
    settingSheet = null;
  }

  if (settingSheet && berandaSheet) {
    if (berandaSheet.getLastRow() === 0) {
      berandaSheet.getRange(1, 1, 1, 3).setValues([['kunci', 'nilai', 'keterangan']]);
    }
    var existingMap = {};
    var bLast = berandaSheet.getLastRow();
    if (bLast > 1) {
      var bKeys = berandaSheet.getRange(2, 1, bLast - 1, 1).getValues();
      for (var b = 0; b < bKeys.length; b++) {
        var bk = String(bKeys[b][0] || '').trim();
        if (bk) existingMap[bk] = true;
      }
    }

    var sLast = settingSheet.getLastRow();
    if (sLast > 1) {
      var sVals = settingSheet.getRange(2, 1, sLast - 1, 3).getValues();
      var sDisp = settingSheet.getRange(2, 1, sLast - 1, 3).getDisplayValues();
      for (var r = 0; r < sVals.length; r++) {
        var key = String(sVals[r][0] || '').trim();
        if (!key || existingMap[key]) continue;
        var dispVal = String(sDisp[r][1] || '');
        var rawVal = sVals[r][1];
        var valToWrite = (dispVal.indexOf('%') !== -1 || /^\s*[+0]/.test(dispVal)) ? dispVal : rawVal;
        var nextRow = berandaSheet.getLastRow() + 1;
        var cellVal = berandaSheet.getRange(nextRow, 2);
        if (typeof valToWrite === 'string' && (valToWrite.indexOf('%') !== -1 || /^\s*[+0]/.test(valToWrite))) {
          cellVal.setNumberFormat('@');
        }
        berandaSheet.getRange(nextRow, 1, 1, 3).setValues([[key, valToWrite, sVals[r][2] || '']]);
        existingMap[key] = true;
        mergedCount++;
      }
    }

    if (ss.getSheets().length > 1) {
      ss.deleteSheet(settingSheet);
      deletedPengaturan = true;
    }
  }

  if (typeof clearAppCache === 'function') {
    clearAppCache();
  }

  var summaryMsg =
    'Migrasi Nama Tab Selesai!\n' +
    '- Diubah nama: ' + (renamed.length ? renamed.join(', ') : 'sudah sesuai') + '\n' +
    '- Kunci Pengaturan digabung ke Beranda: ' + mergedCount + (deletedPengaturan ? ' (tab Pengaturan dihapus)' : '') +
    (skipped.length ? ('\n- Dilewati: ' + skipped.join(', ')) : '') +
    '\n- Cache 6 bahasa dibersihkan.';

  try {
    SpreadsheetApp.getUi().alert(summaryMsg);
  } catch (e) {}

  return { ok: true, renamed: renamed, mergedCount: mergedCount, deletedPengaturan: deletedPengaturan, skipped: skipped };
}

/**
 * Definisi skema 7 tab Google Sheets (sesuai penamaan Menu Web, gabungan Pengaturan ke Beranda)
 * beserta data contoh awal yang realistis.
 */
function getDatabaseSchemas_() {
  return [
    {
      name: 'Estimasi Custom Web Apps',
      legacyNames: ['Modul'],
      headers: [
        'id',
        'nama_modul',
        'harga_dasar',
        'deskripsi_singkat',
        'hari_kerja',
        'wajib',
        'butuh_modul_id',
        'ikon_key'
      ],
      columnWidths: [90, 290, 130, 360, 100, 80, 130, 100],
      currencyColumns: [3], // Kolom C (1-based)
      seedRows: [
        [
          'MOD-01',
          'Form Input & Validasi Mobile',
          200000,
          'Fondasi sistem input melalui perangkat seluler dengan validasi format otomatis agar data tertata rapi, anti-duplikasi, dan bebas kerusakan rumus.',
          2,
          true,
          '',
          'form'
        ],
        [
          'MOD-02',
          'Multi-Level Role Access (Operator, Supervisor, Owner)',
          150000,
          'Pembagian hak akses tim sesuai jabatan: operator melakukan input, supervisor memverifikasi data, dan manajemen memantau secara menyeluruh.',
          1,
          false,
          '',
          'roles'
        ],
        [
          'MOD-03',
          'Dashboard Monitoring & Rekap Real-Time',
          175000,
          'Ringkasan kinerja operasional harian, persediaan, dan omzet yang terhitung otomatis secara real-time tanpa rekapitulasi manual.',
          1,
          false,
          '',
          'dashboard'
        ],
        [
          'MOD-04',
          'Otomasi Generator Dokumen / Slip / Surat Jalan PDF',
          150000,
          'Pembuatan dan pengunduhan surat jalan, faktur, nota, atau laporan operasional dalam format PDF profesional dengan satu klik.',
          1,
          false,
          'MOD-01',
          'pdf'
        ],
        [
          'MOD-05',
          'Fitur Approval & Log Audit Insiden Lapangan',
          150000,
          'Alur persetujuan berjenjang yang dilengkapi stempel waktu, identitas petugas, dan riwayat perubahan data yang transparan.',
          1,
          false,
          'MOD-01',
          'audit'
        ],
        [
          'MOD-06',
          'Notifikasi Otomatis Terintegrasi (WhatsApp API / Webhook)',
          175000,
          'Pengiriman pengingat tagihan, laporan harian, dan peringatan batas minimum persediaan secara otomatis melalui WhatsApp atau Webhook.',
          1,
          false,
          '',
          'whatsapp'
        ]
      ]
    },
    {
      name: 'Studi Kasus',
      legacyNames: ['StudiKasus'],
      headers: [
        'sektor',
        'masalah_lama',
        'solusi_sistem',
        'metrik_hasil',
        'kategori',
        'label_nda'
      ],
      columnWidths: [260, 340, 340, 260, 120, 240],
      currencyColumns: [],
      seedRows: [
        [
          'Penyedia Layanan Logistik & Kargo Nasional',
          'Rekapitulasi surat jalan manual via spreadsheet memakan waktu hingga 4 jam per hari; rumus sering tertimpa saat pergantian shift sehingga pengiriman tertunda.',
          'Formulir web seluler dengan validasi input otomatis, rekapitulasi instan satu klik, serta konversi otomatis ke surat jalan PDF siap cetak.',
          'Kesalahan input turun hingga 0% dan waktu rekapitulasi berkurang 90%.',
          'Logistik',
          'Dilindungi NDA 100% • Identitas Klien Disamarkan'
        ],
        [
          'Operator Gudang & Inventori Konsinyasi',
          'Selisih stok fisik mingguan berulang akibat konflik penyuntingan bersamaan oleh banyak pengguna pada satu berkas spreadsheet.',
          'Sistem akses berbasis peran: operator mencatat barang, supervisor memverifikasi stok, dan manajemen memantau dashboard secara real-time.',
          'Selisih stok ditekan hingga di bawah 0,1% dengan riwayat audit tercatat otomatis.',
          'Gudang',
          'Dilindungi NDA 100% • Identitas Klien Disamarkan'
        ],
        [
          'Manajemen Properti Kos & Hunian Sewa (50+ Unit)',
          'Penagihan sewa bulanan tidak terpusat karena tersebar di percakapan WhatsApp; pencatatan bukti transfer rawan duplikasi atau terlewat.',
          'Dashboard tagihan terpusat dengan pengingat jatuh tempo otomatis dan pemantauan status pembayaran per unit secara real-time.',
          'Tingkat keterlambatan pembayaran turun 75% dan rekonsiliasi kas tuntas dalam 15 menit.',
          'Properti',
          'Dilindungi NDA 100% • Identitas Klien Disamarkan'
        ]
      ]
    },
    {
      name: 'Riwayat Estimasi',
      legacyNames: ['RiwayatEstimasi'],
      headers: [
        'id_estimasi',
        'waktu_simulasi',
        'paket_preset',
        'daftar_modul',
        'jumlah_modul',
        'total_biaya',
        'estimasi_hari',
        'nama',
        'kontak_whatsapp',
        'fitur_opsional',
        'status_prospek'
      ],
      columnWidths: [145, 165, 190, 380, 110, 130, 115, 170, 170, 220, 120],
      currencyColumns: [6], // Kolom F (1-based)
      seedRows: [] // Sengaja dikosongkan agar hanya berisi data prospek riil
    },
    {
      name: 'Beranda',
      legacyNames: ['PortfolioProfil', 'Pengaturan'],
      headers: [
        'kunci',
        'nilai',
        'keterangan'
      ],
      columnWidths: [200, 420, 340],
      currencyColumns: [],
      seedRows: [
        ['sapaan', 'HALO!', 'Teks sapaan pembuka di Hero Beranda.'],
        ['nama_lengkap', 'Deni Irawan', 'Nama lengkap yang tampil di Hero Beranda & label Admin.'],
        ['jabatan', 'PENGEMBANG APLIKASI WEB OPERASIONAL & ARSITEK SISTEM', 'Peran profesional di badge atas Hero Beranda.'],
        ['headline_hero', 'Gantikan Spreadsheet Rawan Rusak dengan Aplikasi Web Operasional 100% Sesuai SOP Anda', 'Judul utama (headline) pada Hero Beranda.'],
        ['bio_singkat', 'Membantu pemilik bisnis dan tim operasional beralih dari spreadsheet manual yang rentan salah ke aplikasi web kustom yang cepat, aman, dan 100% sesuai SOP internal.', 'Paragraf penjelasan singkat pada Hero Beranda.'],
        ['foto_profil_url', '', 'URL foto profil atau hasil upload Google Drive (kosong = tampilkan monogram resmi).'],
        ['badge_kode', 'Clean Code • Scalable Solutions • 100% Sesuai SOP', 'Lencana keunggulan di bawah foto profil Hero.'],
        ['ketersediaan', 'Terbuka untuk Proyek Baru', 'Status ketersediaan proyek pada bagian Kontak.'],
        ['stat1_angka', '5+', 'Angka pencapaian statistik 1.'],
        ['stat1_label', 'TAHUN PENGALAMAN', 'Label statistik 1.'],
        ['stat2_angka', '60+', 'Angka pencapaian statistik 2.'],
        ['stat2_label', 'SISTEM SELESAI', 'Label statistik 2.'],
        ['stat3_angka', '45+', 'Angka pencapaian statistik 3.'],
        ['stat3_label', 'KLIEN PUAS', 'Label statistik 3.'],
        ['stat4_angka', '99%', 'Angka pencapaian statistik 4.'],
        ['stat4_label', 'TEPAT WAKTU SLA', 'Label statistik 4.'],
        ['kontak_intro', 'Tertarik mendiskusikan sistem operasional untuk bisnis Anda? Hubungi saya langsung melalui saluran di bawah ini.', 'Teks pembuka bagian Kontak.'],
        ['kontak_email', 'irawanlabs@example.com', 'Alamat email kontak profesional.'],
        ['kontak_telepon', '+62 812-3456-7890', 'Nomor telepon & WhatsApp utama (dipakai di Kontak dan Checkout Estimasi).'],
        ['kontak_website', 'irawanlabs.vercel.app', 'Tautan website atau profil bisnis.'],
        ['nama_brand', 'Irawan Labs', 'Nama brand utama yang tampil pada Header, Footer, dan pesan WhatsApp.'],
        ['sla_min_hari', '2', 'Batas minimal estimasi durasi pengerjaan (hari kerja).'],
        ['sla_maks_hari', '5', 'Batas maksimal estimasi durasi pengerjaan paralel agar selaras dengan SLA (dapat diedit Admin).'],
        ['harga_maksimal', '1000000', 'Batas maksimal total estimasi harga Custom Web Apps dalam Rupiah (dapat diedit Admin).'],
        ['garansi_bulan', '3', 'Durasi garansi perbaikan bug dalam bulan.']
      ]
    },
    {
      name: 'Karya',
      legacyNames: ['PortfolioKarya'],
      headers: [
        'id',
        'judul',
        'kategori',
        'gambar_url',
        'deskripsi',
        'tautan_demo',
        'tahun',
        'urutan',
        'video_url'
      ],
      columnWidths: [145, 250, 140, 260, 340, 220, 80, 80, 260],
      currencyColumns: [],
      seedRows: [
        [
          'PRJ-202612-001',
          'Sistem Surat Jalan & Rekap Kargo PDF',
          'Web Apps',
          '',
          'Aplikasi input surat jalan seluler dengan validasi nomor resi otomatis dan konversi PDF satu klik untuk tim operasional shift malam.',
          '',
          '2026',
          1,
          ''
        ],
        [
          'PRJ-202612-002',
          'Dashboard Kontrol Stok & Audit Gudang',
          'Dashboard',
          '',
          'Pemantauan arus masuk-keluar barang berbasis peran (Operator, Supervisor, Owner) lengkap dengan log audit anti-selisih.',
          '',
          '2026',
          2,
          ''
        ],
        [
          'PRJ-202612-003',
          'Otomasi Tagihan & Pengingat Sewa Properti',
          'Otomasi',
          '',
          'Manajemen 50+ unit hunian sewa dengan pengingat WhatsApp otomatis dan rekonsiliasi pembayaran real-time.',
          '',
          '2025',
          3,
          ''
        ],
        [
          'PRJ-202612-004',
          'Aplikasi Kasir & Laporan Omzet UMKM',
          'Web Apps',
          '',
          'Pencatatan transaksi cepat dari perangkat seluler dengan cetak struk PDF instan dan ringkasan laba harian otomatis.',
          '',
          '2025',
          4,
          ''
        ]
      ]
    },
    {
      name: 'Testimoni',
      legacyNames: ['PortfolioTestimoni'],
      headers: [
        'id',
        'nama',
        'jabatan',
        'kutipan',
        'rating',
        'foto_url',
        'urutan'
      ],
      columnWidths: [145, 190, 210, 360, 80, 240, 80],
      currencyColumns: [],
      seedRows: [
        [
          'TST-202612-001',
          'Hendra Wijaya',
          'Manajer Operasional • Kargo Nasional',
          'Rekap surat jalan yang sebelumnya memakan waktu 4 jam kini selesai dalam hitungan menit tanpa rumus rusak lagi.',
          5,
          '',
          1
        ],
        [
          'TST-202612-002',
          'Siti Rahmawati',
          'Kepala Gudang • Distribusi Konsinyasi',
          'Pembagian akses operator dan supervisor membuat selisih stok mingguan turun drastis hingga hampir nol.',
          5,
          '',
          2
        ],
        [
          'TST-202612-003',
          'Agus Santoso',
          'Pemilik • Hunian Sewa 60 Unit',
          'Tidak ada lagi bukti transfer terlewat di chat WhatsApp. Semua tagihan kamar terpantau jelas dari satu layar.',
          5,
          '',
          3
        ],
        [
          'TST-202612-004',
          'Rina Kusuma',
          'Direktur • Ritel & Grosir Mandiri',
          'Biaya sekali bayar tanpa langganan bulanan per staf sangat membantu efisiensi anggaran operasional kami.',
          5,
          '',
          4
        ]
      ]
    },
    {
      name: 'Proses',
      legacyNames: ['PortfolioProses'],
      headers: [
        'id',
        'nomor',
        'judul',
        'deskripsi',
        'ikon_key',
        'urutan'
      ],
      columnWidths: [145, 80, 180, 360, 110, 80],
      currencyColumns: [],
      seedRows: [
        [
          'PRC-202612-001',
          '01',
          'Discover',
          'Memahami alur kerja SOP, kendala spreadsheet lama, dan target efisiensi bisnis Anda.',
          'search',
          1
        ],
        [
          'PRC-202612-002',
          '02',
          'Plan',
          'Menyusun arsitektur database Google Sheets, hak akses peran, serta estimasi SLA yang transparan.',
          'clipboard',
          2
        ],
        [
          'PRC-202612-003',
          '03',
          'Design',
          'Merancang antarmuka web modern yang intuitif, rapi di perangkat seluler, dan minim kesalahan input.',
          'pen',
          3
        ],
        [
          'PRC-202612-004',
          '04',
          'Develop',
          'Membangun kode aplikasi bersih, kalkulasi anti-selisih, PDF instan, serta integrasi notifikasi WhatsApp.',
          'code',
          4
        ],
        [
          'PRC-202612-005',
          '05',
          'Test',
          'Uji coba menyeluruh bersama tim Anda untuk memastikan kecepatan, keamanan, dan kesesuaian SOP.',
          'shield',
          5
        ],
        [
          'PRC-202612-006',
          '06',
          'Deploy',
          'Serah terima penuh 100% kepemilikan aset, pelatihan singkat tim, dan dukungan garansi perbaikan bug.',
          'rocket',
          6
        ]
      ]
    }
  ];
}

/**
 * Migrasi aman untuk satu tab Google Sheets (idempoten & non-destruktif).
 */
function migrateSheetSafely_(ss, schema) {
  var sheet = ss.getSheetByName(schema.name);
  if (!sheet && Array.isArray(schema.legacyNames)) {
    for (var l = 0; l < schema.legacyNames.length; l++) {
      var legacySheet = ss.getSheetByName(schema.legacyNames[l]);
      if (legacySheet) {
        sheet = legacySheet;
        break;
      }
    }
  }
  var isNewSheet = false;

  if (!sheet) {
    sheet = ss.insertSheet(schema.name);
    isNewSheet = true;
  }

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var addedHeaders = [];

  if (lastRow === 0 || lastCol === 0) {
    // Sheet benar-benar kosong: tulis seluruh header di baris 1
    sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
    addedHeaders = schema.headers.slice();
    styleHeaderRow_(sheet, schema.headers.length, schema.columnWidths);
  } else {
    if (schema.name === 'Riwayat Estimasi' && typeof upgradeRiwayatEstimasiColumns_ === 'function') {
      if (upgradeRiwayatEstimasiColumns_(sheet)) {
        addedHeaders = ['nama', 'kontak_whatsapp', 'fitur_opsional'];
        lastCol = sheet.getLastColumn();
        styleHeaderRow_(sheet, schema.headers.length, schema.columnWidths);
      }
    }
    // Sheet sudah memiliki header: cek apakah ada kolom baru yang perlu ditambahkan di sebelah kanan
    var existingHeadersRaw = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var existingHeaderCount = existingHeadersRaw.length;

    if (existingHeaderCount < schema.headers.length) {
      var missingHeaders = schema.headers.slice(existingHeaderCount);
      sheet
        .getRange(1, existingHeaderCount + 1, 1, missingHeaders.length)
        .setValues([missingHeaders]);
      addedHeaders = missingHeaders;
      styleHeaderRow_(sheet, schema.headers.length, schema.columnWidths);
    }
  }

  // Isi data contoh awal HANYA jika tidak ada baris data (lastRow <= 1)
  var seededCount = 0;
  var currentLastRow = sheet.getLastRow();
  if (currentLastRow <= 1 && schema.seedRows && schema.seedRows.length > 0) {
    sheet
      .getRange(2, 1, schema.seedRows.length, schema.headers.length)
      .setValues(schema.seedRows);
    seededCount = schema.seedRows.length;

    // Terapkan format mata uang Rupiah pada kolom nominal
    if (schema.currencyColumns && schema.currencyColumns.length > 0) {
      for (var c = 0; c < schema.currencyColumns.length; c++) {
        sheet
          .getRange(2, schema.currencyColumns[c], seededCount, 1)
          .setNumberFormat('"Rp"#,##0');
      }
    }
  }

  // Khusus tab key-value (Beranda): sinkronkan kunci baru tanpa menimpa editan admin
  if ((schema.name === 'Beranda' || sheet.getName() === 'PortfolioProfil') && !isNewSheet && currentLastRow > 1) {
    seededCount += syncMissingSettingsSafely_(sheet, schema.seedRows);
  }

  return (
    'Tab [' +
    schema.name +
    ']: ' +
    (isNewSheet ? 'Baru dibuat' : 'Sudah ada (aman)') +
    ' | Kolom ditambahkan: ' +
    addedHeaders.length +
    ' | Baris awal diisi: ' +
    seededCount
  );
}

/**
 * Menambahkan baris pengaturan baru jika ada kunci konfigurasi baru di versi mendatang,
 * tanpa pernah menimpa nilai yang sudah diedit oleh admin.
 */
function syncMissingSettingsSafely_(sheet, defaultRows) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1 || !defaultRows || defaultRows.length === 0) {
    return 0;
  }

  var existingKeysRaw = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var keyMap = {};
  for (var i = 0; i < existingKeysRaw.length; i++) {
    var key = String(existingKeysRaw[i][0] || '').trim();
    if (key) {
      keyMap[key] = true;
    }
  }

  var rowsToAppend = [];
  for (var j = 0; j < defaultRows.length; j++) {
    var defKey = String(defaultRows[j][0] || '').trim();
    if (defKey && !keyMap[defKey]) {
      rowsToAppend.push(defaultRows[j]);
    }
  }

  if (rowsToAppend.length > 0) {
    sheet
      .getRange(lastRow + 1, 1, rowsToAppend.length, rowsToAppend[0].length)
      .setValues(rowsToAppend);
  }

  return rowsToAppend.length;
}

/**
 * Merapikan tampilan baris header (baris 1) dan lebar kolom tanpa menyentuh baris data.
 */
function styleHeaderRow_(sheet, totalCols, columnWidths) {
  var headerRange = sheet.getRange(1, 1, 1, totalCols);
  headerRange
    .setBackground('#0F172A')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 34);

  if (columnWidths && columnWidths.length > 0) {
    for (var i = 0; i < columnWidths.length && i < totalCols; i++) {
      sheet.setColumnWidth(i + 1, columnWidths[i]);
    }
  }
}

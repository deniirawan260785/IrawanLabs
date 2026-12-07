/**
 * ============================================================================
 * IRAWAN LABS — SETUP & SAFE MIGRATION DATABASE GOOGLE SHEETS (setup.gs)
 * ============================================================================
 * Cara Penggunaan:
 * 1. Tempelkan Code.gs, setup.gs, dan Index.html pada proyek Google Apps Script
 *    yang terikat (bound) dengan Google Sheets Anda.
 * 2. Pilih fungsi `setupDatabase` di toolbar editor Apps Script lalu klik Run.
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
      .addItem('5. Hapus Tab Usang PaketPreset (Konfirmasi)', 'removeLegacyPaketPresetSheet')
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
 * Menghapus tab usang `PaketPreset` dari Google Sheets dengan konfirmasi eksplisit admin,
 * lalu membersihkan cache 6 bahasa agar sinkron dengan penghapusan fitur Paket Preset.
 */
function removeLegacyPaketPresetSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan.');
  }
  var sheet = ss.getSheetByName('PaketPreset');
  if (!sheet) {
    try {
      SpreadsheetApp.getUi().alert('Tab "PaketPreset" sudah tidak ada di spreadsheet ini.');
    } catch (e) {}
    if (typeof clearAppCache === 'function') clearAppCache();
    return { ok: true, removed: false, message: 'Tab PaketPreset sudah tidak ada.' };
  }

  try {
    var ui = SpreadsheetApp.getUi();
    var confirm = ui.alert(
      'Konfirmasi Hapus Tab PaketPreset',
      'Tab "PaketPreset" sudah tidak digunakan lagi. Hapus tab dan seluruh datanya dari Google Sheets sekarang?',
      ui.ButtonSet.YES_NO
    );
    if (confirm !== ui.Button.YES) {
      return { ok: false, removed: false, message: 'Dibatalkan oleh pengguna.' };
    }
  } catch (uiErr) {
    // Jika dipanggil langsung dari Apps Script editor tanpa UI prompt
  }

  ss.deleteSheet(sheet);
  if (typeof clearAppCache === 'function') {
    clearAppCache();
  }
  return { ok: true, removed: true, message: 'Tab PaketPreset dihapus dan cache dibersihkan.' };
}

/**
 * Definisi skema 10 tab Google Sheets (4 Layanan + 6 Portfolio, tanpa underscore pada nama tab)
 * beserta data contoh awal yang realistis.
 */
function getDatabaseSchemas_() {
  return [
    {
      name: 'Modul',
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
      name: 'StudiKasus',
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
      name: 'Pengaturan',
      headers: [
        'kunci',
        'nilai',
        'keterangan'
      ],
      columnWidths: [200, 380, 360],
      currencyColumns: [],
      seedRows: [
        [
          'nama_brand',
          'Irawan Labs',
          'Nama brand utama yang tampil pada Header, Footer, dan pesan WhatsApp.'
        ],
        [
          'nomor_wa',
          '6281234567890',
          'WAJIB DIGANTI: Nomor WhatsApp bisnis tujuan konsultasi (format 628xxx tanpa + atau spasi).'
        ],
        [
          'tagline_kecil',
          'Jasa Pengembangan Aplikasi Web Operasional Kustom',
          'Label ringkas di atas judul utama pada bagian Hero.'
        ],
        [
          'headline_hero',
          'Gantikan Spreadsheet Rawan Rusak dengan Aplikasi Web Operasional 100% Sesuai SOP Anda',
          'Judul utama pada bagian Hero.'
        ],
        [
          'subheadline_hero',
          'Tinggalkan file manual yang mudah tertimpa serta biaya langganan SaaS yang membengkak—miliki sistem web kustom tanpa biaya per pengguna (No Per-Seat Fee).',
          'Subjudul utama pada bagian Hero.'
        ],
        [
          'sla_min_hari',
          '2',
          'Batas minimal estimasi durasi pengerjaan (hari kerja).'
        ],
        [
          'sla_maks_hari',
          '6',
          'Batas maksimal estimasi durasi pengerjaan paralel agar selaras dengan SLA.'
        ],
        [
          'garansi_bulan',
          '3',
          'Durasi garansi perbaikan bug dalam bulan.'
        ],
        [
          'disclaimer_harga',
          'Estimasi biaya mencakup konfigurasi alur kerja standar. Nilai investasi final disepakati secara transparan setelah sesi pembahasan format data sebelum pengembangan dimulai.',
          'Teks disclaimer transparansi di bawah ringkasan kalkulator.'
        ]
      ]
    },
    {
      name: 'RiwayatEstimasi',
      headers: [
        'id_estimasi',
        'waktu_simulasi',
        'paket_preset',
        'daftar_modul',
        'jumlah_modul',
        'total_biaya',
        'estimasi_hari',
        'identitas_opsional',
        'status_prospek'
      ],
      columnWidths: [145, 165, 190, 380, 110, 130, 115, 200, 120],
      currencyColumns: [6], // Kolom F (1-based)
      seedRows: [] // Sengaja dikosongkan agar hanya berisi data prospek riil
    },
    {
      name: 'PortfolioProfil',
      headers: [
        'kunci',
        'nilai',
        'keterangan'
      ],
      columnWidths: [200, 420, 320],
      currencyColumns: [],
      seedRows: [
        ['sapaan', 'HALO!', 'Teks sapaan pembuka di atas nama pada Hero Portfolio.'],
        ['nama_lengkap', 'Deni Irawan', 'Nama lengkap yang tampil menonjol pada Hero dan About Me.'],
        ['jabatan', 'PENGEMBANG APLIKASI WEB OPERASIONAL & ARSITEK SISTEM', 'Peran profesional di pita kuning di bawah nama.'],
        ['bio_singkat', 'Membantu pemilik bisnis dan tim operasional beralih dari spreadsheet manual yang rentan salah ke aplikasi web kustom yang cepat, aman, dan 100% sesuai SOP internal.', 'Paragraf singkat pada Hero Portfolio.'],
        ['foto_profil_url', '', 'URL foto profil atau hasil upload Google Drive (kosong = tampilkan monogram resmi).'],
        ['about_judul', 'Saya Deni Irawan, Pendiri Irawan Labs & Pengembang Sistem Operasional', 'Kalimat pembuka di bagian About Me.'],
        ['about_deskripsi', 'Berfokus merancang aplikasi internal berbasis web untuk logistik, gudang, kasir UMKM, absensi lapangan, hingga manajemen properti tanpa membebani klien dengan biaya langganan bulanan per pengguna.', 'Penjelasan mendalam pada bagian About Me.'],
        ['stat1_angka', '5+', 'Angka pencapaian statistik 1.'],
        ['stat1_label', 'TAHUN PENGALAMAN', 'Label statistik 1.'],
        ['stat2_angka', '60+', 'Angka pencapaian statistik 2.'],
        ['stat2_label', 'SISTEM SELESAI', 'Label statistik 2.'],
        ['stat3_angka', '45+', 'Angka pencapaian statistik 3.'],
        ['stat3_label', 'KLIEN PUAS', 'Label statistik 3.'],
        ['stat4_angka', '99%', 'Angka pencapaian statistik 4.'],
        ['stat4_label', 'TEPAT WAKTU SLA', 'Label statistik 4.'],
        ['layanan1_judul', 'APLIKASI WEB OPERASIONAL', 'Judul layanan What I Do #1.'],
        ['layanan1_desc', 'Membangun aplikasi input seluler, persetujuan berjenjang, dan kontrol inventori yang disesuaikan 100% dengan SOP tim Anda.', 'Deskripsi layanan #1.'],
        ['layanan1_ikon', 'webapp', 'Kunci ikon SVG layanan #1 (webapp, dashboard, automation).'],
        ['layanan2_judul', 'DASHBOARD & OTOMASI LAPORAN', 'Judul layanan What I Do #2.'],
        ['layanan2_desc', 'Menyajikan metrik operasional real-time dan generator dokumen PDF surat jalan, nota, maupun faktur dalam satu klik.', 'Deskripsi layanan #2.'],
        ['layanan2_ikon', 'dashboard', 'Kunci ikon SVG layanan #2.'],
        ['layanan3_judul', 'INTEGRASI & MIGRASI DATA', 'Judul layanan What I Do #3.'],
        ['layanan3_desc', 'Mengubah arsip spreadsheet manual menjadi database terstruktur Google Sheets lengkap dengan notifikasi otomatis WhatsApp.', 'Deskripsi layanan #3.'],
        ['layanan3_ikon', 'automation', 'Kunci ikon SVG layanan #3.'],
        ['kontak_intro', 'Tertarik mendiskusikan sistem operasional untuk bisnis Anda? Hubungi saya langsung melalui saluran di bawah ini.', 'Teks pembuka bagian Contact.'],
        ['kontak_email', 'irawanlabs@example.com', 'Alamat email kontak profesional.'],
        ['kontak_telepon', '+62 812-3456-7890', 'Nomor telepon atau WhatsApp kontak.'],
        ['kontak_website', 'irawanlabs.id', 'Tautan website atau profil bisnis.'],
        ['kontak_penutup', 'TERIMA KASIH TELAH BERKUNJUNG!', 'Kalimat penutup bagian Contact.'],
        ['lokasi', 'Indonesia • Remote Global', 'Lokasi domisili atau jangkauan layanan pada About Me & Contact.'],
        ['ketersediaan', 'Terbuka untuk Proyek Baru', 'Status ketersediaan proyek pada About Me & Contact.'],
        ['badge_kode', 'Clean Code • Scalable Solutions • 100% Sesuai SOP', 'Lencana keunggulan di bawah foto profil Hero.']
      ]
    },
    {
      name: 'PortfolioResume',
      headers: [
        'id',
        'tipe',
        'periode',
        'judul',
        'instansi',
        'deskripsi',
        'urutan'
      ],
      columnWidths: [145, 115, 130, 230, 210, 340, 80],
      currencyColumns: [],
      seedRows: [
        [
          'RES-202612-001',
          'Education',
          '2017 - 2021',
          'Sistem Informasi & Rekayasa Perangkat Lunak',
          'Universitas Teknologi Indonesia',
          'Mendalami arsitektur basis data, analisis proses bisnis, serta pengembangan aplikasi web responsif.',
          1
        ],
        [
          'RES-202612-002',
          'Education',
          '2022',
          'Sertifikasi Google Workspace & Apps Script Automation',
          'Cloud Productivity Academy',
          'Spesialisasi otomatisasi alur kerja bisnis menggunakan Google Apps Script, Sheets API, dan webhook integrasi.',
          2
        ],
        [
          'RES-202612-003',
          'Education',
          '2023',
          'Desain Antarmuka Mobile-First & UX Operasional',
          'Product Design Studio',
          'Perancangan antarmuka ramah sentuhan untuk pekerja lapangan dengan fokus kecepatan input dan minim kesalahan.',
          3
        ],
        [
          'RES-202612-004',
          'Experience',
          '2023 - Sekarang',
          'Pendiri & Arsitek Sistem Utama',
          'Irawan Labs',
          'Memimpin pengembangan puluhan aplikasi web operasional kustom untuk logistik, gudang, ritel UMKM, dan properti.',
          1
        ],
        [
          'RES-202612-005',
          'Experience',
          '2021 - 2023',
          'Spesialis Otomasi Operasional & Data',
          'Mitra Logistik Nusantara',
          'Merancang sistem rekap surat jalan digital dan dashboard persediaan yang memangkas waktu administrasi hingga 85%.',
          2
        ],
        [
          'RES-202612-006',
          'Experience',
          '2020 - 2021',
          'Pengembang Web Frontend & Integrasi',
          'Solusi Digital Bisnis',
          'Membangun portal pelaporan internal dan sistem absensi tim lapangan berbasis peramban seluler.',
          3
        ]
      ]
    },
    {
      name: 'PortfolioKarya',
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
      name: 'PortfolioTestimoni',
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
      name: 'PortfolioSkill',
      headers: [
        'id',
        'nama_skill',
        'persentase',
        'urutan'
      ],
      columnWidths: [145, 290, 110, 80],
      currencyColumns: [],
      seedRows: [
        ['SKL-202612-001', 'Google Apps Script & Web Apps', 96, 1],
        ['SKL-202612-002', 'HTML5 / CSS3 / Tailwind / Modern UI', 94, 2],
        ['SKL-202612-003', 'Google Sheets Relational DB & Automation', 95, 3],
        ['SKL-202612-004', 'JavaScript (ES5/ES6) & REST / Webhook API', 92, 4],
        ['SKL-202612-005', 'Executive Dashboard & PDF Document Engine', 93, 5],
        ['SKL-202612-006', 'Role Access Control, Audit Log & NDA Security', 90, 6]
      ]
    },
    {
      name: 'PortfolioProses',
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

  // Khusus tab key-value (Pengaturan & PortfolioProfil): sinkronkan kunci baru tanpa menimpa editan admin
  if ((schema.name === 'Pengaturan' || schema.name === 'PortfolioProfil') && !isNewSheet && currentLastRow > 1) {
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

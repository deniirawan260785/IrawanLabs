/**
 * ============================================================================
 * IRAWAN LABS — BACKEND CONTROLLER GOOGLE APPS SCRIPT (Code.gs) v2.3.0
 * ============================================================================
 * Arsitektur:
 * - Index-Based Column Mapping (kebal terhadap perubahan teks label header).
 * - Multi-Bahasa 6 Negara (ID, EN, ZH-CN, JA, VI, KO) via Batch LanguageApp.translate().
 * - Server-Side CacheService terpisah per bahasa (durasi 6 jam / 21.600 detik).
 * - Backend Search, Filter & Pagination (queryStudiKasus & queryPortfolioKarya).
 * - Auto-Log Prospek dengan Sequential Unique ID (EST-YYYYMM-XXX) + LockService.
 * - Admin Portfolio CRUD (Profil, Resume, Karya, Testimoni, Skill, Proses) + Hybrid Upload.
 * - CORS-Friendly JSON API (doPost) dengan Strict Allowlist 22 aksi untuk Vercel frontend.
 */

var SHEET_NAMES = {
  MODUL: 'Modul',
  KASUS: 'StudiKasus',
  PRESET: 'PaketPreset',
  SETTING: 'Pengaturan',
  LEAD: 'RiwayatEstimasi',
  P_PROFIL: 'PortfolioProfil',
  P_RESUME: 'PortfolioResume',
  P_KARYA: 'PortfolioKarya',
  P_TESTI: 'PortfolioTestimoni',
  P_SKILL: 'PortfolioSkill',
  P_PROSES: 'PortfolioProses'
};

// Konstanta pemetaan indeks kolom 0-based (Index-Based Mapping)
var COL_MODUL = {
  ID: 0,               // Kolom A
  NAMA: 1,             // Kolom B
  HARGA: 2,            // Kolom C
  DESKRIPSI: 3,        // Kolom D
  HARI_KERJA: 4,       // Kolom E
  WAJIB: 5,            // Kolom F
  BUTUH_MODUL_ID: 6,   // Kolom G
  IKON_KEY: 7          // Kolom H
};

var COL_KASUS = {
  SEKTOR: 0,           // Kolom A
  MASALAH_LAMA: 1,     // Kolom B
  SOLUSI_SISTEM: 2,    // Kolom C
  METRIK_HASIL: 3,     // Kolom D
  KATEGORI: 4,         // Kolom E
  LABEL_NDA: 5         // Kolom F
};

var COL_PRESET = {
  ID: 0,               // Kolom A
  NAMA: 1,             // Kolom B
  DESKRIPSI: 2,        // Kolom C
  DAFTAR_MODUL_ID: 3,  // Kolom D
  BADGE_TAG: 4         // Kolom E
};

var COL_SETTING = {
  KUNCI: 0,            // Kolom A
  NILAI: 1,            // Kolom B
  KETERANGAN: 2        // Kolom C
};

var COL_LEAD = {
  ID: 0,               // Kolom A
  WAKTU: 1,            // Kolom B
  PAKET_PRESET: 2,     // Kolom C
  DAFTAR_MODUL: 3,     // Kolom D
  JUMLAH_MODUL: 4,     // Kolom E
  TOTAL_BIAYA: 5,      // Kolom F
  ESTIMASI_HARI: 6,    // Kolom G
  IDENTITAS: 7,        // Kolom H
  STATUS: 8            // Kolom I
};

var COL_P_PROFIL = {
  KUNCI: 0,            // Kolom A
  NILAI: 1,            // Kolom B
  KETERANGAN: 2        // Kolom C
};

var COL_P_RESUME = {
  ID: 0,               // Kolom A
  TIPE: 1,             // Kolom B (Education / Experience)
  PERIODE: 2,          // Kolom C
  JUDUL: 3,            // Kolom D
  INSTANSI: 4,         // Kolom E
  DESKRIPSI: 5,        // Kolom F
  URUTAN: 6            // Kolom G
};

var COL_P_KARYA = {
  ID: 0,               // Kolom A
  JUDUL: 1,            // Kolom B
  KATEGORI: 2,         // Kolom C
  GAMBAR_URL: 3,       // Kolom D
  DESKRIPSI: 4,        // Kolom E
  TAUTAN_DEMO: 5,      // Kolom F
  TAHUN: 6,            // Kolom G
  URUTAN: 7,           // Kolom H
  VIDEO_URL: 8         // Kolom I (YouTube / Google Drive / Vimeo / MP4)
};

var COL_P_TESTI = {
  ID: 0,               // Kolom A
  NAMA: 1,             // Kolom B
  JABATAN: 2,          // Kolom C
  KUTIPAN: 3,          // Kolom D
  RATING: 4,           // Kolom E
  FOTO_URL: 5,         // Kolom F
  URUTAN: 6            // Kolom G
};

var COL_P_SKILL = {
  ID: 0,               // Kolom A
  NAMA: 1,             // Kolom B
  PERSENTASE: 2,       // Kolom C (1-100)
  URUTAN: 3            // Kolom D
};

var COL_P_PROSES = {
  ID: 0,               // Kolom A
  NOMOR: 1,            // Kolom B ('01'..'06')
  JUDUL: 2,            // Kolom C
  DESKRIPSI: 3,        // Kolom D
  IKON_KEY: 4,         // Kolom E
  URUTAN: 5            // Kolom F
};

var SUPPORTED_LANGS = {
  id: { code: 'id', translateTo: 'id', label: 'Bahasa Indonesia', allCategory: 'Semua' },
  en: { code: 'en', translateTo: 'en', label: 'English', allCategory: 'All' },
  'zh-CN': { code: 'zh-CN', translateTo: 'zh-CN', label: '简体中文', allCategory: '全部' },
  ja: { code: 'ja', translateTo: 'ja', label: '日本語', allCategory: 'すべて' },
  vi: { code: 'vi', translateTo: 'vi', label: 'Tiếng Việt', allCategory: 'Tất cả' },
  ko: { code: 'ko', translateTo: 'ko', label: '한국어', allCategory: '전체' }
};

var CACHE_KEY_PREFIX = 'IRAWAN_LABS_DATA_V3_';
var CACHE_KEY_PORTFOLIO_PREFIX = 'IRAWAN_LABS_PORTFOLIO_V4_';
var CACHE_KEY_MAIN = CACHE_KEY_PREFIX + 'id';
var CACHE_TTL_SECONDS = 21600; // 6 jam (6 * 60 * 60)
var ADMIN_SESSION_PREFIX = 'IRAWAN_ADMIN_SESS_';
var ADMIN_SESSION_TTL = 7200; // 2 jam (2 * 60 * 60)
var PORTFOLIO_MEDIA_FOLDER_NAME = 'IrawanLabsPortfolioMedia';

/**
 * Melayani SPA Index.html melalui Google Apps Script HTML Service
 * (atau health-check JSON ringan bila dipanggil dengan ?ping=1).
 */
function doGet(e) {
  if (e && e.parameter && String(e.parameter.ping || '') === '1') {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, service: 'Irawan Labs API', version: '2.3.0' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var template = HtmlService.createTemplateFromFile('Index');
  var output = template.evaluate();
  output
    .setTitle('Irawan Labs — Web Apps Developer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return output;
}

/**
 * Endpoint JSON API CORS-Friendly untuk frontend mandiri di Vercel (irawanlabs.vercel.app).
 * Menggunakan strict allowlist: fungsi setup/admin internal tidak pernah bisa dipanggil via HTTP.
 * Seluruh operasi tulis tetap dilindungi token sesi SHA-256 + LockService di sisi server.
 */
function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '';
    var req = rawBody ? JSON.parse(rawBody) : {};
    var action = String(req.action || '').trim();
    var args = Array.isArray(req.args) ? req.args : [];

    var rpcMap = {
      getPricingAndPortfolioData: function (a) { return getPricingAndPortfolioData(a[0], a[1]); },
      queryStudiKasus: function (a) { return queryStudiKasus(a[0]); },
      saveEstimationLead: function (a) { return saveEstimationLead(a[0]); },
      getPortfolioData: function (a) { return getPortfolioData(a[0], a[1]); },
      queryPortfolioKarya: function (a) { return queryPortfolioKarya(a[0]); },
      adminLogin: function (a) { return adminLogin(a[0], a[1]); },
      adminVerifySession: function (a) { return adminVerifySession(a[0]); },
      adminLogout: function (a) { return adminLogout(a[0]); },
      getPortfolioAdminData: function (a) { return getPortfolioAdminData(a[0]); },
      savePortfolioProfile: function (a) { return savePortfolioProfile(a[0], a[1]); },
      savePortfolioResumeItem: function (a) { return savePortfolioResumeItem(a[0], a[1]); },
      deletePortfolioResumeItem: function (a) { return deletePortfolioResumeItem(a[0], a[1]); },
      savePortfolioWorkItem: function (a) { return savePortfolioWorkItem(a[0], a[1]); },
      deletePortfolioWorkItem: function (a) { return deletePortfolioWorkItem(a[0], a[1]); },
      savePortfolioTestimonialItem: function (a) { return savePortfolioTestimonialItem(a[0], a[1]); },
      deletePortfolioTestimonialItem: function (a) { return deletePortfolioTestimonialItem(a[0], a[1]); },
      savePortfolioSkillItem: function (a) { return savePortfolioSkillItem(a[0], a[1]); },
      deletePortfolioSkillItem: function (a) { return deletePortfolioSkillItem(a[0], a[1]); },
      savePortfolioProcessItem: function (a) { return savePortfolioProcessItem(a[0], a[1]); },
      deletePortfolioProcessItem: function (a) { return deletePortfolioProcessItem(a[0], a[1]); },
      uploadPortfolioImage: function (a) { return uploadPortfolioImage(a[0], a[1]); },
      uploadPortfolioVideo: function (a) { return uploadPortfolioVideo(a[0], a[1]); }
    };

    if (!action || typeof rpcMap[action] !== 'function') {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, message: 'Aksi API tidak diizinkan.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var result = rpcMap[action](args);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, result: result }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, message: 'Permintaan API gagal: ' + err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Menghapus seluruh cache server (semua 6 bahasa) secara manual.
 * Jalankan setelah mengubah harga/nomor WA di Google Sheets jika ingin langsung tampil.
 */
function clearAppCache() {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [];
    var langKeys = Object.keys(SUPPORTED_LANGS);
    for (var i = 0; i < langKeys.length; i++) {
      keys.push(CACHE_KEY_PREFIX + langKeys[i]);
      keys.push(CACHE_KEY_PORTFOLIO_PREFIX + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V3_' + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V2_' + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V1_' + langKeys[i]);
      keys.push('IRAWAN_LABS_DATA_V2_' + langKeys[i]);
    }
    if (typeof cache.removeAll === 'function') {
      cache.removeAll(keys);
    } else {
      for (var j = 0; j < keys.length; j++) {
        cache.remove(keys[j]);
      }
    }
    return { ok: true, message: 'Cache seluruh 6 bahasa (Layanan & Portfolio) berhasil dibersihkan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal membersihkan cache: ' + err.message };
  }
}

function clearPortfolioCache_() {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [];
    var langKeys = Object.keys(SUPPORTED_LANGS);
    for (var i = 0; i < langKeys.length; i++) {
      keys.push(CACHE_KEY_PORTFOLIO_PREFIX + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V3_' + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V2_' + langKeys[i]);
      keys.push('IRAWAN_LABS_PORTFOLIO_V1_' + langKeys[i]);
    }
    if (typeof cache.removeAll === 'function') {
      cache.removeAll(keys);
    } else {
      for (var j = 0; j < keys.length; j++) {
        cache.remove(keys[j]);
      }
    }
  } catch (e) {}
}

/**
 * API Utama: Mengambil data Modul, StudiKasus (halaman awal), PaketPreset, dan Pengaturan
 * dalam bahasa yang diminta (id, en, zh-CN, ja, vi, ko) dengan CacheService 6 jam per bahasa.
 *
 * @param {boolean=} forceRefresh Jika true, lewati cache dan tarik ulang dari Sheets.
 * @param {string=} lang Kode bahasa target ('id', 'en', 'zh-CN', 'ja', 'vi', 'ko').
 * @return {Object} Payload terstruktur untuk antarmuka SPA.
 */
function getPricingAndPortfolioData(forceRefresh, lang) {
  try {
    var langCode = normalizeLangCode_(lang);
    var dataset = loadLocalizedDataset_(forceRefresh === true, langCode);
    if (!dataset.ok) {
      return dataset;
    }

    var pageLimit = 6;
    var initialCases = dataset.studiKasus.slice(0, pageLimit);

    return {
      ok: true,
      lang: langCode,
      fromCache: dataset.fromCache,
      translationFallback: dataset.translationFallback === true,
      fetchedAt: dataset.fetchedAt,
      pengaturan: dataset.pengaturan,
      modul: dataset.modul,
      paketPreset: dataset.paketPreset,
      kategoriKasus: dataset.kategoriKasus,
      studiKasus: initialCases,
      studiKasusMeta: {
        total: dataset.studiKasus.length,
        offset: 0,
        limit: pageLimit,
        hasMore: dataset.studiKasus.length > pageLimit
      }
    };
  } catch (err) {
    return {
      ok: false,
      needsSetup: false,
      message: getLocalizedApiMessage_(normalizeLangCode_(lang), 'loadError') + ' (' + err.message + ')'
    };
  }
}

/**
 * API Pencarian, Filter Kategori, & Pagination Studi Kasus murni di backend (multi-bahasa).
 *
 * @param {Object} params { lang: string, kategori: string, keyword: string, limit: number, offset: number }
 * @return {Object} Daftar studi kasus terfilter beserta metadata pagination.
 */
function queryStudiKasus(params) {
  try {
    var opts = params || {};
    var langCode = normalizeLangCode_(opts.lang);
    var dataset = loadLocalizedDataset_(false, langCode);
    if (!dataset.ok) {
      return dataset;
    }

    var kategori = String(opts.kategori || 'Semua').trim();
    var keyword = String(opts.keyword || '').trim().toLowerCase();
    var limit = parseInt(opts.limit, 10);
    var offset = parseInt(opts.offset, 10);

    if (isNaN(limit) || limit < 1 || limit > 50) {
      limit = 6;
    }
    if (isNaN(offset) || offset < 0) {
      offset = 0;
    }

    var allLabelLower = String(SUPPORTED_LANGS[langCode].allCategory || 'Semua').toLowerCase();
    var isAllFilter =
      !kategori ||
      kategori.toLowerCase() === 'semua' ||
      kategori.toLowerCase() === 'all' ||
      kategori.toLowerCase() === allLabelLower;

    var filtered = [];
    for (var i = 0; i < dataset.studiKasus.length; i++) {
      var item = dataset.studiKasus[i];

      if (!isAllFilter) {
        var keyLower = String(item.kategoriKey || item.kategori || '').toLowerCase();
        var dispLower = String(item.kategori || '').toLowerCase();
        var targetLower = kategori.toLowerCase();
        if (keyLower !== targetLower && dispLower !== targetLower) {
          continue;
        }
      }

      if (keyword) {
        var haystack = (
          String(item.sektor || '') +
          ' ' +
          String(item.masalahLama || '') +
          ' ' +
          String(item.solusiSistem || '') +
          ' ' +
          String(item.metrikHasil || '') +
          ' ' +
          String(item.kategori || '') +
          ' ' +
          String(item.kategoriKey || '')
        ).toLowerCase();

        if (haystack.indexOf(keyword) === -1) {
          continue;
        }
      }

      filtered.push(item);
    }

    var sliced = filtered.slice(offset, offset + limit);

    return {
      ok: true,
      lang: langCode,
      items: sliced,
      total: filtered.length,
      offset: offset,
      limit: limit,
      hasMore: offset + sliced.length < filtered.length
    };
  } catch (err) {
    return {
      ok: false,
      items: [],
      total: 0,
      message: getLocalizedApiMessage_(normalizeLangCode_(params && params.lang), 'queryError') + ' (' + err.message + ')'
    };
  }
}

/**
 * API Pencatatan Prospek Otomatis + Generator Tautan WhatsApp Multi-Bahasa.
 * - Validasi & perhitungan ulang biaya/SLA selalu mengacu pada master Google Sheets (ID).
 * - Data yang disimpan ke RiwayatEstimasi tetap rapi berbahasa Indonesia untuk rekap admin.
 * - Pesan WhatsApp yang dikembalikan ke klien otomatis memakai bahasa pilihan klien.
 *
 * @param {Object} payload { selectedModuleIds: string[], presetName: string, identitas: string, lang: string }
 * @return {Object} Hasil penyimpanan beserta kode EST-YYYYMM-XXX dan URL WhatsApp terformat.
 */
function saveEstimationLead(payload) {
  var lock = LockService.getScriptLock();
  var lockAcquired = false;

  try {
    var input = payload || {};
    var langCode = normalizeLangCode_(input.lang);
    var requestedIds = Array.isArray(input.selectedModuleIds)
      ? input.selectedModuleIds
      : [];

    // Master Bahasa Indonesia untuk perhitungan harga & arsip admin
    var baseDataset = loadLocalizedDataset_(false, 'id');
    if (!baseDataset.ok) {
      return baseDataset;
    }

    // Dataset terlokalisasi untuk label nama modul di teks WhatsApp klien
    var localizedDataset =
      langCode === 'id' ? baseDataset : loadLocalizedDataset_(false, langCode);
    var localizedModMap = {};
    if (localizedDataset && localizedDataset.ok && localizedDataset.modul) {
      for (var lm = 0; lm < localizedDataset.modul.length; lm++) {
        localizedModMap[localizedDataset.modul[lm].id] = localizedDataset.modul[lm].namaModul;
      }
    }

    var requestedMap = {};
    for (var i = 0; i < requestedIds.length; i++) {
      var cleanId = String(requestedIds[i] || '').trim();
      if (cleanId) {
        requestedMap[cleanId] = true;
      }
    }

    // Pastikan seluruh modul wajib aktif
    for (var m = 0; m < baseDataset.modul.length; m++) {
      if (baseDataset.modul[m].wajib) {
        requestedMap[baseDataset.modul[m].id] = true;
      }
    }

    // Validasi ketergantungan modul di sisi server
    var validModules = [];
    for (var k = 0; k < baseDataset.modul.length; k++) {
      var mod = baseDataset.modul[k];
      if (!requestedMap[mod.id]) {
        continue;
      }

      var depsMet = true;
      if (mod.butuhModulIds && mod.butuhModulIds.length > 0) {
        for (var d = 0; d < mod.butuhModulIds.length; d++) {
          if (!requestedMap[mod.butuhModulIds[d]]) {
            depsMet = false;
            break;
          }
        }
      }

      if (depsMet) {
        validModules.push(mod);
      }
    }

    if (validModules.length === 0) {
      return {
        ok: false,
        message: getLocalizedApiMessage_(langCode, 'minModuleError')
      };
    }

    var totalBiaya = 0;
    var rawHari = 0;
    var adminModulNames = [];
    var clientModulNames = [];

    for (var v = 0; v < validModules.length; v++) {
      var vmItem = validModules[v];
      totalBiaya += Number(vmItem.hargaDasar) || 0;
      rawHari += Number(vmItem.hariKerja) || 0;
      adminModulNames.push(vmItem.namaModul);
      clientModulNames.push(localizedModMap[vmItem.id] || vmItem.namaModul);
    }

    var slaMin = parseInt(baseDataset.pengaturan.sla_min_hari, 10);
    var slaMaks = parseInt(baseDataset.pengaturan.sla_maks_hari, 10);
    if (isNaN(slaMin) || slaMin < 1) slaMin = 2;
    if (isNaN(slaMaks) || slaMaks < slaMin) slaMaks = 6;

    var estimasiHari = Math.min(slaMaks, Math.max(slaMin, rawHari));
    var presetName = sanitizeTextInput_(input.presetName || 'Kustom', 80) || 'Kustom';
    var identitas = sanitizeTextInput_(input.identitas || '', 100);

    // Kunci penulisan ke Google Sheets agar nomor urut EST-YYYYMM-XXX anti-tabrakan
    lock.waitLock(15000);
    lockAcquired = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return { ok: false, message: 'Spreadsheet aktif tidak ditemukan.' };
    }

    var leadSheet = ss.getSheetByName(SHEET_NAMES.LEAD);
    if (!leadSheet) {
      return {
        ok: false,
        needsSetup: true,
        message: 'Tab RiwayatEstimasi belum dibuat. Jalankan setupDatabase() di setup.gs terlebih dahulu.'
      };
    }

    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    var now = new Date();
    var idEstimasi = generateNextEstimationId_(leadSheet, now, tz);
    var waktuStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    var presetAdminLabel = langCode === 'id' ? presetName : presetName + ' [' + langCode.toUpperCase() + ']';

    var newRow = [
      idEstimasi,
      waktuStr,
      guardSpreadsheetFormula_(presetAdminLabel),
      guardSpreadsheetFormula_(adminModulNames.join('; ')),
      validModules.length,
      totalBiaya,
      estimasiHari,
      identitas ? guardSpreadsheetFormula_(identitas) : '-',
      'Baru'
    ];

    var targetRowIndex = leadSheet.getLastRow() + 1;
    leadSheet.getRange(targetRowIndex, 1, 1, newRow.length).setValues([newRow]);
    leadSheet
      .getRange(targetRowIndex, COL_LEAD.TOTAL_BIAYA + 1)
      .setNumberFormat('"Rp"#,##0');

    var brandName = String(baseDataset.pengaturan.nama_brand || 'Irawan Labs').trim();
    var nomorWa = normalizeWhatsAppNumber_(baseDataset.pengaturan.nomor_wa || '');
    var waText = buildLocalizedWhatsAppText_(
      langCode,
      brandName,
      idEstimasi,
      clientModulNames.join(', '),
      totalBiaya,
      estimasiHari,
      identitas
    );

    var waUrl = 'https://wa.me/' + nomorWa + '?text=' + encodeURIComponent(waText);

    return {
      ok: true,
      lang: langCode,
      idEstimasi: idEstimasi,
      totalBiaya: totalBiaya,
      estimasiHari: estimasiHari,
      daftarModulText: clientModulNames.join(', '),
      nomorWa: nomorWa,
      waText: waText,
      waUrl: waUrl
    };
  } catch (err) {
    return {
      ok: false,
      message: getLocalizedApiMessage_(normalizeLangCode_(payload && payload.lang), 'leadError') + ' (' + err.message + ')'
    };
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

/**
 * Memuat dataset dalam bahasa yang diminta dengan CacheService 6 jam per bahasa.
 */
function loadLocalizedDataset_(forceRefresh, langCode) {
  var cache = CacheService.getScriptCache();
  var cacheKey = CACHE_KEY_PREFIX + langCode;

  if (!forceRefresh) {
    try {
      var cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        var parsed = JSON.parse(cachedRaw);
        if (parsed && parsed.ok) {
          parsed.fromCache = true;
          return parsed;
        }
      }
    } catch (readErr) {
      // Abaikan jika cache rusak, lanjut muat ulang
    }
  }

  // Untuk bahasa selain Indonesia, baca master Indonesia dulu (boleh dari cache ID bila bukan forceRefresh)
  var baseDataset;
  if (langCode === 'id') {
    baseDataset = readBaseDatasetFromSheets_();
  } else {
    baseDataset = loadLocalizedDataset_(forceRefresh, 'id');
  }

  if (!baseDataset.ok) {
    return baseDataset;
  }

  var finalPayload;
  if (langCode === 'id') {
    finalPayload = baseDataset;
  } else {
    finalPayload = translateDatasetBatch_(baseDataset, langCode);
  }

  try {
    var serialized = JSON.stringify(finalPayload);
    if (serialized.length < 95000) {
      cache.put(cacheKey, serialized, CACHE_TTL_SECONDS);
    }
  } catch (writeErr) {
    // Tetap kembalikan data meski gagal menulis cache
  }

  return finalPayload;
}

/**
 * Membaca seluruh data master langsung dari 4 tab Google Sheets (Index-Based).
 */
function readBaseDatasetFromSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    return {
      ok: false,
      needsSetup: true,
      message: 'Spreadsheet aktif tidak terhubung dengan proyek Apps Script ini.'
    };
  }

  var modulSheet = ss.getSheetByName(SHEET_NAMES.MODUL);
  var kasusSheet = ss.getSheetByName(SHEET_NAMES.KASUS);
  var presetSheet = ss.getSheetByName(SHEET_NAMES.PRESET);
  var settingSheet = ss.getSheetByName(SHEET_NAMES.SETTING);

  var missingTabs = [];
  if (!modulSheet) missingTabs.push(SHEET_NAMES.MODUL);
  if (!kasusSheet) missingTabs.push(SHEET_NAMES.KASUS);
  if (!presetSheet) missingTabs.push(SHEET_NAMES.PRESET);
  if (!settingSheet) missingTabs.push(SHEET_NAMES.SETTING);

  if (missingTabs.length > 0) {
    return {
      ok: false,
      needsSetup: true,
      message:
        'Tab database berikut belum ditemukan: ' +
        missingTabs.join(', ') +
        '. Jalankan fungsi setupDatabase() di file setup.gs terlebih dahulu.'
    };
  }

  var modulList = readModulRows_(modulSheet);
  var kasusResult = readStudiKasusRows_(kasusSheet);
  var presetList = readPresetRows_(presetSheet);
  var pengaturanMap = readSettingRows_(settingSheet);

  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  return {
    ok: true,
    lang: 'id',
    fromCache: false,
    translationFallback: false,
    fetchedAt: Utilities.formatDate(new Date(), tz, 'dd MMM yyyy, HH:mm') + ' WIB',
    pengaturan: pengaturanMap,
    modul: modulList,
    studiKasus: kasusResult.items,
    kategoriKasus: kasusResult.categories,
    paketPreset: presetList
  };
}

/**
 * Menerjemahkan seluruh teks dinamis dataset dalam 1-2 panggilan batch HTML via LanguageApp.translate().
 * Aman dengan fallback otomatis ke Bahasa Indonesia jika layanan LanguageApp mencapai batas kuota.
 */
function translateDatasetBatch_(baseDataset, langCode) {
  var cloned = JSON.parse(JSON.stringify(baseDataset));
  cloned.lang = langCode;
  cloned.fromCache = false;
  cloned.translationFallback = false;
  if (cloned.fetchedAt) {
    cloned.fetchedAt = String(cloned.fetchedAt).replace(/\s+WIB$/, ' GMT+7');
  }

  var langCfg = SUPPORTED_LANGS[langCode];
  if (!langCfg || langCode === 'id') {
    return cloned;
  }

  // Kumpulkan semua slot teks yang perlu diterjemahkan beserta setter-nya
  var entries = [];
  function pushEntry(text, setter) {
    var str = String(text || '').trim();
    if (!str) return;
    entries.push({ text: str, setter: setter });
  }

  // 1. Pengaturan terpilih (jangan terjemahkan nama_brand, nomor_wa, atau angka SLA)
  var settingKeysToTranslate = ['tagline_kecil', 'headline_hero', 'subheadline_hero', 'disclaimer_harga'];
  for (var s = 0; s < settingKeysToTranslate.length; s++) {
    (function (k) {
      if (cloned.pengaturan && cloned.pengaturan[k]) {
        pushEntry(cloned.pengaturan[k], function (tr) {
          cloned.pengaturan[k] = tr;
        });
      }
    })(settingKeysToTranslate[s]);
  }

  // 2. Modul
  for (var m = 0; m < cloned.modul.length; m++) {
    (function (idx) {
      pushEntry(cloned.modul[idx].namaModul, function (tr) {
        cloned.modul[idx].namaModul = tr;
      });
      pushEntry(cloned.modul[idx].deskripsiSingkat, function (tr) {
        cloned.modul[idx].deskripsiSingkat = tr;
      });
    })(m);
  }

  // 3. StudiKasus + dedup kategori
  var categoryLabelMap = {};
  for (var c = 0; c < cloned.studiKasus.length; c++) {
    (function (idx) {
      var item = cloned.studiKasus[idx];
      pushEntry(item.sektor, function (tr) { item.sektor = tr; });
      pushEntry(item.masalahLama, function (tr) { item.masalahLama = tr; });
      pushEntry(item.solusiSistem, function (tr) { item.solusiSistem = tr; });
      pushEntry(item.metrikHasil, function (tr) { item.metrikHasil = tr; });
      pushEntry(item.labelNda, function (tr) { item.labelNda = tr; });

      var catKey = item.kategoriKey || item.kategori;
      if (catKey && !categoryLabelMap[catKey]) {
        categoryLabelMap[catKey] = catKey;
        pushEntry(catKey, function (tr) {
          categoryLabelMap[catKey] = tr;
        });
      }
    })(c);
  }

  // 4. PaketPreset
  for (var p = 0; p < cloned.paketPreset.length; p++) {
    (function (idx) {
      pushEntry(cloned.paketPreset[idx].namaPaket, function (tr) {
        cloned.paketPreset[idx].namaPaket = tr;
      });
      pushEntry(cloned.paketPreset[idx].deskripsiPaket, function (tr) {
        cloned.paketPreset[idx].deskripsiPaket = tr;
      });
      pushEntry(cloned.paketPreset[idx].badgeTag, function (tr) {
        cloned.paketPreset[idx].badgeTag = tr;
      });
    })(p);
  }

  // Terjemahkan secara batch HTML (pecah per chunk ~3.500 karakter agar sangat aman)
  try {
    if (typeof LanguageApp === 'undefined' || !LanguageApp || typeof LanguageApp.translate !== 'function') {
      throw new Error('LanguageApp tidak tersedia di lingkungan saat ini.');
    }

    var chunkHtml = '';
    var chunkIndices = [];
    var maxChunkChars = 3500;

    function flushChunk() {
      if (chunkIndices.length === 0) return;
      var translatedHtml = LanguageApp.translate(chunkHtml, 'id', langCfg.translateTo, {
        contentType: 'html'
      });
      var parsedMap = parseTranslatedHtmlBlocks_(translatedHtml);
      for (var ci = 0; ci < chunkIndices.length; ci++) {
        var entryIndex = chunkIndices[ci];
        if (parsedMap[entryIndex] !== undefined && parsedMap[entryIndex] !== '') {
          entries[entryIndex].setter(parsedMap[entryIndex]);
        }
      }
      chunkHtml = '';
      chunkIndices = [];
    }

    for (var e = 0; e < entries.length; e++) {
      var block = '<p id="t' + e + '">' + escapeHtmlBasic_(entries[e].text) + '</p>';
      if (chunkHtml.length + block.length > maxChunkChars && chunkIndices.length > 0) {
        flushChunk();
      }
      chunkHtml += block;
      chunkIndices.push(e);
    }
    flushChunk();

    // Terapkan hasil terjemahan kategori pada studiKasus & kategoriKasus
    for (var cs = 0; cs < cloned.studiKasus.length; cs++) {
      var kKey = cloned.studiKasus[cs].kategoriKey || cloned.studiKasus[cs].kategori;
      if (categoryLabelMap[kKey]) {
        cloned.studiKasus[cs].kategori = categoryLabelMap[kKey];
      }
    }

    var nextCategories = [{ key: 'Semua', label: langCfg.allCategory }];
    for (var ck = 0; ck < cloned.kategoriKasus.length; ck++) {
      var catObj = cloned.kategoriKasus[ck];
      var rawKey = typeof catObj === 'string' ? catObj : catObj.key;
      if (String(rawKey).toLowerCase() === 'semua') continue;
      nextCategories.push({
        key: rawKey,
        label: categoryLabelMap[rawKey] || rawKey
      });
    }
    cloned.kategoriKasus = nextCategories;
  } catch (translateErr) {
    // Fallback aman: tetap kembalikan data tanpa crash agar aplikasi tidak pernah mati
    cloned.translationFallback = true;
    if (cloned.kategoriKasus && cloned.kategoriKasus.length > 0) {
      cloned.kategoriKasus[0] = { key: 'Semua', label: langCfg.allCategory };
    }
  }

  return cloned;
}

/**
 * Mengekstrak kembali pasangan indeks -> teks dari hasil LanguageApp.translate HTML mode.
 */
function parseTranslatedHtmlBlocks_(htmlStr) {
  var result = {};
  var re = /<p\s+id=["']?t(\d+)["']?\s*>([\s\S]*?)<\/p>/gi;
  var match;
  while ((match = re.exec(String(htmlStr || ''))) !== null) {
    var idx = parseInt(match[1], 10);
    if (!isNaN(idx)) {
      result[idx] = unescapeHtmlBasic_(match[2]).trim();
    }
  }
  return result;
}

function escapeHtmlBasic_(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function unescapeHtmlBasic_(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Membentuk teks pesan konsultasi WhatsApp berstandar B2B profesional dalam 6 bahasa
 * (nominal tetap Rp / IDR untuk akurasi tanpa selisih kurs).
 */
function buildLocalizedWhatsAppText_(langCode, brand, idEst, modulText, totalBiaya, hari, identitas) {
  var priceId = 'Rp' + formatNumberId_(totalBiaya);
  var priceIntl = 'IDR ' + formatNumberIntl_(totalBiaya) + ' (' + priceId + ')';
  var lines = [];

  if (langCode === 'en') {
    lines = [
      'Hello ' + brand + ' Team, I would like to discuss developing a custom operational web application based on the following estimate:',
      '- Reference Code: ' + idEst,
      '- Selected Modules: ' + modulText,
      '- Estimated Investment: ' + priceIntl,
      '- Estimated Delivery: ' + hari + ' Working Days'
    ];
    if (identitas) lines.push('- Name / Business: ' + identitas);
    lines.push('Could we schedule a brief call to review our operational workflow?');
  } else if (langCode === 'zh-CN') {
    lines = [
      '您好 ' + brand + ' 团队，我希望根据以下预算估算结果，与贵方沟通定制企业运营网页系统的事宜：',
      '- 参考编号：' + idEst,
      '- 已选功能模块：' + modulText,
      '- 预估一次性费用：' + priceIntl,
      '- 预计交付周期：' + hari + ' 个工作日'
    ];
    if (identitas) lines.push('- 姓名 / 所属行业：' + identitas);
    lines.push('请问方便安排一次简短沟通，进一步确认我们的业务流程吗？');
  } else if (langCode === 'ja') {
    lines = [
      brand + ' ご担当者様',
      'お世話になっております。お見積りシミュレーターの結果をもとに、業務Webアプリ開発についてご相談させていただきたくご連絡いたしました。',
      '- 参照コード：' + idEst,
      '- 選択モジュール：' + modulText,
      '- 概算費用（参考）：' + priceIntl,
      '- 納期目安：' + hari + ' 営業日'
    ];
    if (identitas) lines.push('- お名前・業種：' + identitas);
    lines.push('弊社の業務フローについて、簡単なオンライン打ち合わせのお時間をいただけますでしょうか。よろしくお願いいたします。');
  } else if (langCode === 'vi') {
    lines = [
      'Kính chào đội ngũ ' + brand + ', tôi mong muốn trao đổi về việc phát triển ứng dụng web vận hành tùy chỉnh theo bảng ước tính sau:',
      '- Mã tham chiếu: ' + idEst,
      '- Các mô-đun đã chọn: ' + modulText,
      '- Chi phí đầu tư dự kiến: ' + priceIntl,
      '- Thời gian triển khai dự kiến: ' + hari + ' ngày làm việc'
    ];
    if (identitas) lines.push('- Họ tên / Lĩnh vực kinh doanh: ' + identitas);
    lines.push('Chúng ta có thể sắp xếp một buổi trao đổi ngắn để thảo luận về quy trình vận hành của doanh nghiệp tôi không?');
  } else if (langCode === 'ko') {
    lines = [
      '안녕하세요, ' + brand + ' 담당자님. 견적 계산기 결과를 바탕으로 맞춤형 운영 웹 애플리케이션 구축에 대해 상담을 요청드립니다.',
      '- 참조 코드: ' + idEst,
      '- 선택된 모듈: ' + modulText,
      '- 예상 구축 비용: ' + priceIntl,
      '- 예상 제작 기간: ' + hari + ' 영업일'
    ];
    if (identitas) lines.push('- 성함 / 업종: ' + identitas);
    lines.push('당사의 업무 프로세스에 대해 간단한 상담 일정을 조율할 수 있을지 문의드립니다. 감사합니다.');
  } else {
    lines = [
      'Halo Tim ' + brand + ', saya ingin berdiskusi mengenai pengembangan aplikasi web operasional sesuai simulasi estimasi berikut:',
      '- Kode Referensi: ' + idEst,
      '- Paket / Modul Dipilih: ' + modulText,
      '- Estimasi Investasi: ' + priceId,
      '- Target Waktu Pengerjaan: ' + hari + ' Hari Kerja'
    ];
    if (identitas) lines.push('- Nama / Bidang Usaha: ' + identitas);
    lines.push('Apakah kita dapat menjadwalkan sesi diskusi singkat untuk membahas kebutuhan alur kerja kami?');
  }

  return lines.join('\n');
}

/**
 * Pesan error API terlokalisasi dalam 6 bahasa agar tidak bocor Bahasa Indonesia di bahasa lain.
 */
function getLocalizedApiMessage_(langCode, key) {
  var dict = {
    id: {
      loadError: 'Terjadi kendala saat memuat data sistem.',
      queryError: 'Gagal menyaring daftar studi kasus.',
      minModuleError: 'Silakan pilih minimal 1 modul sebelum membuat estimasi konsultasi.',
      leadError: 'Gagal memproses pencatatan estimasi konsultasi.'
    },
    en: {
      loadError: 'Unable to load system data at the moment.',
      queryError: 'Unable to filter case studies.',
      minModuleError: 'Please select at least one module before requesting a consultation.',
      leadError: 'Unable to record your consultation estimate.'
    },
    'zh-CN': {
      loadError: '加载系统数据时出现异常。',
      queryError: '筛选客户案例失败。',
      minModuleError: '发起咨询前请至少选择 1 个功能模块。',
      leadError: '保存预算咨询记录失败。'
    },
    ja: {
      loadError: 'システムデータの読み込み中にエラーが発生しました。',
      queryError: '導入事例の絞り込みに失敗しました。',
      minModuleError: 'ご相談の前に、少なくとも1つのモジュールを選択してください。',
      leadError: 'お見積りの記録処理に失敗しました。'
    },
    vi: {
      loadError: 'Đã xảy ra sự cố khi tải dữ liệu hệ thống.',
      queryError: 'Không thể lọc danh sách dự án.',
      minModuleError: 'Vui lòng chọn tối thiểu 1 mô-đun trước khi gửi yêu cầu tư vấn.',
      leadError: 'Không thể ghi nhận bảng ước tính tư vấn.'
    },
    ko: {
      loadError: '시스템 데이터를 불러오는 중 오류가 발생했습니다.',
      queryError: '도입 사례를 필터링하지 못했습니다.',
      minModuleError: '상담을 요청하기 전에 최소 1개의 모듈을 선택해 주세요.',
      leadError: '견적 상담 기록을 저장하지 못했습니다.'
    }
  };
  var pack = dict[langCode] || dict.id;
  return pack[key] || dict.id[key] || 'Error';
}

/**
 * Membaca tab Modul menggunakan pemetaan indeks kolom COL_MODUL.
 */
function readModulRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var numCols = Math.max(sheet.getLastColumn(), 8);
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var items = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[COL_MODUL.ID] || '').trim();
    var nama = String(row[COL_MODUL.NAMA] || '').trim();
    if (!id || !nama) continue;

    var butuhRaw = String(row[COL_MODUL.BUTUH_MODUL_ID] || '').trim();
    var butuhIds = [];
    if (butuhRaw) {
      var parts = butuhRaw.split(',');
      for (var p = 0; p < parts.length; p++) {
        var depId = String(parts[p] || '').trim();
        if (depId) butuhIds.push(depId);
      }
    }

    items.push({
      id: id,
      namaModul: nama,
      hargaDasar: parseNumberSafe_(row[COL_MODUL.HARGA]),
      deskripsiSingkat: String(row[COL_MODUL.DESKRIPSI] || '').trim(),
      hariKerja: parseNumberSafe_(row[COL_MODUL.HARI_KERJA]),
      wajib: parseBooleanSafe_(row[COL_MODUL.WAJIB]),
      butuhModulIds: butuhIds,
      ikonKey: String(row[COL_MODUL.IKON_KEY] || 'layers').trim().toLowerCase()
    });
  }

  return items;
}

/**
 * Membaca tab StudiKasus menggunakan pemetaan indeks kolom COL_KASUS.
 */
function readStudiKasusRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return { items: [], categories: [{ key: 'Semua', label: 'Semua' }] };
  }

  var numCols = Math.max(sheet.getLastColumn(), 6);
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var items = [];
  var categoryMap = {};
  var categories = [{ key: 'Semua', label: 'Semua' }];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var sektor = String(row[COL_KASUS.SEKTOR] || '').trim();
    if (!sektor) continue;

    var kategori = String(row[COL_KASUS.KATEGORI] || 'Umum').trim() || 'Umum';
    if (!categoryMap[kategori.toLowerCase()]) {
      categoryMap[kategori.toLowerCase()] = true;
      categories.push({ key: kategori, label: kategori });
    }

    items.push({
      id: 'CASE-' + (i + 1),
      sektor: sektor,
      masalahLama: String(row[COL_KASUS.MASALAH_LAMA] || '').trim(),
      solusiSistem: String(row[COL_KASUS.SOLUSI_SISTEM] || '').trim(),
      metrikHasil: String(row[COL_KASUS.METRIK_HASIL] || '').trim(),
      kategori: kategori,
      kategoriKey: kategori,
      labelNda:
        String(row[COL_KASUS.LABEL_NDA] || '').trim() ||
        'Dilindungi NDA 100% • Identitas Klien Disamarkan'
    });
  }

  return { items: items, categories: categories };
}

/**
 * Membaca tab PaketPreset menggunakan pemetaan indeks kolom COL_PRESET.
 */
function readPresetRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var numCols = Math.max(sheet.getLastColumn(), 5);
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var items = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[COL_PRESET.ID] || '').trim();
    var nama = String(row[COL_PRESET.NAMA] || '').trim();
    if (!id || !nama) continue;

    var modulRaw = String(row[COL_PRESET.DAFTAR_MODUL_ID] || '').trim();
    var modulIds = [];
    if (modulRaw) {
      var parts = modulRaw.split(',');
      for (var p = 0; p < parts.length; p++) {
        var modId = String(parts[p] || '').trim();
        if (modId) modulIds.push(modId);
      }
    }

    items.push({
      id: id,
      namaPaket: nama,
      deskripsiPaket: String(row[COL_PRESET.DESKRIPSI] || '').trim(),
      daftarModulIds: modulIds,
      badgeTag: String(row[COL_PRESET.BADGE_TAG] || '').trim()
    });
  }

  return items;
}

/**
 * Membaca tab Pengaturan menggunakan pemetaan indeks kolom COL_SETTING.
 */
function readSettingRows_(sheet) {
  var settings = {};
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return settings;

  var numCols = Math.max(sheet.getLastColumn(), 3);
  var range = sheet.getRange(2, 1, lastRow - 1, numCols);
  var values = range.getValues();
  var displayValues = typeof range.getDisplayValues === 'function' ? range.getDisplayValues() : null;

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var key = String(row[COL_SETTING.KUNCI] || '').trim();
    if (!key) continue;

    var rawVal = row[COL_SETTING.NILAI];
    var dispVal = (displayValues && displayValues[i] && displayValues[i][COL_SETTING.NILAI] !== undefined && displayValues[i][COL_SETTING.NILAI] !== null)
      ? String(displayValues[i][COL_SETTING.NILAI]).trim()
      : '';

    var isStatOrShortKey = /^(stat[1-4]_angka|kontak_telepon|nomor_wa)$/.test(key);
    if ((typeof rawVal === 'number' || isStatOrShortKey) && dispVal) {
      settings[key] = dispVal;
    } else {
      settings[key] = String(
        rawVal !== undefined && rawVal !== null ? rawVal : ''
      ).trim();
    }
  }

  return settings;
}

/**
 * Menghasilkan kode unik sekuensial EST-YYYYMM-XXX (MAX + 1) pada periode berjalan.
 */
function generateNextEstimationId_(sheet, dateObj, timeZone) {
  var period = Utilities.formatDate(dateObj, timeZone, 'yyyyMM');
  var prefix = 'EST-' + period + '-';
  var maxSeq = 0;

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var idValues = sheet.getRange(2, COL_LEAD.ID + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < idValues.length; i++) {
      var existingId = String(idValues[i][0] || '').trim();
      if (existingId.indexOf(prefix) === 0) {
        var seqStr = existingId.substring(prefix.length);
        var seqNum = parseInt(seqStr, 10);
        if (!isNaN(seqNum) && seqNum > maxSeq) {
          maxSeq = seqNum;
        }
      }
    }
  }

  var nextSeq = maxSeq + 1;
  var padded = String(nextSeq);
  while (padded.length < 3) {
    padded = '0' + padded;
  }

  return prefix + padded;
}

function normalizeLangCode_(raw) {
  var s = String(raw || 'id').trim().toLowerCase();
  if (s === 'en' || s.indexOf('en-') === 0) return 'en';
  if (s === 'zh' || s === 'zh-cn' || s === 'zh-hans' || s === 'mandarin') return 'zh-CN';
  if (s === 'ja' || s === 'jp' || s.indexOf('ja-') === 0) return 'ja';
  if (s === 'vi' || s === 'vn' || s.indexOf('vi-') === 0) return 'vi';
  if (s === 'ko' || s === 'kr' || s.indexOf('ko-') === 0) return 'ko';
  return 'id';
}

function parseNumberSafe_(val) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  var cleaned = String(val || '').replace(/[^0-9.-]/g, '');
  var parsed = Number(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

function parseBooleanSafe_(val) {
  if (val === true) return true;
  if (val === false) return false;
  var s = String(val || '').trim().toUpperCase();
  return s === 'TRUE' || s === '1' || s === 'YA' || s === 'YES';
}

function sanitizeTextInput_(text, maxLen) {
  var clean = String(text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (maxLen && clean.length > maxLen) {
    clean = clean.substring(0, maxLen).trim();
  }
  return clean;
}

function guardSpreadsheetFormula_(text) {
  var s = String(text || '');
  if (/^[=+\-@]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function normalizeWhatsAppNumber_(raw) {
  var digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '6281234567890';
  if (digits.indexOf('0') === 0) return '62' + digits.substring(1);
  return digits;
}

function formatNumberId_(num) {
  var n = Math.round(Number(num) || 0);
  var str = String(Math.abs(n));
  var parts = [];
  while (str.length > 3) {
    parts.unshift(str.slice(-3));
    str = str.slice(0, -3);
  }
  parts.unshift(str);
  return (n < 0 ? '-' : '') + parts.join('.');
}

function formatNumberIntl_(num) {
  var n = Math.round(Number(num) || 0);
  var str = String(Math.abs(n));
  var parts = [];
  while (str.length > 3) {
    parts.unshift(str.slice(-3));
    str = str.slice(0, -3);
  }
  parts.unshift(str);
  return (n < 0 ? '-' : '') + parts.join(',');
}


/**
 * ============================================================================
 * MODUL PORTFOLIO — API PUBLIK, AUTENTIKASI ADMIN, CRUD & GOOGLE DRIVE UPLOAD
 * ============================================================================
 */

/**
 * API Publik Portfolio: Mengambil data Profil, Resume, Karya (halaman awal), & Testimoni
 * dalam 6 bahasa dengan CacheService 6 jam per bahasa.
 */
function getPortfolioData(forceRefresh, lang) {
  try {
    var langCode = normalizeLangCode_(lang);
    var dataset = loadLocalizedPortfolio_(forceRefresh === true, langCode);
    if (!dataset.ok) {
      return dataset;
    }

    var pageLimit = 12;
    var initialWorks = dataset.karya.slice(0, pageLimit);

    return {
      ok: true,
      lang: langCode,
      fromCache: dataset.fromCache,
      fetchedAt: dataset.fetchedAt,
      needsPortfolioUpgrade: dataset.needsPortfolioUpgrade === true,
      profil: dataset.profil,
      resume: dataset.resume,
      karya: initialWorks,
      kategoriKarya: dataset.kategoriKarya,
      karyaMeta: {
        total: dataset.karya.length,
        offset: 0,
        limit: pageLimit,
        hasMore: dataset.karya.length > pageLimit
      },
      testimoni: dataset.testimoni,
      skills: dataset.skills || [],
      proses: dataset.proses || []
    };
  } catch (err) {
    return {
      ok: false,
      message: getLocalizedApiMessage_(normalizeLangCode_(lang), 'loadError') + ' (' + err.message + ')'
    };
  }
}

/**
 * API Backend Filter Kategori, Pencarian & Pagination untuk Galeri PortfolioKarya.
 */
function queryPortfolioKarya(params) {
  try {
    var opts = params || {};
    var langCode = normalizeLangCode_(opts.lang);
    var dataset = loadLocalizedPortfolio_(false, langCode);
    if (!dataset.ok) {
      return dataset;
    }

    var kategori = String(opts.kategori || 'Semua').trim();
    var keyword = String(opts.keyword || '').trim().toLowerCase();
    var limit = parseInt(opts.limit, 10);
    var offset = parseInt(opts.offset, 10);
    if (isNaN(limit) || limit < 1 || limit > 50) limit = 12;
    if (isNaN(offset) || offset < 0) offset = 0;

    var allLabelLower = String(SUPPORTED_LANGS[langCode].allCategory || 'Semua').toLowerCase();
    var isAll =
      !kategori ||
      kategori.toLowerCase() === 'semua' ||
      kategori.toLowerCase() === 'all' ||
      kategori.toLowerCase() === allLabelLower;

    var filtered = [];
    for (var i = 0; i < dataset.karya.length; i++) {
      var item = dataset.karya[i];
      if (!isAll) {
        var keyLow = String(item.kategoriKey || item.kategori || '').toLowerCase();
        var dispLow = String(item.kategori || '').toLowerCase();
        var targetLow = kategori.toLowerCase();
        if (keyLow !== targetLow && dispLow !== targetLow) continue;
      }
      if (keyword) {
        var hay = (
          String(item.judul || '') + ' ' +
          String(item.kategori || '') + ' ' +
          String(item.kategoriKey || '') + ' ' +
          String(item.deskripsi || '') + ' ' +
          String(item.tahun || '')
        ).toLowerCase();
        if (hay.indexOf(keyword) === -1) continue;
      }
      filtered.push(item);
    }

    var sliced = filtered.slice(offset, offset + limit);
    return {
      ok: true,
      lang: langCode,
      items: sliced,
      total: filtered.length,
      offset: offset,
      limit: limit,
      hasMore: offset + sliced.length < filtered.length
    };
  } catch (err) {
    return {
      ok: false,
      items: [],
      total: 0,
      message: getLocalizedApiMessage_(normalizeLangCode_(params && params.lang), 'queryError')
    };
  }
}

/**
 * Autentikasi Login Admin (memverifikasi username & hash SHA-256 + salt di ScriptProperties).
 */
function adminLogin(username, password) {
  try {
    var cleanUser = String(username || '').trim();
    var cleanPass = String(password || '');
    if (!cleanUser || !cleanPass) {
      return { ok: false, message: 'Username dan password wajib diisi.' };
    }

    var props = PropertiesService.getScriptProperties();
    var storedUser = String(props.getProperty('ADMIN_USERNAME') || '').trim();
    var storedSalt = String(props.getProperty('ADMIN_PASSWORD_SALT') || '');
    var storedHash = String(props.getProperty('ADMIN_PASSWORD_HASH') || '');

    if (!storedUser || !storedSalt || !storedHash) {
      return {
        ok: false,
        notConfigured: true,
        message: 'Akun admin belum diatur. Buka Google Sheets > menu "Irawan Labs Admin" > "2. Atur Username & Password Admin Portfolio" (atau jalankan setupAdminAccount di setup.gs).'
      };
    }

    var candidateHash = computeSha256Hex_(storedSalt + ':' + cleanPass);
    var userMatch = cleanUser.toLowerCase() === storedUser.toLowerCase();
    var passMatch = timingSafeEqualStr_(candidateHash, storedHash);

    if (!userMatch || !passMatch) {
      return { ok: false, message: 'Username atau password admin tidak sesuai.' };
    }

    var token = Utilities.getUuid() + '-' + Utilities.getUuid();
    var sessionData = JSON.stringify({
      username: storedUser,
      createdAt: new Date().toISOString()
    });
    CacheService.getScriptCache().put(ADMIN_SESSION_PREFIX + token, sessionData, ADMIN_SESSION_TTL);

    return {
      ok: true,
      token: token,
      username: storedUser,
      expiresInMinutes: Math.round(ADMIN_SESSION_TTL / 60)
    };
  } catch (err) {
    return { ok: false, message: 'Gagal memproses login: ' + err.message };
  }
}

/**
 * Verifikasi sesi token admin (memperpanjang durasi 2 jam bila masih valid).
 */
function adminVerifySession(token) {
  var sess = checkAdminToken_(token, true);
  if (!sess.ok) {
    return { ok: false, authenticated: false };
  }
  return { ok: true, authenticated: true, username: sess.username };
}

/**
 * Logout Admin (menghapus token sesi dari server cache).
 */
function adminLogout(token) {
  try {
    var clean = String(token || '').trim();
    if (clean) {
      CacheService.getScriptCache().remove(ADMIN_SESSION_PREFIX + clean);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

/**
 * Membaca data master Bahasa Indonesia khusus Admin Edit (agar terjemahan tidak menimpa master).
 */
function getPortfolioAdminData(token) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) {
    return { ok: false, unauthorized: true, message: auth.message };
  }
  return readBasePortfolioFromSheets_();
}

/**
 * Admin CRUD: Menyimpan perubahan pada PortfolioProfil (Intro, About, Stats, What I Do, Contact).
 */
function savePortfolioProfile(token, profileObj) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    if (!profileObj || typeof profileObj !== 'object') {
      return { ok: false, message: 'Data profil tidak valid.' };
    }
    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_PROFIL) : null;
    if (!sheet) {
      return { ok: false, needsSetup: true, message: 'Tab PortfolioProfil belum tersedia. Jalankan setupDatabase().' };
    }

    var allowedKeys = [
      'sapaan', 'nama_lengkap', 'jabatan', 'bio_singkat', 'foto_profil_url',
      'about_judul', 'about_deskripsi', 'lokasi', 'ketersediaan', 'badge_kode',
      'stat1_angka', 'stat1_label', 'stat2_angka', 'stat2_label',
      'stat3_angka', 'stat3_label', 'stat4_angka', 'stat4_label',
      'layanan1_judul', 'layanan1_desc', 'layanan1_ikon',
      'layanan2_judul', 'layanan2_desc', 'layanan2_ikon',
      'layanan3_judul', 'layanan3_desc', 'layanan3_ikon',
      'kontak_intro', 'kontak_email', 'kontak_telepon', 'kontak_website', 'kontak_penutup'
    ];
    var allowedMap = {};
    for (var a = 0; a < allowedKeys.length; a++) allowedMap[allowedKeys[a]] = true;

    var lastRow = sheet.getLastRow();
    var keyToRow = {};
    if (lastRow > 1) {
      var keyRows = sheet.getRange(2, COL_P_PROFIL.KUNCI + 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < keyRows.length; i++) {
        var k = String(keyRows[i][0] || '').trim();
        if (k) keyToRow[k] = i + 2;
      }
    }

    var incomingKeys = Object.keys(profileObj);
    var rowsToAppend = [];
    for (var j = 0; j < incomingKeys.length; j++) {
      var key = incomingKeys[j];
      if (!allowedMap[key]) continue;
      var maxLen = 1200;
      var cleanVal = key === 'foto_profil_url'
        ? sanitizeImageSource_(profileObj[key])
        : (key.indexOf('url') !== -1
          ? sanitizeUrlInput_(profileObj[key])
          : guardSpreadsheetFormula_(sanitizeTextInput_(profileObj[key], maxLen)));

      if (keyToRow[key]) {
        var targetCell = sheet.getRange(keyToRow[key], COL_P_PROFIL.NILAI + 1);
        if (/^(stat[1-4]_angka|kontak_telepon)$/.test(key) && typeof targetCell.setNumberFormat === 'function') {
          targetCell.setNumberFormat('@');
        }
        targetCell.setValue(cleanVal);
      } else {
        rowsToAppend.push([key, cleanVal, 'Ditambahkan via Editor Admin']);
      }
    }

    if (rowsToAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, 3).setValues(rowsToAppend);
    }

    clearPortfolioCache_();
    return { ok: true, message: 'Profil & informasi Portfolio berhasil diperbarui.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan profil: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

/**
 * Admin CRUD: Tambah / Edit item PortfolioResume (Education / Experience).
 */
function savePortfolioResumeItem(token, item) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var payload = item || {};
    var tipe = String(payload.tipe || 'Experience').trim() === 'Education' ? 'Education' : 'Experience';
    var periode = sanitizeTextInput_(payload.periode || '', 60);
    var judul = sanitizeTextInput_(payload.judul || '', 150);
    var instansi = sanitizeTextInput_(payload.instansi || '', 150);
    var deskripsi = sanitizeTextInput_(payload.deskripsi || '', 600);
    var urutan = parseInt(payload.urutan, 10);
    if (isNaN(urutan) || urutan < 1) urutan = 99;

    if (!judul || !periode) {
      return { ok: false, message: 'Periode dan judul resume wajib diisi.' };
    }

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_RESUME) : null;
    if (!sheet) return { ok: false, needsSetup: true, message: 'Tab PortfolioResume belum tersedia.' };

    var id = String(payload.id || '').trim();
    var existingRow = id ? findRowIndexById_(sheet, COL_P_RESUME.ID, id) : -1;

    if (existingRow === -1) {
      var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      id = generateNextSequentialId_(sheet, COL_P_RESUME.ID, 'RES', new Date(), tz);
      existingRow = sheet.getLastRow() + 1;
    }

    var rowValues = [
      id,
      tipe,
      guardSpreadsheetFormula_(periode),
      guardSpreadsheetFormula_(judul),
      guardSpreadsheetFormula_(instansi),
      guardSpreadsheetFormula_(deskripsi),
      urutan
    ];
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);

    clearPortfolioCache_();
    return { ok: true, id: id, message: 'Item resume berhasil disimpan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan resume: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function deletePortfolioResumeItem(token, id) {
  return deleteRowByIdProtected_(token, SHEET_NAMES.P_RESUME, COL_P_RESUME.ID, id, 'Item resume berhasil dihapus.');
}

/**
 * Admin CRUD: Tambah / Edit item PortfolioKarya.
 */
function savePortfolioWorkItem(token, item) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var payload = item || {};
    var judul = sanitizeTextInput_(payload.judul || '', 160);
    var kategori = sanitizeTextInput_(payload.kategori || 'Web Apps', 60) || 'Web Apps';
    var gambarUrl = sanitizeImageSource_(payload.gambarUrl || '');
    var deskripsi = sanitizeTextInput_(payload.deskripsi || '', 700);
    var tautanDemo = sanitizeUrlInput_(payload.tautanDemo || '');
    var videoUrl = sanitizeUrlInput_(payload.videoUrl || '');
    var tahun = sanitizeTextInput_(payload.tahun || String(new Date().getFullYear()), 20);
    var urutan = parseInt(payload.urutan, 10);
    if (isNaN(urutan) || urutan < 1) urutan = 99;

    if (!judul) {
      return { ok: false, message: 'Judul karya wajib diisi.' };
    }

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_KARYA) : null;
    if (!sheet) return { ok: false, needsSetup: true, message: 'Tab PortfolioKarya belum tersedia.' };

    // Auto-upgrade header kolom ke-9 (video_url) secara aman jika sheet lama baru punya 8 kolom
    if (sheet.getLastColumn() < 9) {
      sheet.getRange(1, 9, 1, 1).setValues([['video_url']]);
    }

    var id = String(payload.id || '').trim();
    var existingRow = id ? findRowIndexById_(sheet, COL_P_KARYA.ID, id) : -1;

    if (existingRow === -1) {
      var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      id = generateNextSequentialId_(sheet, COL_P_KARYA.ID, 'PRJ', new Date(), tz);
      existingRow = sheet.getLastRow() + 1;
    }

    var rowValues = [
      id,
      guardSpreadsheetFormula_(judul),
      guardSpreadsheetFormula_(kategori),
      gambarUrl,
      guardSpreadsheetFormula_(deskripsi),
      tautanDemo,
      guardSpreadsheetFormula_(tahun),
      urutan,
      videoUrl
    ];
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);

    clearPortfolioCache_();
    return { ok: true, id: id, message: 'Karya portfolio berhasil disimpan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan karya: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function deletePortfolioWorkItem(token, id) {
  return deleteRowByIdProtected_(token, SHEET_NAMES.P_KARYA, COL_P_KARYA.ID, id, 'Karya portfolio berhasil dihapus.');
}

/**
 * Admin CRUD: Tambah / Edit item PortfolioTestimoni.
 */
function savePortfolioTestimonialItem(token, item) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var payload = item || {};
    var nama = sanitizeTextInput_(payload.nama || '', 120);
    var jabatan = sanitizeTextInput_(payload.jabatan || '', 150);
    var kutipan = sanitizeTextInput_(payload.kutipan || '', 600);
    var rating = parseInt(payload.rating, 10);
    if (isNaN(rating) || rating < 1) rating = 5;
    if (rating > 5) rating = 5;
    var fotoUrl = sanitizeImageSource_(payload.fotoUrl || '');
    var urutan = parseInt(payload.urutan, 10);
    if (isNaN(urutan) || urutan < 1) urutan = 99;

    if (!nama || !kutipan) {
      return { ok: false, message: 'Nama klien dan kutipan testimoni wajib diisi.' };
    }

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_TESTI) : null;
    if (!sheet) return { ok: false, needsSetup: true, message: 'Tab PortfolioTestimoni belum tersedia.' };

    var id = String(payload.id || '').trim();
    var existingRow = id ? findRowIndexById_(sheet, COL_P_TESTI.ID, id) : -1;

    if (existingRow === -1) {
      var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      id = generateNextSequentialId_(sheet, COL_P_TESTI.ID, 'TST', new Date(), tz);
      existingRow = sheet.getLastRow() + 1;
    }

    var rowValues = [
      id,
      guardSpreadsheetFormula_(nama),
      guardSpreadsheetFormula_(jabatan),
      guardSpreadsheetFormula_(kutipan),
      rating,
      fotoUrl,
      urutan
    ];
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);

    clearPortfolioCache_();
    return { ok: true, id: id, message: 'Testimoni klien berhasil disimpan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan testimoni: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function deletePortfolioTestimonialItem(token, id) {
  return deleteRowByIdProtected_(token, SHEET_NAMES.P_TESTI, COL_P_TESTI.ID, id, 'Testimoni berhasil dihapus.');
}

/**
 * Admin CRUD: Tambah / Edit item PortfolioSkill (My Expertise progress bar %).
 */
function savePortfolioSkillItem(token, item) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var payload = item || {};
    var nama = sanitizeTextInput_(payload.nama || '', 120);
    var persentase = parseInt(payload.persentase, 10);
    if (isNaN(persentase) || persentase < 1) persentase = 80;
    if (persentase > 100) persentase = 100;
    var urutan = parseInt(payload.urutan, 10);
    if (isNaN(urutan) || urutan < 1) urutan = 99;

    if (!nama) {
      return { ok: false, message: 'Nama keahlian wajib diisi.' };
    }

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_SKILL) : null;
    if (!sheet) {
      return {
        ok: false,
        needsSetup: true,
        message: 'Tab PortfolioSkill belum tersedia. Jalankan menu Google Sheets "Irawan Labs Admin > 1. Inisialisasi / Migrasi Aman Database".'
      };
    }

    var id = String(payload.id || '').trim();
    var existingRow = id ? findRowIndexById_(sheet, COL_P_SKILL.ID, id) : -1;

    if (existingRow === -1) {
      var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      id = generateNextSequentialId_(sheet, COL_P_SKILL.ID, 'SKL', new Date(), tz);
      existingRow = sheet.getLastRow() + 1;
    }

    var rowValues = [
      id,
      guardSpreadsheetFormula_(nama),
      persentase,
      urutan
    ];
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);

    clearPortfolioCache_();
    return { ok: true, id: id, message: 'Keahlian (My Expertise) berhasil disimpan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan keahlian: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function deletePortfolioSkillItem(token, id) {
  return deleteRowByIdProtected_(token, SHEET_NAMES.P_SKILL, COL_P_SKILL.ID, id, 'Item keahlian berhasil dihapus.');
}

/**
 * Admin CRUD: Tambah / Edit item PortfolioProses (My Work Process 01-06).
 */
function savePortfolioProcessItem(token, item) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var payload = item || {};
    var nomor = sanitizeTextInput_(payload.nomor || '', 12);
    var judul = sanitizeTextInput_(payload.judul || '', 90);
    var deskripsi = sanitizeTextInput_(payload.deskripsi || '', 450);
    var allowedIcons = { search: true, clipboard: true, pen: true, code: true, shield: true, rocket: true, layers: true, zap: true };
    var rawIcon = String(payload.ikonKey || 'code').trim().toLowerCase();
    var ikonKey = allowedIcons[rawIcon] ? rawIcon : 'code';
    var urutan = parseInt(payload.urutan, 10);
    if (isNaN(urutan) || urutan < 1) urutan = 99;

    if (!judul) {
      return { ok: false, message: 'Judul langkah proses kerja wajib diisi.' };
    }
    if (!nomor) {
      nomor = urutan < 10 ? ('0' + urutan) : String(urutan);
    }

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(SHEET_NAMES.P_PROSES) : null;
    if (!sheet) {
      return {
        ok: false,
        needsSetup: true,
        message: 'Tab PortfolioProses belum tersedia. Jalankan menu Google Sheets "Irawan Labs Admin > 1. Inisialisasi / Migrasi Aman Database".'
      };
    }

    var id = String(payload.id || '').trim();
    var existingRow = id ? findRowIndexById_(sheet, COL_P_PROSES.ID, id) : -1;

    if (existingRow === -1) {
      var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      id = generateNextSequentialId_(sheet, COL_P_PROSES.ID, 'PRC', new Date(), tz);
      existingRow = sheet.getLastRow() + 1;
    }

    var rowValues = [
      id,
      guardSpreadsheetFormula_(nomor),
      guardSpreadsheetFormula_(judul),
      guardSpreadsheetFormula_(deskripsi),
      ikonKey,
      urutan
    ];
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);

    clearPortfolioCache_();
    return { ok: true, id: id, message: 'Langkah proses kerja berhasil disimpan.' };
  } catch (err) {
    return { ok: false, message: 'Gagal menyimpan proses kerja: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function deletePortfolioProcessItem(token, id) {
  return deleteRowByIdProtected_(token, SHEET_NAMES.P_PROSES, COL_P_PROSES.ID, id, 'Langkah proses kerja berhasil dihapus.');
}

/**
 * Admin Upload Gambar Hybrid (Laptop & HP):
 * 1. Utama (HD): Menyimpan file ke folder Google Drive `IrawanLabsPortfolioMedia` -> URL `https://lh3.googleusercontent.com/d/<FILE_ID>`.
 * 2. Fallback Otomatis (Tanpa Izin Drive): Jika izin DriveApp belum diaktifkan, mengembalikan Data URI terkompresi aman (<= 45.000 karakter)
 *    agar upload dari file Laptop/HP tetap 100% langsung berhasil tersimpan ke Google Sheets.
 */
function uploadPortfolioImage(token, payload) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  try {
    var input = payload || {};
    var mimeType = String(input.mimeType || 'image/jpeg').trim().toLowerCase();
    var allowedMimes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!allowedMimes[mimeType]) {
      return { ok: false, message: 'Format gambar harus JPG, PNG, atau WEBP.' };
    }

    var rawInput = String(input.base64Data || '').trim();
    var base64Raw = rawInput;
    if (base64Raw.indexOf(',') !== -1) {
      base64Raw = base64Raw.split(',')[1];
    }
    if (!base64Raw) {
      return { ok: false, message: 'Data gambar kosong.' };
    }

    var bytes = Utilities.base64Decode(base64Raw);
    if (bytes.length > 3 * 1024 * 1024) {
      return { ok: false, message: 'Ukuran gambar maksimal 3 MB setelah kompresi.' };
    }

    var safeBaseName = String(input.fileName || 'portfolio-img')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .substring(0, 48) || 'portfolio-img';
    var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyyMMdd-HHmmss');
    var finalName = safeBaseName + '-' + ts + '.' + allowedMimes[mimeType];

    // Siapkan fallback inline Data URI tervalidasi (<= 45.000 char agar aman di sel Google Sheets)
    var fallbackUrl = sanitizeImageSource_(input.inlineFallback || '');
    if (!fallbackUrl && rawInput.indexOf('data:image/') === 0) {
      fallbackUrl = sanitizeImageSource_(rawInput);
    }

    try {
      var folderInfo = ensurePortfolioMediaFolder_();
      var folder = DriveApp.getFolderById(folderInfo.id);
      var blob = Utilities.newBlob(bytes, mimeType, finalName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      var fileId = file.getId();
      var publicUrl = 'https://lh3.googleusercontent.com/d/' + fileId;

      return {
        ok: true,
        storage: 'drive',
        fileId: fileId,
        fileName: finalName,
        url: publicUrl
      };
    } catch (driveErr) {
      if (fallbackUrl) {
        return {
          ok: true,
          storage: 'inline',
          fileName: finalName,
          url: fallbackUrl,
          driveNotice: driveErr.message
        };
      }
      return {
        ok: false,
        message: 'Gagal mengunggah gambar ke Google Drive: ' + driveErr.message
      };
    }
  } catch (err) {
    return {
      ok: false,
      message: 'Gagal memproses gambar: ' + err.message
    };
  }
}

/**
 * Admin Upload Video Demo Karya (Laptop & HP -> Google Drive):
 * Menyimpan file video (.mp4 / .webm / .mov, maks. 15 MB) ke folder Google Drive `IrawanLabsPortfolioMedia`
 * dengan akses baca publik dan mengembalikan URL Drive agar siap disisipkan ke PortfolioKarya.
 */
function uploadPortfolioVideo(token, payload) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  try {
    var input = payload || {};
    var rawMime = String(input.mimeType || '').trim().toLowerCase();
    var rawFileName = String(input.fileName || 'portfolio-video').trim();
    var allowedMimes = {
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
      'video/x-m4v': 'm4v'
    };
    var ext = allowedMimes[rawMime] || '';
    var mimeType = rawMime;

    if (!ext) {
      if (/\.webm$/i.test(rawFileName)) { ext = 'webm'; mimeType = 'video/webm'; }
      else if (/\.mov$/i.test(rawFileName)) { ext = 'mov'; mimeType = 'video/quicktime'; }
      else if (/\.(mp4|m4v)$/i.test(rawFileName)) { ext = 'mp4'; mimeType = 'video/mp4'; }
    }
    if (!ext) {
      return { ok: false, message: 'Format video harus MP4, WEBM, atau MOV.' };
    }

    var rawInput = String(input.base64Data || '').trim();
    var base64Raw = rawInput;
    if (base64Raw.indexOf(',') !== -1) {
      base64Raw = base64Raw.split(',')[1];
    }
    if (!base64Raw) {
      return { ok: false, message: 'Data video kosong.' };
    }

    var bytes = Utilities.base64Decode(base64Raw);
    if (bytes.length > 15 * 1024 * 1024) {
      return { ok: false, message: 'Ukuran video maksimal 15 MB untuk upload langsung. Gunakan link YouTube / Google Drive untuk file lebih besar.' };
    }

    var safeBaseName = rawFileName
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .substring(0, 48) || 'portfolio-video';
    var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyyMMdd-HHmmss');
    var finalName = safeBaseName + '-' + ts + '.' + ext;

    try {
      var folderInfo = ensurePortfolioMediaFolder_();
      var folder = DriveApp.getFolderById(folderInfo.id);
      var blob = Utilities.newBlob(bytes, mimeType, finalName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      var fileId = file.getId();
      return {
        ok: true,
        storage: 'drive',
        fileId: fileId,
        fileName: finalName,
        url: 'https://drive.google.com/file/d/' + fileId + '/view',
        previewUrl: 'https://drive.google.com/file/d/' + fileId + '/preview'
      };
    } catch (driveErr) {
      return {
        ok: false,
        needsDriveAuth: true,
        message: 'Izin Google Drive belum aktif atau gagal unggah (' + driveErr.message + '). Buka Google Sheets -> menu Irawan Labs Admin -> 3. Aktifkan Izin Upload Google Drive, lalu ulangi.'
      };
    }
  } catch (err) {
    return {
      ok: false,
      message: 'Gagal memproses video: ' + err.message
    };
  }
}

/**
 * Memastikan folder media Portfolio di Google Drive tersedia dan menyimpan ID-nya di ScriptProperties.
 */
function ensurePortfolioMediaFolder_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = String(props.getProperty('PORTFOLIO_MEDIA_FOLDER_ID') || '').trim();

  if (savedId) {
    try {
      var existing = DriveApp.getFolderById(savedId);
      if (existing && !existing.isTrashed()) {
        return { id: existing.getId(), name: existing.getName() };
      }
    } catch (e) {
      // Folder lama dihapus / tidak bisa diakses -> buat baru di bawah
    }
  }

  var it = DriveApp.getFoldersByName(PORTFOLIO_MEDIA_FOLDER_NAME);
  while (it.hasNext()) {
    var candidate = it.next();
    if (!candidate.isTrashed()) {
      props.setProperty('PORTFOLIO_MEDIA_FOLDER_ID', candidate.getId());
      return { id: candidate.getId(), name: candidate.getName() };
    }
  }

  var created = DriveApp.createFolder(PORTFOLIO_MEDIA_FOLDER_NAME);
  props.setProperty('PORTFOLIO_MEDIA_FOLDER_ID', created.getId());
  return { id: created.getId(), name: created.getName() };
}

/**
 * === INTERNAL HELPERS PORTFOLIO & KEAMANAN ===
 */
function checkAdminToken_(token, renewTtl) {
  var clean = String(token || '').trim();
  if (!clean) {
    return { ok: false, message: 'Sesi admin diperlukan. Silakan login terlebih dahulu.' };
  }
  try {
    var cache = CacheService.getScriptCache();
    var raw = cache.get(ADMIN_SESSION_PREFIX + clean);
    if (!raw) {
      return { ok: false, message: 'Sesi admin telah berakhir. Silakan login kembali.' };
    }
    var parsed = JSON.parse(raw);
    if (renewTtl) {
      cache.put(ADMIN_SESSION_PREFIX + clean, raw, ADMIN_SESSION_TTL);
    }
    return { ok: true, username: parsed.username || 'admin' };
  } catch (err) {
    return { ok: false, message: 'Validasi sesi gagal.' };
  }
}

function timingSafeEqualStr_(a, b) {
  var s1 = String(a || '');
  var s2 = String(b || '');
  if (s1.length !== s2.length) return false;
  var diff = 0;
  for (var i = 0; i < s1.length; i++) {
    diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  }
  return diff === 0;
}

function findRowIndexById_(sheet, idColIdx, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  var vals = sheet.getRange(2, idColIdx + 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === targetId) {
      return i + 2;
    }
  }
  return -1;
}

function deleteRowByIdProtected_(token, sheetName, idColIdx, id, successMsg) {
  var auth = checkAdminToken_(token, true);
  if (!auth.ok) return { ok: false, unauthorized: true, message: auth.message };

  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var cleanId = String(id || '').trim();
    if (!cleanId) return { ok: false, message: 'ID item tidak ditemukan.' };

    lock.waitLock(15000);
    locked = true;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName(sheetName) : null;
    if (!sheet) return { ok: false, message: 'Tab ' + sheetName + ' tidak ditemukan.' };

    var rowIdx = findRowIndexById_(sheet, idColIdx, cleanId);
    if (rowIdx === -1) return { ok: false, message: 'Data dengan ID ' + cleanId + ' tidak ditemukan.' };

    sheet.deleteRow(rowIdx);
    clearPortfolioCache_();
    return { ok: true, message: successMsg };
  } catch (err) {
    return { ok: false, message: 'Gagal menghapus data: ' + err.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function generateNextSequentialId_(sheet, idColIdx, prefixWord, dateObj, timeZone) {
  var period = Utilities.formatDate(dateObj, timeZone, 'yyyyMM');
  var prefix = prefixWord + '-' + period + '-';
  var maxSeq = 0;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var idValues = sheet.getRange(2, idColIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < idValues.length; i++) {
      var existingId = String(idValues[i][0] || '').trim();
      if (existingId.indexOf(prefix) === 0) {
        var seqNum = parseInt(existingId.substring(prefix.length), 10);
        if (!isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
      }
    }
  }
  var padded = String(maxSeq + 1);
  while (padded.length < 3) padded = '0' + padded;
  return prefix + padded;
}

function sanitizeUrlInput_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  if (s.length > 1000) s = s.substring(0, 1000);
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

/**
 * Sanitasi aman untuk sumber gambar: menerima URL publik https/http ATAU Data URI gambar
 * terkompresi (JPEG/PNG/WEBP <= 45.000 karakter agar aman di sel Google Sheets).
 */
function sanitizeImageSource_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) {
    return s.length > 1000 ? s.substring(0, 1000) : s;
  }
  if (s.length <= 45000 && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
    return s;
  }
  return '';
}

function loadLocalizedPortfolio_(forceRefresh, langCode) {
  var cache = CacheService.getScriptCache();
  var cacheKey = CACHE_KEY_PORTFOLIO_PREFIX + langCode;

  if (!forceRefresh) {
    try {
      var cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        var parsed = JSON.parse(cachedRaw);
        if (parsed && parsed.ok) {
          parsed.fromCache = true;
          return parsed;
        }
      }
    } catch (e) {}
  }

  var base = langCode === 'id'
    ? readBasePortfolioFromSheets_()
    : loadLocalizedPortfolio_(forceRefresh, 'id');

  if (!base.ok) return base;

  var finalPayload = langCode === 'id' ? base : translatePortfolioBatch_(base, langCode);

  try {
    var serialized = JSON.stringify(finalPayload);
    if (serialized.length < 95000) {
      cache.put(cacheKey, serialized, CACHE_TTL_SECONDS);
    }
  } catch (e) {}

  return finalPayload;
}

function readBasePortfolioFromSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    return { ok: false, needsSetup: true, message: 'Spreadsheet aktif tidak terhubung.' };
  }

  var profilSheet = ss.getSheetByName(SHEET_NAMES.P_PROFIL);
  var resumeSheet = ss.getSheetByName(SHEET_NAMES.P_RESUME);
  var karyaSheet = ss.getSheetByName(SHEET_NAMES.P_KARYA);
  var testiSheet = ss.getSheetByName(SHEET_NAMES.P_TESTI);

  var missing = [];
  if (!profilSheet) missing.push(SHEET_NAMES.P_PROFIL);
  if (!resumeSheet) missing.push(SHEET_NAMES.P_RESUME);
  if (!karyaSheet) missing.push(SHEET_NAMES.P_KARYA);
  if (!testiSheet) missing.push(SHEET_NAMES.P_TESTI);

  if (missing.length > 0) {
    return {
      ok: false,
      needsSetup: true,
      message: 'Tab Portfolio belum dibuat (' + missing.join(', ') + '). Jalankan setupDatabase() di setup.gs atau lewat menu Google Sheets "Irawan Labs Admin".'
    };
  }

  var profilMap = readSettingRows_(profilSheet);
  var resumeList = readPortfolioResumeRows_(resumeSheet);
  var karyaRes = readPortfolioKaryaRows_(karyaSheet);
  var testiList = readPortfolioTestimoniRows_(testiSheet);
  var skillSheet = ss.getSheetByName(SHEET_NAMES.P_SKILL);
  var prosesSheet = ss.getSheetByName(SHEET_NAMES.P_PROSES);
  var skillList = skillSheet ? readPortfolioSkillRows_(skillSheet) : [];
  var prosesList = prosesSheet ? readPortfolioProcessRows_(prosesSheet) : [];
  var needsPortfolioUpgrade = !skillSheet || !prosesSheet;

  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  return {
    ok: true,
    lang: 'id',
    fromCache: false,
    fetchedAt: Utilities.formatDate(new Date(), tz, 'dd MMM yyyy, HH:mm') + ' WIB',
    needsPortfolioUpgrade: needsPortfolioUpgrade,
    profil: profilMap,
    resume: resumeList,
    karya: karyaRes.items,
    kategoriKarya: karyaRes.categories,
    testimoni: testiList,
    skills: skillList,
    proses: prosesList
  };
}

function readPortfolioResumeRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var vals = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 7)).getValues();
  var items = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var id = String(row[COL_P_RESUME.ID] || '').trim();
    var judul = String(row[COL_P_RESUME.JUDUL] || '').trim();
    if (!id || !judul) continue;
    items.push({
      id: id,
      tipe: String(row[COL_P_RESUME.TIPE] || 'Experience').trim() === 'Education' ? 'Education' : 'Experience',
      periode: String(row[COL_P_RESUME.PERIODE] || '').trim(),
      judul: judul,
      instansi: String(row[COL_P_RESUME.INSTANSI] || '').trim(),
      deskripsi: String(row[COL_P_RESUME.DESKRIPSI] || '').trim(),
      urutan: parseNumberSafe_(row[COL_P_RESUME.URUTAN]) || 99
    });
  }
  items.sort(function (a, b) { return a.urutan - b.urutan; });
  return items;
}

function readPortfolioKaryaRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return { items: [], categories: [{ key: 'Semua', label: 'Semua' }] };
  }
  var vals = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 9)).getValues();
  var items = [];
  var catMap = {};
  var categories = [{ key: 'Semua', label: 'Semua' }];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var id = String(row[COL_P_KARYA.ID] || '').trim();
    var judul = String(row[COL_P_KARYA.JUDUL] || '').trim();
    if (!id || !judul) continue;
    var kategori = String(row[COL_P_KARYA.KATEGORI] || 'Web Apps').trim() || 'Web Apps';
    if (!catMap[kategori.toLowerCase()]) {
      catMap[kategori.toLowerCase()] = true;
      categories.push({ key: kategori, label: kategori });
    }
    items.push({
      id: id,
      judul: judul,
      kategori: kategori,
      kategoriKey: kategori,
      gambarUrl: String(row[COL_P_KARYA.GAMBAR_URL] || '').trim(),
      deskripsi: String(row[COL_P_KARYA.DESKRIPSI] || '').trim(),
      tautanDemo: String(row[COL_P_KARYA.TAUTAN_DEMO] || '').trim(),
      tahun: String(row[COL_P_KARYA.TAHUN] || '').trim(),
      urutan: parseNumberSafe_(row[COL_P_KARYA.URUTAN]) || 99,
      videoUrl: String(row[COL_P_KARYA.VIDEO_URL] || '').trim()
    });
  }
  items.sort(function (a, b) { return a.urutan - b.urutan; });
  return { items: items, categories: categories };
}

function readPortfolioTestimoniRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var vals = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 7)).getValues();
  var items = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var id = String(row[COL_P_TESTI.ID] || '').trim();
    var nama = String(row[COL_P_TESTI.NAMA] || '').trim();
    if (!id || !nama) continue;
    var rating = parseInt(row[COL_P_TESTI.RATING], 10);
    if (isNaN(rating) || rating < 1) rating = 5;
    if (rating > 5) rating = 5;
    items.push({
      id: id,
      nama: nama,
      jabatan: String(row[COL_P_TESTI.JABATAN] || '').trim(),
      kutipan: String(row[COL_P_TESTI.KUTIPAN] || '').trim(),
      rating: rating,
      fotoUrl: String(row[COL_P_TESTI.FOTO_URL] || '').trim(),
      urutan: parseNumberSafe_(row[COL_P_TESTI.URUTAN]) || 99
    });
  }
  items.sort(function (a, b) { return a.urutan - b.urutan; });
  return items;
}

function readPortfolioSkillRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var vals = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 4)).getValues();
  var items = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var id = String(row[COL_P_SKILL.ID] || '').trim();
    var nama = String(row[COL_P_SKILL.NAMA] || '').trim();
    if (!id || !nama) continue;
    var pct = parseInt(row[COL_P_SKILL.PERSENTASE], 10);
    if (isNaN(pct) || pct < 1) pct = 80;
    if (pct > 100) pct = 100;
    items.push({
      id: id,
      nama: nama,
      persentase: pct,
      urutan: parseNumberSafe_(row[COL_P_SKILL.URUTAN]) || 99
    });
  }
  items.sort(function (a, b) { return a.urutan - b.urutan; });
  return items;
}

function readPortfolioProcessRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var vals = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 6)).getValues();
  var items = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var id = String(row[COL_P_PROSES.ID] || '').trim();
    var judul = String(row[COL_P_PROSES.JUDUL] || '').trim();
    if (!id || !judul) continue;
    var ur = parseNumberSafe_(row[COL_P_PROSES.URUTAN]) || (i + 1);
    var nomor = String(row[COL_P_PROSES.NOMOR] || '').trim();
    if (!nomor) nomor = ur < 10 ? ('0' + ur) : String(ur);
    items.push({
      id: id,
      nomor: nomor,
      judul: judul,
      deskripsi: String(row[COL_P_PROSES.DESKRIPSI] || '').trim(),
      ikonKey: String(row[COL_P_PROSES.IKON_KEY] || 'code').trim().toLowerCase() || 'code',
      urutan: ur
    });
  }
  items.sort(function (a, b) { return a.urutan - b.urutan; });
  return items;
}

function translatePortfolioBatch_(baseDataset, langCode) {
  var cloned = JSON.parse(JSON.stringify(baseDataset));
  cloned.lang = langCode;
  cloned.fromCache = false;
  cloned.skills = Array.isArray(cloned.skills) ? cloned.skills : [];
  cloned.proses = Array.isArray(cloned.proses) ? cloned.proses : [];
  if (cloned.fetchedAt) {
    cloned.fetchedAt = String(cloned.fetchedAt).replace(/\s+WIB$/, ' GMT+7');
  }

  var langCfg = SUPPORTED_LANGS[langCode];
  if (!langCfg || langCode === 'id') return cloned;

  var entries = [];
  function pushEntry(text, setter) {
    var s = String(text || '').trim();
    if (!s) return;
    entries.push({ text: s, setter: setter });
  }

  // 1. Profil keys yang boleh diterjemahkan (JANGAN terjemahkan nama_lengkap, url, email, telepon, website, angka statistik)
  var profilKeys = [
    'sapaan', 'jabatan', 'bio_singkat', 'about_judul', 'about_deskripsi',
    'lokasi', 'ketersediaan', 'badge_kode',
    'stat1_label', 'stat2_label', 'stat3_label', 'stat4_label',
    'layanan1_judul', 'layanan1_desc', 'layanan2_judul', 'layanan2_desc', 'layanan3_judul', 'layanan3_desc',
    'kontak_intro', 'kontak_penutup'
  ];
  for (var p = 0; p < profilKeys.length; p++) {
    (function (k) {
      if (cloned.profil && cloned.profil[k]) {
        pushEntry(cloned.profil[k], function (tr) { cloned.profil[k] = tr; });
      }
    })(profilKeys[p]);
  }

  // 2. Resume
  for (var r = 0; r < cloned.resume.length; r++) {
    (function (idx) {
      pushEntry(cloned.resume[idx].judul, function (tr) { cloned.resume[idx].judul = tr; });
      pushEntry(cloned.resume[idx].instansi, function (tr) { cloned.resume[idx].instansi = tr; });
      pushEntry(cloned.resume[idx].deskripsi, function (tr) { cloned.resume[idx].deskripsi = tr; });
    })(r);
  }

  // 3. Karya + kategori
  var catMap = {};
  for (var k = 0; k < cloned.karya.length; k++) {
    (function (idx) {
      var item = cloned.karya[idx];
      pushEntry(item.judul, function (tr) { item.judul = tr; });
      pushEntry(item.deskripsi, function (tr) { item.deskripsi = tr; });
      var cKey = item.kategoriKey || item.kategori;
      if (cKey && !catMap[cKey]) {
        catMap[cKey] = cKey;
        pushEntry(cKey, function (tr) { catMap[cKey] = tr; });
      }
    })(k);
  }

  // 4. Testimoni (jangan terjemahkan nama orang)
  for (var t = 0; t < cloned.testimoni.length; t++) {
    (function (idx) {
      pushEntry(cloned.testimoni[idx].jabatan, function (tr) { cloned.testimoni[idx].jabatan = tr; });
      pushEntry(cloned.testimoni[idx].kutipan, function (tr) { cloned.testimoni[idx].kutipan = tr; });
    })(t);
  }

  // 5. Skills (My Expertise)
  for (var sk = 0; sk < cloned.skills.length; sk++) {
    (function (idx) {
      pushEntry(cloned.skills[idx].nama, function (tr) { cloned.skills[idx].nama = tr; });
    })(sk);
  }

  // 6. Proses Kerja (My Work Process 01-06)
  for (var pr = 0; pr < cloned.proses.length; pr++) {
    (function (idx) {
      pushEntry(cloned.proses[idx].judul, function (tr) { cloned.proses[idx].judul = tr; });
      pushEntry(cloned.proses[idx].deskripsi, function (tr) { cloned.proses[idx].deskripsi = tr; });
    })(pr);
  }

  try {
    if (typeof LanguageApp === 'undefined' || !LanguageApp || typeof LanguageApp.translate !== 'function') {
      throw new Error('LanguageApp tidak tersedia.');
    }
    var chunkHtml = '';
    var chunkIndices = [];
    var maxChars = 3500;

    function flushChunk() {
      if (chunkIndices.length === 0) return;
      var translatedHtml = LanguageApp.translate(chunkHtml, 'id', langCfg.translateTo, { contentType: 'html' });
      var parsed = parseTranslatedHtmlBlocks_(translatedHtml);
      for (var ci = 0; ci < chunkIndices.length; ci++) {
        var eIdx = chunkIndices[ci];
        if (parsed[eIdx] !== undefined && parsed[eIdx] !== '') {
          entries[eIdx].setter(parsed[eIdx]);
        }
      }
      chunkHtml = '';
      chunkIndices = [];
    }

    for (var e = 0; e < entries.length; e++) {
      var block = '<p id="t' + e + '">' + escapeHtmlBasic_(entries[e].text) + '</p>';
      if (chunkHtml.length + block.length > maxChars && chunkIndices.length > 0) {
        flushChunk();
      }
      chunkHtml += block;
      chunkIndices.push(e);
    }
    flushChunk();

    for (var cs = 0; cs < cloned.karya.length; cs++) {
      var kKey = cloned.karya[cs].kategoriKey || cloned.karya[cs].kategori;
      if (catMap[kKey]) cloned.karya[cs].kategori = catMap[kKey];
    }

    var nextCats = [{ key: 'Semua', label: langCfg.allCategory }];
    for (var ck = 0; ck < cloned.kategoriKarya.length; ck++) {
      var rawKey = typeof cloned.kategoriKarya[ck] === 'string'
        ? cloned.kategoriKarya[ck]
        : cloned.kategoriKarya[ck].key;
      if (String(rawKey).toLowerCase() === 'semua') continue;
      nextCats.push({ key: rawKey, label: catMap[rawKey] || rawKey });
    }
    cloned.kategoriKarya = nextCats;
  } catch (err) {
    if (cloned.kategoriKarya && cloned.kategoriKarya.length > 0) {
      cloned.kategoriKarya[0] = { key: 'Semua', label: langCfg.allCategory };
    }
  }

  return cloned;
}

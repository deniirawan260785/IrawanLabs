/**
 * ============================================================================
 * IRAWAN LABS — AUTO PUSH & SMART DEPLOY (clasp v3)
 * ============================================================================
 * Mode Penggunaan:
 * 1. Push + Smart Deploy sekali jalan : node auto-deploy.js (atau klik auto-deploy.cmd)
 * 2. Auto Push real-time saat save    : node auto-deploy.js --watch (atau klik watch-auto-push.cmd)
 *
 * Logika Smart Deploy:
 * - Menjalankan `clasp push --force` (hanya file yang diizinkan di .claspignore).
 * - Membaca daftar deployment via `clasp list-deployments`:
 *   * Jika BELUM ada deployment berversi (hanya @HEAD) -> New Deployment (`clasp deploy`).
 *   * Jika SUDAH ada deployment berversi -> Manage Deployment (`clasp deploy -i <ID>`)
 *     sehingga URL Web App tetap sama dan tidak berubah.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const WORKDIR = __dirname;
const WATCHED_FILES = new Set(['Code.gs', 'setup.gs', 'Index.html', 'appsscript.json']);
const WATCH_MODE = process.argv.includes('--watch');
const CUSTOM_DESC_IDX = process.argv.indexOf('--desc');
const CUSTOM_DESC =
  CUSTOM_DESC_IDX !== -1 && process.argv[CUSTOM_DESC_IDX + 1]
    ? process.argv[CUSTOM_DESC_IDX + 1]
    : '';

function formatTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1) +
    '-' +
    pad(d.getDate()) +
    ' ' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes()) +
    ':' +
    pad(d.getSeconds())
  );
}

function runClasp(argsStr) {
  const cmd = process.platform === 'win32' ? 'cmd /c clasp ' + argsStr : 'clasp ' + argsStr;
  return execSync(cmd, {
    cwd: WORKDIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

function parseVersionedDeployments(output) {
  const lines = String(output || '').split(/\r?\n/);
  const list = [];
  for (const line of lines) {
    // Format clasp v3: "- AKfycb... @3 " atau "- AKfycb... @3 - deskripsi"
    const m = line.match(/-\s+([A-Za-z0-9_-]+)\s+@(\d+)/);
    if (m) {
      list.push({
        id: m[1],
        version: parseInt(m[2], 10)
      });
    }
  }
  // Urutkan versi terbaru di posisi pertama
  list.sort((a, b) => b.version - a.version);
  return list;
}

function extractDeploymentFromDeployOutput(output) {
  const m = String(output || '').match(/(?:Deployed|-)\s+([A-Za-z0-9_-]+)\s+@(\d+)/);
  if (m) {
    return { id: m[1], version: parseInt(m[2], 10) };
  }
  return null;
}

function pushAndSmartDeploy(reason) {
  const ts = formatTimestamp();
  const desc = (CUSTOM_DESC || ('Auto-deploy ' + ts + (reason ? ' (' + reason + ')' : ''))).replace(/"/g, '');

  console.log('\n============================================================');
  console.log('[' + ts + '] Memulai Clasp Push + Smart Deploy...');

  // 1. Push file lokal ke Apps Script
  const pushOut = runClasp('push --force');
  console.log(pushOut.trim());

  // 2. Cek daftar deployment yang ada
  const listOut = runClasp('list-deployments');
  const existing = parseVersionedDeployments(listOut);

  let deployOut = '';
  let modeLabel = '';
  let targetId = '';

  if (existing.length > 0) {
    targetId = existing[0].id;
    modeLabel = 'MANAGE DEPLOYMENT (Update versi pada ID eksisting)';
    console.log('Mode terdeteksi: ' + modeLabel);
    console.log('Deployment ID  : ' + targetId + ' (sebelumnya @' + existing[0].version + ')');
    deployOut = runClasp('deploy -i ' + targetId + ' -d "' + desc + '"');
  } else {
    modeLabel = 'NEW DEPLOYMENT (Deployment Web App pertama)';
    console.log('Mode terdeteksi: ' + modeLabel);
    deployOut = runClasp('deploy -d "' + desc + '"');
  }

  console.log(deployOut.trim());

  const deployedInfo = extractDeploymentFromDeployOutput(deployOut);
  const finalId = (deployedInfo && deployedInfo.id) || targetId;
  const finalVer = deployedInfo ? '@' + deployedInfo.version : '';

  if (finalId) {
    console.log('Status         : SUKSES ' + finalVer);
    console.log('Web App URL    : https://script.google.com/macros/s/' + finalId + '/exec');
  }
  console.log('============================================================\n');
}

function startWatchMode() {
  console.log('============================================================');
  console.log('IRAWAN LABS — AUTO PUSH & SMART DEPLOY WATCHER AKTIF');
  console.log('Memantau file : ' + Array.from(WATCHED_FILES).join(', '));
  console.log('Folder        : ' + WORKDIR);
  console.log('Tekan Ctrl+C untuk menghentikan auto-push.');
  console.log('============================================================');

  let debounceTimer = null;
  let isDeploying = false;
  let pendingFile = null;

  function triggerDeploy(changedFile) {
    if (isDeploying) {
      pendingFile = changedFile;
      return;
    }
    isDeploying = true;
    try {
      pushAndSmartDeploy('saved ' + changedFile);
    } catch (err) {
      console.error('[ERROR] Gagal push/deploy:', err.stderr || err.message || err);
    } finally {
      isDeploying = false;
      if (pendingFile) {
        const nextFile = pendingFile;
        pendingFile = null;
        triggerDeploy(nextFile);
      }
    }
  }

  fs.watch(WORKDIR, { persistent: true }, (eventType, filename) => {
    if (!filename) return;
    const base = path.basename(filename);
    if (!WATCHED_FILES.has(base)) return;

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      console.log('[' + formatTimestamp() + '] Perubahan terdeteksi pada: ' + base);
      triggerDeploy(base);
    }, 1500);
  });
}

if (WATCH_MODE) {
  startWatchMode();
} else {
  try {
    pushAndSmartDeploy('');
  } catch (err) {
    console.error('[ERROR] Gagal push/deploy:', err.stderr || err.message || err);
    process.exit(1);
  }
}

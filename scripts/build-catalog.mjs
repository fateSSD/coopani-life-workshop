#!/usr/bin/env node
/**
 * 扫描 packs/*，逐包调用 scripts/verify-pack.mjs 校验，
 * 使用纯 Node 内置 zlib 打包 dist/{modId}-{version}.zip 并生成 catalog.json。
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { MOD_ID_RE, SEMVER_RE } from '../src/workshop-schema.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKS_DIR = join(ROOT, 'packs');
const DIST_DIR = join(ROOT, 'dist');
const VERIFY_SCRIPT = join(ROOT, 'scripts', 'verify-pack.mjs');
const CATALOG_FILE = join(ROOT, 'catalog.json');

const REPO_RAW_BASE =
  process.env.WORKSHOP_RAW_BASE ||
  'https://raw.githubusercontent.com/fateSSD/coopani-life-workshop/main';

/** 收集目录下全部文件，按 POSIX 相对路径字典序稳定排列（保证打包确定性） */
function walkFiles(dir, base = dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (name === '.DS_Store' || name === 'Thumbs.db' || name === '.workshop-meta.json') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, base, out);
    } else if (st.isFile()) {
      const rel = relative(base, full).split('\\').join('/');
      out.push({ full, rel, data: readFileSync(full) });
    }
  }
  return out;
}

/** 纯 Node 生成标准 ZIP Buffer（UTF-8 文件名 + Deflate 压缩 + 固定时间戳保确定性） */
function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // 固定 DOS 时间（2026-12-06 00:00:00），避免同一内容重复跑出不同 sha256
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 6;

  for (const { rel, data } of entries) {
    const nameBuf = Buffer.from(posix.normalize(rel), 'utf8');
    const crc = crc32(data) >>> 0;
    const compressed = deflateRawSync(data, { level: 9 });
    const useDeflate = compressed.length < data.length;
    const body = useDeflate ? compressed : data;
    const method = useDeflate ? 8 : 0;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);        // version needed
    local.writeUInt16LE(0x0800, 6);    // UTF-8 flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, body);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);  // Unix + version 2.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // regular file permissions
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + body.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function main() {
  if (!existsSync(PACKS_DIR)) {
    throw new Error(`找不到 packs 目录：${PACKS_DIR}`);
  }
  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(DIST_DIR, { recursive: true });

  const dirs = readdirSync(PACKS_DIR)
    .sort()
    .map((name) => ({ name, full: join(PACKS_DIR, name) }))
    .filter((item) => statSync(item.full).isDirectory());

  const packs = [];
  const seenIds = new Set();

  for (const { name, full } of dirs) {
    const rawReport = execFileSync(process.execPath, [VERIFY_SCRIPT, full, '--json', '--expected-mod-id', name], {
      encoding: 'utf8',
    });
    const report = JSON.parse(rawReport);
    if (report.status === 'error' || (report.errors && report.errors.length > 0)) {
      throw new Error(`风物包校验失败 [${name}]: ${(report.errors || []).join('; ')}`);
    }

    const manifest = JSON.parse(readFileSync(join(full, 'manifest.json'), 'utf8'));
    const modId = String(manifest.modId || name).trim();
    if (!MOD_ID_RE.test(modId)) {
      throw new Error(`非法的 modId "${modId}"`);
    }
    if (modId !== name) {
      throw new Error(`目录名 "${name}" 与 manifest.modId "${modId}" 不一致`);
    }
    if (seenIds.has(modId)) {
      throw new Error(`存在重复的 modId: ${modId}`);
    }
    seenIds.add(modId);

    const version = String(manifest.version || '').trim();
    if (!version || version.length > 32 || !SEMVER_RE.test(version)) {
      throw new Error(`manifest.version "${version}" 不符合严格 semver 约束`);
    }
    const zipName = `${modId}-${version}.zip`;
    const distAbs = resolve(DIST_DIR);
    const zipPath = resolve(distAbs, zipName);
    if (!zipPath.startsWith(distAbs + sep)) {
      throw new Error(`禁止路径越界写入 dist 外位置：${zipName}`);
    }
    const files = walkFiles(full);
    const zipBuf = buildZipBuffer(files);
    writeFileSync(zipPath, zipBuf);

    const sha256 = createHash('sha256').update(zipBuf).digest('hex');
    const summary = report.summary || {
      cities: 0,
      jobs: 0,
      recipes: 0,
      furniture: 0,
      photos: 0,
      tokenImpact: 0,
    };

    packs.push({
      modId,
      name: String(manifest.name || modId),
      version,
      author: String(manifest.author || 'anonymous'),
      description: String(manifest.description || ''),
      minCoreVersion: String(manifest.minCoreVersion || '2.2.0'),
      tags: Array.isArray(manifest.tags) ? manifest.tags : [],
      tokenImpact: 0,
      summary: {
        cities: Number(summary.cities || 0),
        jobs: Number(summary.jobs || 0),
        recipes: Number(summary.recipes || 0),
        furniture: Number(summary.furniture || 0),
        photos: Number(summary.photos || 0),
      },
      sizeBytes: zipBuf.length,
      sha256,
      downloadUrl: `${REPO_RAW_BASE}/dist/${encodeURIComponent(zipName)}`,
      updatedAt: new Date().toISOString(),
    });
    console.log(`✔ 打包完成: ${zipName} (${zipBuf.length} B, sha256=${sha256.slice(0, 12)}…)`);
  }

  const catalog = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    packs,
  };
  writeFileSync(CATALOG_FILE, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(`✔ 已生成 catalog.json（共 ${packs.length} 个风物包）`);
}

main();

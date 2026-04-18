#!/usr/bin/env node
/**
 * deploy-cos.mjs — 构建并部署到腾讯云 COS（Windows / macOS / Linux 通用）
 *
 * 依赖：coscli  https://cloud.tencent.com/document/product/436/63144
 * 配置：在 .env.local 中填写
 *   COS_BUCKET=petmind-1234567890
 *   COS_REGION=ap-guangzhou
 *
 * 运行：npm run deploy
 */

import { execSync }            from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { resolve, dirname }    from 'path';
import { fileURLToPath }       from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = resolve(__dirname, '..');

// ── 工具函数 ─────────────────────────────────────────────────────────────────

function log(msg)  { console.log(msg); }
function ok(msg)   { console.log(`✅  ${msg}`); }
function fail(msg) { console.error(`❌  ${msg}`); process.exit(1); }
function step(msg) { console.log(`\n⏳  ${msg}`); }

const LOG_PATH = resolve(ROOT, 'coscli.log');

function run(cmd) {
  execSync(cmd, { stdio: 'inherit', cwd: ROOT });
}

function cosRun(cmd) {
  // coscli 在 Windows 下默认写 C:\Windows\system32\coscli.log（需管理员权限）
  // 强制写到项目目录，避免 "Access is denied" 报错
  // --endpoint 明确指定地域节点，解决 "endpoint is missing" 报错
  const endpoint = `cos.${REGION}.myqcloud.com`;
  execSync(`${cmd} --endpoint "${endpoint}" --log-path "${LOG_PATH}"`, { stdio: 'inherit', cwd: ROOT });
}

function commandExists(cmd) {
  try {
    const check = process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`;
    execSync(check, { stdio: 'pipe' });
    return true;
  } catch { return false; }
}

// ── 读取 .env.local ───────────────────────────────────────────────────────────

const envFile = resolve(ROOT, '.env.local');
const env     = {};

if (existsSync(envFile)) {
  readFileSync(envFile, 'utf-8')
    .split('\n')
    .forEach(line => {
      const t  = line.trim();
      if (!t || t.startsWith('#')) return;
      const eq = t.indexOf('=');
      if (eq === -1) return;
      env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    });
}

const BUCKET = env.COS_BUCKET || process.env.COS_BUCKET;
const REGION = env.COS_REGION || process.env.COS_REGION;

if (!BUCKET || !REGION) {
  fail('请在 .env.local 中配置：\n    COS_BUCKET=你的桶名-APPID\n    COS_REGION=ap-guangzhou');
}

if (!commandExists('coscli')) {
  fail('未找到 coscli，请先安装：\n    https://cloud.tencent.com/document/product/436/63144');
}

ok(`coscli 就绪，目标桶：${BUCKET}`);

// ── 构建 ─────────────────────────────────────────────────────────────────────

step('构建中...');
run('npm run build');
ok('构建完成');

const DIST   = resolve(ROOT, 'dist');
const REMOTE = `cos://${BUCKET}/`;

// ── 清空 COS（确保 Content-Type 不会被旧文件污染）────────────────────────────
//
// coscli sync 在文件内容未变时会「skip」，跳过时不更新元数据（Content-Type）。
// 所以必须先清空，再全量上传，才能保证每个文件都带上正确的 Content-Type。

step('清空 COS 旧文件...');
try {
  cosRun(`coscli rm "${REMOTE}" --recursive --force`);
  ok('COS 已清空');
} catch {
  // 桶为空时 rm 会报错，忽略即可
  log('    （桶已为空，跳过清空步骤）');
}

// ── 全量上传（分批设置 Content-Type）────────────────────────────────────────
//
// 为什么分批？coscli sync 只支持对整批文件设置同一个 --meta，
// 所以按文件类型分批，每批附上对应的 Content-Type。

const batches = [
  {
    label  : 'HTML 文件',
    include: String.raw`.*\.html$`,
    meta   : 'Content-Type:text/html; charset=utf-8',
  },
  {
    label  : 'JS 文件',
    include: String.raw`.*\.js$`,
    meta   : 'Content-Type:application/javascript; charset=utf-8',
  },
  {
    label  : 'CSS 文件',
    include: String.raw`.*\.css$`,
    meta   : 'Content-Type:text/css; charset=utf-8',
  },
  {
    label  : 'JSON 文件',
    include: String.raw`.*\.json$`,
    meta   : 'Content-Type:application/json; charset=utf-8',
  },
  {
    label  : 'WAV 音频',
    include: String.raw`.*\.wav$`,
    meta   : 'Content-Type:audio/wav',
  },
  {
    label  : 'PNG 图片',
    include: String.raw`.*\.png$`,
    meta   : 'Content-Type:image/png',
  },
  {
    label  : '其余文件',
    exclude: String.raw`.*\.(html|js|css|json|wav|png)$`,
  },
];

for (const { label, include, exclude, meta } of batches) {
  step(`上传 ${label}...`);
  const cmd = [
    `coscli sync "${DIST}/" "${REMOTE}"`,
    include ? `--include "${include}"` : '',
    exclude ? `--exclude "${exclude}"` : '',
    meta    ? `--meta "${meta}"`       : '',
    '--storage-class STANDARD',
    '--recursive',
  ].filter(Boolean).join(' ');
  cosRun(cmd);
}

// ── 完成 ─────────────────────────────────────────────────────────────────────

log('');
ok('部署完成！');
log(`    静态网站地址：https://${BUCKET}.cos-website.${REGION}.myqcloud.com`);
log('');
log('⚠️  如果浏览器里还有旧 Service Worker，请手动清理（只需一次）：');
log('    Chrome：地址栏输入 chrome://serviceworker-internals');
log('    找到对应域名 → 点 Unregister');
log('    或打开 DevTools → Application → Service Workers → Unregister');

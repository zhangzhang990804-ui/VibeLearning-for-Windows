// Vibe Learning for Windows —— 安装器（双击「安装.bat」运行）
// 可选环境变量（无人值守/测试用）：
//   VL_INSTALL          程序装到哪（默认 %LOCALAPPDATA%\VibeLearning）
//   VIBE_LEARNING_HOME  学习记录放哪（默认 %USERPROFILE%\.vibe-learning）
//   VIBE_LEARNING_PORT  端口（默认 4178）
//   VL_DESKTOP          桌面目录（默认 %USERPROFILE%\Desktop）
//   VL_KEY              直接把 API Key 传进来，跳过交互
//   VL_NO_OPEN=1        装完不启动、不开浏览器（测试用）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import readline from 'node:readline/promises';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = process.env.USERPROFILE || os.homedir();
const LOCALAPPDATA = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
const APPDATA = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
const DEST = path.resolve(process.env.VL_INSTALL || path.join(LOCALAPPDATA, 'VibeLearning'));
const DATA = path.resolve(process.env.VIBE_LEARNING_HOME || path.join(HOME, '.vibe-learning'));
const DESKTOP = resolveDesktop();
const STARTMENU = path.join(APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs');
const PORT = Number(process.env.VIBE_LEARNING_PORT) || 4178;
const KEY_ENV = (process.env.VL_KEY || '').trim();
const NO_OPEN = process.env.VL_NO_OPEN === '1';
const BASE_URL = 'https://api.deepseek.com';
const DEFAULT_MODEL = 'deepseek-chat';
const NAME = 'Vibe Learning';
const SETTINGS = path.join(DATA, 'settings.json');
const SRC_APP = path.join(HERE, 'app');
const SRC_NODE = path.join(HERE, 'node', 'node.exe');
const DEST_NODE = path.join(DEST, 'node', 'node.exe');
const DEST_MAIN = path.join(DEST, 'app', 'serve.mjs');
const CRLF = '\r\n';

function say(s) { console.log(s === undefined ? '' : s); }
function ok(s) { console.log('  [ok] ' + s); }
function info(s) { console.log('  ·  ' + s); }
function warn(s) { console.log('  [注意] ' + s); }
function fail(s) { console.log(''); console.log('安装没成功：' + s); process.exitCode = 1; }

function readSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch { return {}; }
}

function writeSettings(patch) {
  const cur = readSettings();
  const next = Object.assign({}, cur, patch);
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(SETTINGS, JSON.stringify(next, null, 2), 'utf8');
}

// 桌面可能被重定向到别的盘（很多人把桌面挪到 D:），问系统要真实位置
function resolveDesktop() {
  if (process.env.VL_DESKTOP) return path.resolve(process.env.VL_DESKTOP);
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', "[Environment]::GetFolderPath('Desktop')"], { encoding: 'utf8', timeout: 20000 }).trim();
    if (out && fs.existsSync(out)) return path.resolve(out);
  } catch {}
  return path.join(HOME, 'Desktop');
}

function mask(key) {
  if (!key) return '(空)';
  if (key.length <= 12) return key.slice(0, 4) + '***';
  return key.slice(0, 6) + '...' + key.slice(-4);
}

async function checkKey(key) {
  try {
    const res = await fetch(BASE_URL + '/models', {
      headers: { Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 200) return { good: true };
    if (res.status === 401) return { good: false, why: 'Key 无效，或者已经被删除' };
    return { good: false, why: 'api.deepseek.com 返回 HTTP ' + res.status };
  } catch (err) {
    return { good: false, why: '连不上 api.deepseek.com（' + (err.cause && err.cause.code ? err.cause.code : err.name) + '），可能是网络或代理问题' };
  }
}

function makeShortcut(lnkPath, target, args, workdir, icon) {
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const lines = [
    '$ErrorActionPreference = \"Stop\"',
    '$W = New-Object -ComObject WScript.Shell',
    '$s = $W.CreateShortcut(' + q(lnkPath) + ')',
    '$s.TargetPath = ' + q(target),
    '$s.Arguments = ' + q(args),
    '$s.WorkingDirectory = ' + q(workdir),
    '$s.IconLocation = ' + q(icon),
    '$s.Description = ' + q(NAME),
    '$s.WindowStyle = 7',
    '$s.Save()',
    'Write-Output SHORTCUT_OK',
  ];
  const psFile = path.join(os.tmpdir(), 'vl-lnk-' + process.pid + '-' + Date.now() + '.ps1');
  fs.mkdirSync(path.dirname(lnkPath), { recursive: true });
  fs.writeFileSync(psFile, '\ufeff' + lines.join(CRLF), 'utf8');
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psFile], { encoding: 'utf8', timeout: 60000 });
    return String(out).indexOf('SHORTCUT_OK') >= 0;
  } catch (err) {
    return false;
  } finally {
    try { fs.rmSync(psFile, { force: true }); } catch {}
  }
}

function stopOldService() {
  const oldMain = path.join(DEST, 'app', 'serve.mjs');
  if (!fs.existsSync(oldMain)) return;
  const runner = fs.existsSync(DEST_NODE) ? DEST_NODE : SRC_NODE;
  try {
    execFileSync(runner, [oldMain, 'stop'], { stdio: 'ignore', timeout: 20000, env: Object.assign({}, process.env, { VIBE_LEARNING_HOME: DATA, VIBE_LEARNING_PORT: String(PORT) }) });
  } catch {}
}

function writeBat(dir, name, lines) {
  fs.writeFileSync(path.join(dir, name), lines.join(CRLF) + CRLF, 'utf8');
}

function writeLaunchers() {
  writeBat(DEST, '启动.bat', [
    '@echo off',
    'chcp 65001 >nul',
    '"%~dp0node\\node.exe" "%~dp0app\\serve.mjs"',
  ]);
  writeBat(DEST, '卸载.bat', [
    '@echo off',
    'chcp 65001 >nul',
    'setlocal',
    'set "DEST=%~dp0"',
    'if "%DEST:~-1%"=="\\" set "DEST=%DEST:~0,-1%"',
    'echo 正在关闭 Vibe Learning……',
    '"%DEST%\\node\\node.exe" "%DEST%\\app\\serve.mjs" stop >nul 2>&1',
    'ping -n 2 127.0.0.1 >nul',
    'del "%USERPROFILE%\\Desktop\\' + NAME + '.lnk" >nul 2>&1',
    'del "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\' + NAME + '.lnk" >nul 2>&1',
    'echo 正在删除程序文件……',
    '>"%TEMP%\\vl-delete.bat" echo @echo off',
    '>>"%TEMP%\\vl-delete.bat" echo ping -n 4 127.0.0.1 ^>nul',
    '>>"%TEMP%\\vl-delete.bat" echo rmdir /s /q "%DEST%"',
    '>>"%TEMP%\\vl-delete.bat" echo del "%%~f0"',
    'start "" /min "%TEMP%\\vl-delete.bat"',
    'echo.',
    'echo 程序文件正在删除（几秒后完成）。你的学习记录还留着：' + DATA,
    'echo 想彻底清干净，手动删掉上面那个文件夹就行。',
    'endlocal',
  ]);
}

async function askKey() {
  if (KEY_ENV) return KEY_ENV;
  const interactive = !!process.stdin.isTTY;
  const cur = readSettings();
  let key = '';
  if (interactive) {
    if (cur.deepseekApiKey) {
      const rl0 = readline.createInterface({ input: process.stdin, output: process.stdout });
      const ans = (await rl0.question('已检测到配置好的 API Key（' + mask(cur.deepseekApiKey) + '），继续用它？[Y/n] ')).trim().toLowerCase();
      rl0.close();
      if (ans !== 'n') key = cur.deepseekApiKey;
    }
    if (!key) {
      say('');
      say('这一步要给 Vibe Learning 配一把 DeepSeek 的 API Key（它替你出 AI 的答案）。');
      say('  1) 打开 https://platform.deepseek.com/api_keys');
      say('  2) 点「创建 API key」，复制那串 sk- 开头的东西');
      say('  3) 粘到下面，回车');
      const rl1 = readline.createInterface({ input: process.stdin, output: process.stdout });
      const ans = (await rl1.question('API Key（直接回车表示先跳过）: ')).trim();
      rl1.close();
      key = ans;
    }
  }
  return key;
}

async function main() {
  say('Vibe Learning for Windows');
  say('--------------------------------------------');
  if (process.platform !== 'win32') { fail('这个安装包只能在 Windows 上装。'); return; }
  if (!fs.existsSync(SRC_APP) || !fs.existsSync(SRC_NODE)) {
    fail('安装包不完整（缺 app 或 node 文件夹），请重新解压整个压缩包再试。');
    return;
  }
  info('程序装到：' + DEST);
  info('学习记录：' + DATA);
  say('');

  say('[1/5] 关闭可能在跑的旧版本');
  stopOldService();
  ok('好了');

  say('[2/5] 复制程序文件和自带的 Node 运行时（约 91 MB，稍等）');
  fs.mkdirSync(path.join(DEST, 'app'), { recursive: true });
  fs.mkdirSync(path.join(DEST, 'node'), { recursive: true });
  const copyInto = (srcDir, dstDir) => {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const ent of fs.readdirSync(srcDir)) {
      fs.cpSync(path.join(srcDir, ent), path.join(dstDir, ent), { recursive: true, force: true });
    }
  };
  copyInto(SRC_APP, path.join(DEST, 'app'));
  copyInto(path.join(HERE, 'node'), path.join(DEST, 'node'));
  for (const f of ['icon.ico', 'README-Windows.md', 'LICENSE']) {
    const src = path.join(HERE, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DEST, f));
  }
  ok('好了');

  say('[3/5] 配置 DeepSeek API Key');
  const key = await askKey();
  if (key) {
    const res = await checkKey(key);
    if (res.good) ok('Key 可用（' + mask(key) + '）');
    else warn('Key 好像不对：' + res.why + '，先按这个填上，之后可以改');
    writeSettings({ deepseekApiKey: key, deepseekModel: readSettings().deepseekModel || DEFAULT_MODEL, deepseekBaseUrl: BASE_URL });
    ok('已写进 ' + SETTINGS);
  } else {
    const cur = readSettings().deepseekApiKey;
    if (cur) ok('沿用原来的 Key（' + mask(cur) + '）');
    else {
      warn('还没填 Key。装完之后编辑 ' + SETTINGS);
      warn('写一行 { "deepseekApiKey": "sk-..." }，再重新打开 Vibe Learning 就能问。');
    }
  }

  say('[4/5] 做快捷方式');
  writeLaunchers();
  const args = '"' + DEST_MAIN + '"';
  const icon = path.join(DEST, 'icon.ico');
  let lnkOk = false;
  lnkOk = makeShortcut(path.join(DESKTOP, NAME + '.lnk'), DEST_NODE, args, DEST, icon);
  const startLnk = makeShortcut(path.join(STARTMENU, NAME + '.lnk'), DEST_NODE, args, DEST, icon);
  if (lnkOk) ok('桌面：' + path.join(DESKTOP, NAME + '.lnk'));
  else warn('桌面快捷方式没建成，用 ' + path.join(DEST, '启动.bat') + ' 也能启动');
  if (startLnk) ok('开始菜单也放了一个');

  say('[5/5] 启动一次试试');
  if (NO_OPEN) {
    info('已跳过（VL_NO_OPEN=1）');
  } else {
    const child = spawn(DEST_NODE, [DEST_MAIN], {
      cwd: DEST,
      detached: true,
      stdio: 'ignore',
      env: Object.assign({}, process.env, { VIBE_LEARNING_HOME: DATA, VIBE_LEARNING_PORT: String(PORT) }),
    });
    child.unref();
    const url = 'http://127.0.0.1:' + PORT + '/';
    let up = false;
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const res = await fetch(url + '__vl', { signal: AbortSignal.timeout(1500) });
        if (res.ok) { up = true; break; }
      } catch {}
    }
    if (up) ok('服务起来了：' + url);
    else warn('服务没起来，双击桌面图标再试一次');
  }

  say('');
  say('--------------------------------------------');
  say('装好了。');
  info('用：双击桌面上的「' + NAME + '」，会自动开浏览器。服务一直在后台，关机才停。');
  info('换 Key：编辑 ' + SETTINGS + '，改 deepseekApiKey 那一行。');
  info('卸载：双击 ' + path.join(DEST, '卸载.bat') + '（学习记录会留着）。');
  info('网页里划线选中一段话，点「问 AI」就能接着问。');
}

main().catch((err) => { fail(err && err.message ? err.message : String(err)); });

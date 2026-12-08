// 打 Windows 安装包：node build-win.mjs [--node <node.exe>] [--out <目录>] [--zip]
// 做出来的是解压即用的文件夹（--zip 时再压成 zip），别人双击 setup.bat 就能装。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const wantZip = args.includes('--zip');
const OUT = path.resolve(opt('out', path.join(HERE, 'dist')));
const NAME = 'Vibe Learning';
const PKG = path.join(OUT, NAME);
const APP_FILES = ['serve.mjs', 'render.mjs', 'template.html', 'home.html', 'answer-spec.md', 'topic-spec.md', 'schema.md', 'LICENSE'];
const ROOT_FILES = ['install-win.mjs', 'setup.bat', 'README-Windows.md', 'LICENSE'];

function findNode() {
  const given = opt('node', process.env.VIBE_NODE || '');
  if (given) {
    if (!fs.existsSync(given)) throw new Error('没有这个文件：' + given);
    return path.resolve(given);
  }
  if (process.platform === 'win32' && /node\.exe$/i.test(process.execPath)) return process.execPath;
  throw new Error('找不到 Windows 版的 node.exe，用 --node <路径> 或环境变量 VIBE_NODE 指定一个');
}

function copyInto(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src)) {
    fs.cpSync(path.join(src, ent), path.join(dst, ent), { recursive: true, force: true });
  }
}

function main() {
  const nodeExe = findNode();
  for (const f of APP_FILES.concat(ROOT_FILES)) {
    if (!fs.existsSync(path.join(HERE, f))) throw new Error('仓库里缺文件：' + f);
  }
  if (!fs.existsSync(path.join(HERE, 'win', 'icon.ico'))) throw new Error('仓库里缺 win/icon.ico');

  fs.rmSync(PKG, { recursive: true, force: true });
  fs.mkdirSync(path.join(PKG, 'app'), { recursive: true });
  fs.mkdirSync(path.join(PKG, 'node'), { recursive: true });

  // 页面程序：运行时只读这几样
  for (const f of APP_FILES) fs.copyFileSync(path.join(HERE, f), path.join(PKG, 'app', f));
  copyInto(path.join(HERE, 'vendor'), path.join(PKG, 'app', 'vendor'));

  // 安装器、说明、图标、许可
  for (const f of ROOT_FILES) fs.copyFileSync(path.join(HERE, f), path.join(PKG, f));
  fs.copyFileSync(path.join(HERE, 'win', 'icon.ico'), path.join(PKG, 'icon.ico'));
  fs.copyFileSync(path.join(HERE, 'setup.bat'), path.join(PKG, '安装.bat'));

  // 自带的 Node
  fs.copyFileSync(nodeExe, path.join(PKG, 'node', 'node.exe'));
  const licCandidates = [path.join(path.dirname(nodeExe), 'LICENSE'), path.join(path.dirname(nodeExe), '..', 'LICENSE'), path.join(path.dirname(nodeExe), '..', 'LICENSE.md')];
  const lic = licCandidates.find((p) => fs.existsSync(p));
  if (lic) fs.copyFileSync(lic, path.join(PKG, 'node', 'LICENSE-node.txt'));
  else fs.writeFileSync(path.join(PKG, 'node', 'LICENSE-node.txt'), 'Node.js 的许可见 https://github.com/nodejs/node/blob/main/LICENSE\r\n', 'utf8');

  console.log('打好了一个文件夹：' + PKG);
  console.log('把它整个压成 zip，别人解压后双击 setup.bat 就能装。');

  if (wantZip) {
    const zip = path.join(OUT, NAME + ' Windows.zip');
    fs.rmSync(zip, { force: true });
    if (process.platform === 'win32') {
      execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', 'Compress-Archive -LiteralPath ' + q(PKG) + ' -DestinationPath ' + q(zip) + ' -Force'], { stdio: 'inherit', timeout: 600000 });
    } else {
      execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', PKG, zip], { stdio: 'inherit' });
    }
    console.log('zip：' + zip + '（' + Math.round(fs.statSync(zip).size / 1048576) + ' MB）');
  }
}

function q(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

try {
  main();
} catch (err) {
  console.error(err && err.message ? err.message : err);
  process.exit(1);
}

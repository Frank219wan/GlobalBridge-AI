#!/usr/bin/env node
/**
 * 桌面壳冒烟：启动已发布的 GlobalBridgeAI.exe，确认进程起来、主窗口标题正确、
 * 且 WebView2 在时限内成功完成业务页导航。仅确认窗口出现不算通过。
 *
 * 用法：node scripts/webview2-smoke.mjs [exe路径] [--url=...] [--allowed-hosts=host1,host2] [--expect-error] [--wait=30]
 * 依赖：Windows + PowerShell（读窗口标题），不需要 Playwright。
 */

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';

const argv = process.argv.slice(2);
const exeArg = argv.find((a) => !a.startsWith('--'));
const urlArg = argv.find((a) => a.startsWith('--url='))?.slice(6);
const allowedHostsArg = argv.find((a) => a.startsWith('--allowed-hosts='))?.slice(16);
const expectErrorPage = argv.includes('--expect-error');
const waitSec = Number(argv.find((a) => a.startsWith('--wait='))?.slice(7) ?? 30);

const exe = resolve(
  exeArg ?? 'desktop/artifacts/publish/GlobalBridgeAI.exe'
);

if (!existsSync(exe)) {
  console.error(`未找到可执行文件：${exe}\n先运行 desktop/scripts/build-desktop.ps1 生成产物。`);
  process.exit(2);
}

if (!Number.isInteger(waitSec) || waitSec < 1) {
  console.error('--wait 必须是大于 0 的整数秒数。');
  process.exit(2);
}

let expectedTitle = 'GlobalBridge AI';
const configPath = join(dirname(exe), 'appsettings.json');
if (existsSync(configPath)) {
  try {
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    if (typeof config.windowTitle === 'string' && config.windowTitle.trim()) {
      expectedTitle = config.windowTitle.trim();
    }
  } catch (error) {
    console.error(`无法读取 ${configPath}: ${error.message}`);
    process.exit(2);
  }
}

const args = [];
if (urlArg) args.push(`--url=${urlArg}`);
if (allowedHostsArg) args.push(`--allowed-hosts=${allowedHostsArg}`);

console.log(`启动 ${exe}${args.length ? ` ${args.join(' ')}` : ''}`);
const child = spawn(exe, args, { detached: false, stdio: 'ignore' });

let exitResult = null;
let spawnError = null;
child.on('exit', (code, signal) => {
  exitResult = { code, signal };
});
child.on('error', (error) => {
  spawnError = error;
});

function windowTitleFor(pid) {
  const script = `
    $p = Get-Process -Id ${pid} -ErrorAction SilentlyContinue
    if ($p) { $p.MainWindowTitle } else { '' }
  `;
  try {
    return execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim();
  } catch (error) {
    throw new Error(`读取窗口标题失败：${error.message}`);
  }
}

let title = '';
let titleReadError = null;
const deadline = Date.now() + waitSec * 1000;
while (Date.now() < deadline && exitResult === null && spawnError === null) {
  await new Promise((r) => setTimeout(r, 1000));
  try {
    title = windowTitleFor(child.pid);
  } catch (error) {
    titleReadError = error;
  }
  if (
    title === expectedTitle ||
    isErrorTitle(title, expectedTitle) ||
    isInitializationErrorTitle(title, expectedTitle)
  ) {
    break;
  }
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const processAlive = spawnError === null && child.pid !== undefined && exitResult === null;
check(
  '进程启动',
  spawnError === null,
  spawnError ? spawnError.message : ''
);
check(
  '进程存活',
  processAlive,
  spawnError
    ? '进程未能启动。'
    : child.pid === undefined
      ? '未创建进程。'
      : exitResult
        ? `提前退出，code=${exitResult.code ?? 'null'}${exitResult.signal ? `, signal=${exitResult.signal}` : ''}`
        : ''
);
check(
  '主窗口出现',
  Boolean(title),
  title || `${waitSec}s 内未取得窗口标题${titleReadError ? `；${titleReadError.message}` : ''}`
);
if (title) {
  const expectedStateReached = expectErrorPage
    ? isErrorTitle(title, expectedTitle)
    : isSuccessTitle(title, expectedTitle);
  check(
    expectErrorPage ? '错误页按预期显示' : '业务页面导航成功',
    expectedStateReached,
    expectedStateReached
      ? title
      : `期望 ${expectErrorPage ? '错误页' : '成功页标题'}；实际窗口标题 "${title}"。`
  );
}

if (child.pid && exitResult === null && child.signalCode === null) {
  child.kill();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length} 项，失败 ${failed} 项。`);
process.exit(failed === 0 ? 0 : 1);

function isSuccessTitle(title, expectedTitle) {
  return title === expectedTitle;
}

function isErrorTitle(title, expectedTitle) {
  return title.startsWith(`${expectedTitle} [ERROR]`);
}

function isInitializationErrorTitle(title, expectedTitle) {
  return title.startsWith(`${expectedTitle} [INIT ERROR]`);
}

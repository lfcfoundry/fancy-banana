// Runs the speed tester page headless in one browser and prints its Markdown report.
// Copyright (c) 2026 LFC Foundry. MIT License.
// node run.mjs chromium|firefox|webkit <full path to the tester .html>
// CHROMIUM=<chrome binary> (needs Playwright; PLAYWRIGHT=<path to the playwright package> if it is not found),
// FIREFOX=<firefox binary>, WEBKITDRIVER=<WebKitWebDriver> (default /usr/bin/WebKitWebDriver, runs under xvfb-run).
// SHOT=<png path> saves a picture of the finished report. Run one browser at a time.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const [, , which, file] = process.argv;
const url = 'file://' + file + '?auto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
async function poll(get, ms = 240000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await get(); if (v) return v; await sleep(1000); }
  throw new Error('timed out');
}
let md;
if (which === 'chromium') {
  const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true, args: ['--headless=new', '--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  console.log('version', b.version());
  await p.goto(url);
  md = await poll(() => p.evaluate(() => window.__REPORT_MD || null));
  await p.screenshot({ path: process.env.SHOT || '/tmp/shot-chromium.png', fullPage: true });
  await b.close();
} else if (which === 'firefox') {
  const prof = '/tmp/ffprof-' + Date.now();
  require('node:fs').mkdirSync(prof);
  require('node:fs').writeFileSync(prof + '/user.js', 'user_pref("remote.active-protocols", 1);\nuser_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\nuser_pref("toolkit.telemetry.reportingpolicy.firstRun", false);\n');
  const ff = spawn(process.env.FIREFOX, ['--headless', '--no-remote', '--profile', prof, '--remote-debugging-port=9333', '--width=1280', '--height=800', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  ff.stderr.on('data', () => {});
  await sleep(2500);
  let ws; await poll(async () => { try { ws = new WebSocket('ws://127.0.0.1:9333/session'); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); return true; } catch (e) { return false; } }, 30000);
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  const cmd = (method, params) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const s = await cmd('session.new', { capabilities: {} });
  console.log('version', s.result && s.result.capabilities.browserVersion);
  const tree = await cmd('browsingContext.getTree', {});
  const ctx = tree.result.contexts[0].context;
  await cmd('browsingContext.setViewport', { context: ctx, viewport: { width: 1280, height: 800 } });
  await cmd('browsingContext.navigate', { context: ctx, url, wait: 'complete' });
  md = await poll(async () => { const r = await cmd('script.evaluate', { expression: 'window.__REPORT_MD || ""', target: { context: ctx }, awaitPromise: false }); return r.result && r.result.result && r.result.result.value; });
  const shot = await cmd('browsingContext.captureScreenshot', { context: ctx, origin: 'document' });
  if (shot.result) require('node:fs').writeFileSync(process.env.SHOT || '/tmp/shot-firefox.png', Buffer.from(shot.result.data, 'base64'));
  await cmd('session.end', {}).catch(() => {}); ff.kill(); require('node:fs').rmSync(prof, { recursive: true, force: true });
} else if (which === 'webkit') {
  const env = { ...process.env, GTK_A11Y: 'none', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1' };
  const drv = spawn('dbus-run-session', ['--', 'xvfb-run', '-a', '-s', '-screen 0 1280x1024x24', process.env.WEBKITDRIVER || '/usr/bin/WebKitWebDriver', '--port=4444'], { env, stdio: 'ignore' });
  await sleep(2000);
  const W = async (m, path, body) => { const r = await fetch('http://127.0.0.1:4444' + path, { method: m, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return r.json(); };
  const s = await poll(async () => { try { return await W('POST', '/session', { capabilities: { alwaysMatch: {} } }); } catch (e) { return null; } }, 30000);
  const sid = s.value.sessionId; console.log('version', s.value.capabilities.browserName, s.value.capabilities.browserVersion);
  await W('POST', `/session/${sid}/window/rect`, { width: 1280, height: 834 });
  await W('POST', `/session/${sid}/url`, { url });
  md = await poll(async () => { const r = await W('POST', `/session/${sid}/execute/sync`, { script: 'return window.__REPORT_MD || ""', args: [] }); return r.value; });
  const shot = await W('GET', `/session/${sid}/screenshot`);
  if (shot.value) require('node:fs').writeFileSync(process.env.SHOT || '/tmp/shot-webkit.png', Buffer.from(shot.value, 'base64'));
  await W('DELETE', `/session/${sid}`).catch(() => {}); drv.kill();
}
console.log(md);
console.log('\nwall seconds', ((Date.now() - t0) / 1000).toFixed(1));
process.exit(0);

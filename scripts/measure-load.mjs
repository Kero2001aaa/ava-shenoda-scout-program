// قياس تحميل شاشة: عدد طلبات API + الزمن لحد ظهور المحتوى (ماركر في الـDOM) + أبطأ الطلبات.
// استخدام: node scripts/measure-load.mjs <url> <cookie-value> [waitMs] [marker-js]
// الماركر تعبير JS بيترجع true لما المحتوى يبقى ظاهر. الافتراضي: الصفحة فيها أرقام ومفيش «بيحمّل».
import { spawn } from 'node:child_process';

const [, , url, cookie = '', waitMs = '15000', markerJs = ''] = process.argv;
const MARKER = markerJs || "(() => { const t = (document.querySelector('#page') || document.body).innerText || ''; return /\\d/.test(t) && !/بيحمّل|بيتحمّل|جاري التحميل/.test(t); })()";
const port = 9600 + Math.floor(Math.random() * 300);
const profile = '/tmp/cdp-m-' + Date.now();
const chrome = spawn('google-chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--window-size=390,844', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore' });

async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
      const p = list.find((t) => t.type === 'page');
      if (p) return p;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no target');
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Network.requestWillBeSent') {
    const r = m.params.request;
    if (r.url.indexOf('/api/') >= 0) {
      calls.push({ id: m.params.requestId, url: r.url.replace(/^https?:\/\/[^/]+/, ''), t0: m.params.timestamp });
    }
  }
  if (m.method === 'Network.loadingFinished') {
    const c = calls.find((x) => x.id === m.params.requestId);
    if (c) c.dur = Math.round((m.params.timestamp - c.t0) * 1000);
  }
};
const calls = [];
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
const send = (method, params = {}) => new Promise((res) => {
  const i = ++seq; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
});

await send('Network.enable');
await send('Page.enable');
if (cookie && cookie !== 'none') {
  const host = new URL(url).hostname;
  await send('Network.setCookie', { name: 'scout_auth', value: cookie, domain: host, path: '/' });
}

const t0 = Date.now();
await send('Page.navigate', { url });
let markerMs = null;
const deadline = Date.now() + Number(waitMs);
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 120));
  const r = await send('Runtime.evaluate', { expression: MARKER, returnByValue: true });
  const v = r.result && r.result.result && r.result.result.value;
  if (v === true) { markerMs = Date.now() - t0; break; }
}
await new Promise((r) => setTimeout(r, 800));
const counts = {};
calls.forEach((c) => { const k = c.url.split('?')[0]; counts[k] = (counts[k] || 0) + 1; });
console.log(JSON.stringify({
  url,
  api_calls: calls.length,
  api_unique: Object.keys(counts).length,
  per_endpoint: counts,
  t_marker_ms: markerMs,
  slowest: calls.slice().sort((a, b) => (b.dur || 0) - (a.dur || 0)).slice(0, 6).map((c) => ({ url: c.url, ms: c.dur }))
}, null, 1));
ws.close();
chrome.kill('SIGKILL');
process.exit(0);

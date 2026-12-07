// Print docs/blueprint.html to PDF with Arabic-safe header/footer and page numbers.
// Usage: node docs/build/print.mjs <input.html> <output.pdf>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: node print.mjs <input.html> <output.pdf>');
  process.exit(1);
}
const url = 'file://' + resolve(input);
const profile = mkdtempSync(join(tmpdir(), 'chrome-print-'));

const chrome = spawn('google-chrome', [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--remote-debugging-port=0',
  '--user-data-dir=' + profile,
  '--no-first-run',
  '--font-render-hinting=none',
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const wsUrl = await new Promise((res, rej) => {
  let buf = '';
  const t = setTimeout(() => rej(new Error('chrome did not start: ' + buf)), 30000);
  chrome.stderr.on('data', (d) => {
    buf += d.toString();
    const m = buf.match(/ws:\/\/[^\s]+/);
    if (m) { clearTimeout(t); res(m[0]); }
  });
  chrome.on('exit', (c) => { clearTimeout(t); rej(new Error('chrome exited ' + c + ': ' + buf)); });
});

const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  } else if (msg.method === 'Page.loadEventFired' && pending.has('load')) {
    pending.get('load').res(true);
    pending.delete('load');
  }
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const mid = ++id;
  pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params, sessionId }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
const loaded = new Promise((res) => pending.set('load', { res, rej: () => {} }));
await send('Page.navigate', { url }, sessionId);
await Promise.race([loaded, new Promise((r) => setTimeout(r, 20000))]);
await new Promise((r) => setTimeout(r, 1500));

const footerText = process.env.PDF_FOOTER || 'برنامج مجموعة أڤا شنودة الكشفية — الدليل الكامل';
const headerText = process.env.PDF_HEADER || 'docs/blueprint.html — نسخة مولّدة من المستودع';
const footer = `<div style="width:100%;padding:0 12mm;direction:rtl;font-family:'Noto Sans Arabic','Noto Sans',sans-serif;font-size:8.5px;color:#5a6480;display:flex;justify-content:space-between;align-items:center">
  <span>${footerText}</span>
  <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
</div>`;
const header = `<div style="width:100%;padding:0 12mm;direction:rtl;font-family:'Noto Sans Arabic','Noto Sans',sans-serif;font-size:7.5px;color:#9aa3b8;text-align:center">
  ${headerText}
</div>`;

const pdf = await send('Page.printToPDF', {
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: header,
  footerTemplate: footer,
  marginTop: 0.6, marginBottom: 0.6, marginLeft: 0.45, marginRight: 0.45,
  generateDocumentOutline: true,
  tagged: true,
}, sessionId);

writeFileSync(output, Buffer.from(pdf.data, 'base64'));
const outline = await send('Page.getLayoutMetrics', {}, sessionId).catch(() => null);
console.log(JSON.stringify({ output, bytes: Buffer.from(pdf.data, 'base64').length, outline: !!outline }));
ws.close();
chrome.kill('SIGKILL');

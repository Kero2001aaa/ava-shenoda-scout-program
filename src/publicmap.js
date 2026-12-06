// src/publicmap.js
function publicMapHtml(graph) {
  const data = JSON.stringify(graph).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#16237C"><title>\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \xB7 \u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#F4F6FB;color:#141A2E;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;font-size:15px;line-height:1.6}
header{background:#16237C;color:#fff;padding:14px 14px 12px}
header b{display:block;font-size:17px}
header span{display:block;font-size:12px;opacity:.85;margin-top:3px}
main{padding:12px;max-width:820px;margin:0 auto}
.card{background:#fff;border-radius:16px;padding:12px;margin-bottom:12px;box-shadow:0 1px 3px rgba(20,26,46,.07)}
.h{display:flex;justify-content:space-between;align-items:center;font-weight:700;margin-bottom:8px}
.h em{font-style:normal;font-size:12px;color:#6B7492;font-weight:600}
svg{width:100%;height:auto;display:block;background:#FBFCFE;border-radius:12px;touch-action:none}
.mut{color:#6B7492;font-size:12px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:1px solid #D7DCEC;background:#fff;color:#16237C;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600}
.chip.on{background:#16237C;color:#fff;border-color:#16237C}
.t{padding:9px 0;border-bottom:1px solid #EFF1F7}
.t:last-child{border:0}
.t b{font-size:14.5px}
.t .d{font-size:12.5px;color:#4A5372;margin-top:3px}
.t .d span{color:#16237C;font-weight:600}
.pick{padding:8px 0;border-bottom:1px solid #EFF1F7;font-size:13.5px}
.pick b{color:#16237C}
.note{background:#FFF8E1;border:1px solid #F2E3AE;border-radius:12px;padding:10px;font-size:12.5px;color:#6B5B12;margin-bottom:12px}
#mq{width:100%;border:1px solid #D7DCEC;border-radius:12px;padding:10px 12px;font:inherit;margin-bottom:8px}
.ctrls{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.ctrls button{border:1px solid #D7DCEC;background:#fff;color:#16237C;border-radius:10px;padding:7px 12px;font:inherit;font-weight:700;font-size:14px}
.ctrls button.on{background:#16237C;color:#fff}
</style></head>
<body>
<header><b>\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A</b><span>\u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629 \u0627\u0644\u0643\u0634\u0641\u064A\u0629 \xB7 \u0628\u062A\u062A\u0648\u0644\u062F \u0645\u0646 \u0634\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0641\u0633\u0647\u0627</span></header>
<main>
<div class="note">\u0627\u0644\u0635\u0641\u062D\u0629 \u062F\u064A \u0628\u062A\u0639\u0631\u0636 \u0623\u0633\u0645\u0627\u0621 \u0627\u0644\u062C\u062F\u0627\u0648\u0644 \u0648\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0628\u064A\u0646\u0647\u0627 \u0628\u0633. \u0645\u0641\u064A\u0634 \u0641\u064A\u0647\u0627 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0639\u0636\u0627\u0621\u060C \u0648\u0644\u0627 \u0623\u0633\u0645\u0627\u0621\u060C \u0648\u0644\u0627 \u0623\u0631\u0642\u0627\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0627\u062A\u060C \u0648\u0644\u0627 \u0623\u0639\u062F\u0627\u062F.</div>
<div id="app"></div>
</main>
<script>
var G = ${data};
var LBL = {"members": "\u0627\u0644\u0623\u0639\u0636\u0627\u0621", "sectors": "\u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A", "teams": "\u0627\u0644\u0641\u0631\u0642", "users": "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646", "audit": "\u0627\u0644\u0633\u062C\u0644", "audit_log": "\u0633\u062C\u0644 \u0627\u0644\u062A\u0639\u062F\u064A\u0644\u0627\u062A", "rel_payment": "\u0627\u0644\u062F\u0641\u0639\u0627\u062A", "rel_cash": "\u062D\u0631\u0643\u0629 \u0627\u0644\u062E\u0632\u0646\u0629", "cash_book": "\u0627\u0644\u062E\u0632\u0646\u0629", "rel_camp": "\u0627\u0644\u0645\u0639\u0633\u0643\u0631\u0627\u062A", "rel_camp_reg": "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0645\u0639\u0633\u0643\u0631", "rel_attendance": "\u0627\u0644\u062D\u0636\u0648\u0631", "rel_custody": "\u0627\u0644\u0639\u064F\u0647\u062F\u0629", "rel_position": "\u0627\u0644\u0645\u0646\u0627\u0635\u0628", "rel_account": "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A", "lk_fee_cat": "\u0627\u0644\u0641\u0626\u0627\u062A \u0627\u0644\u0633\u0639\u0631\u064A\u0629", "lk_fee_price": "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0641\u0626\u0627\u062A", "lk_sector": "\u0642\u0637\u0627\u0639\u0627\u062A (\u0642\u0627\u064A\u0645\u0629)", "lk_group": "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A", "lk_dept": "\u0627\u0644\u0625\u062F\u0627\u0631\u0627\u062A", "lk_item": "\u0627\u0644\u0645\u062E\u0632\u0646", "lk_meeting": "\u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A", "lk_role": "\u0627\u0644\u0623\u062F\u0648\u0627\u0631", "lk_stage": "\u0627\u0644\u0645\u0631\u0627\u062D\u0644", "lk_title": "\u0627\u0644\u0645\u0633\u0645\u064A\u0627\u062A", "lk_year": "\u0627\u0644\u0633\u0646\u0648\u0627\u062A", "rules": "\u0627\u0644\u0642\u0648\u0627\u0639\u062F", "sheet_sources": "\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0634\u064A\u062A\u0627\u062A", "meta": "\u0625\u0639\u062F\u0627\u062F\u0627\u062A", "sync_changes": "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629", "sync_runs": "\u062A\u0634\u063A\u064A\u0644\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629"};
function nm(id) { return LBL[id] || id; }
var SEL = '', CH = '', Q = '', ALL = false;
var Z = { s: 1, tx: 0, ty: 0 };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function out(id) { return G.edges.filter(function (e) { return e.from === id; }); }
function inn(id) { return G.edges.filter(function (e) { return e.to === id; }); }
function deg(x) { return out(x.id).length + inn(x.id).length; }
function shown() {
  if (ALL) return { nodes: G.nodes.slice(), edges: G.edges.slice() };
  var hub = G.nodes.filter(function (x) { return x.id === 'members'; })[0] || G.nodes[0];
  var keep = {};
  keep[hub.id] = 1;
  G.edges.forEach(function (e) { if (e.from === hub.id) keep[e.to] = 1; if (e.to === hub.id) keep[e.from] = 1; });
  return { nodes: G.nodes.filter(function (x) { return keep[x.id]; }), edges: G.edges.filter(function (e) { return keep[e.from] && keep[e.to]; }) };
}
function svg() {
  var V = shown(), N = V.nodes; if (!N.length) return '';
  var hub = N.filter(function (x) { return x.id === 'members'; })[0] || N[0];
  var others = N.filter(function (x) { return x.id !== hub.id; }).sort(function (a, b) { return deg(b) - deg(a); });
  var pos = {}; pos[hub.id] = [0, 0];
  var R1 = ALL ? 168 : 162, R2 = 278;
  var c1 = others.filter(function (x) { return out(x.id).some(function (e) { return e.to === hub.id; }) || inn(x.id).some(function (e) { return e.from === hub.id; }); });
  var c2 = others.filter(function (x) { return c1.indexOf(x) < 0; });
  c1.forEach(function (x, i) { var a = (i / Math.max(1, c1.length)) * Math.PI * 2 - Math.PI / 2; pos[x.id] = [Math.cos(a) * R1, Math.sin(a) * R1]; });
  c2.forEach(function (x, i) { var a = (i / Math.max(1, c2.length)) * Math.PI * 2 - Math.PI / 2 + 0.3; pos[x.id] = [Math.cos(a) * R2, Math.sin(a) * R2]; });
  var RAD = {};
  N.forEach(function (x) { RAD[x.id] = x.id === hub.id ? (ALL ? 30 : 34) : Math.max(9, Math.min(15, 6 + Math.sqrt(deg(x)) * 2.2)); });
  var hot = {};
  if (CH) { var ch = G.chains.filter(function (c) { return c.id === CH; })[0]; if (ch) for (var i = 0; i < ch.steps.length - 1; i++) hot[ch.steps[i] + '>' + ch.steps[i + 1]] = 1; }
  var L = V.edges.map(function (e) {
    var a = pos[e.from], b = pos[e.to]; if (!a || !b) return '';
    var h = hot[e.from + '>' + e.to];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var sa = RAD[e.from] + 1, sb = RAD[e.to] + 3;
    return '<line x1="' + (a[0] + ux * sa) + '" y1="' + (a[1] + uy * sa) + '" x2="' + (b[0] - ux * sb) + '" y2="' + (b[1] - uy * sb) + '" stroke="' + (h ? '#C0392B' : e.kind === 'fk' ? '#16237C' : '#9AA3B8') + '" stroke-width="' + (h ? 3.2 : e.kind === 'fk' ? 2.2 : 1.4) + '" stroke-dasharray="' + (e.kind === 'fk' ? '0' : '5 4') + '" opacity="' + (h ? '1' : '.7') + '" marker-end="url(#a' + (h ? 'r' : '') + ')"/>';
  }).join('');
  var FS = ALL ? 13 : 15;
  var C = N.map(function (x) {
    var p = pos[x.id] || [0, 0]; var isHub = x.id === hub.id;
    var r = RAD[x.id];
    var s = SEL === x.id;
    var len = Math.sqrt(p[0] * p[0] + p[1] * p[1]) || 1;
    var ux = p[0] / len, uy = p[1] / len;
    var dist = r + (Math.abs(uy) > 0.5 ? (ALL ? 18 : 22) : (ALL ? 12 : 14));
    var lx = isHub ? p[0] : p[0] + ux * dist;
    var ly = isHub ? p[1] + 5 : p[1] + uy * dist + 5;
    var anc = isHub ? 'middle' : (ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle');
    return '<g data-id="' + esc(x.id) + '" style="cursor:pointer">' +
      '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + (isHub ? '#16237C' : s ? '#F1C40F' : '#E8EBF5') + '" stroke="#16237C" stroke-width="' + (s ? 3 : 1.3) + '"/>' +
      (isHub
        ? '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="' + (ALL ? 13 : 15) + '" font-weight="700" fill="#fff">' + esc(nm(x.id)) + '</text>'
        : '<text x="' + lx + '" y="' + ly + '" text-anchor="' + anc + '" font-size="' + FS + '" font-weight="700" fill="#16237C" stroke="#FBFCFE" stroke-width="4" stroke-linejoin="round" paint-order="stroke">' + esc(nm(x.id)) + '</text>' +
          '<text x="' + lx + '" y="' + (ly + (ALL ? 9 : 11)) + '" text-anchor="' + anc + '" font-size="' + (ALL ? 7 : 8.5) + '" fill="#8A93AA">' + esc(x.id) + '</text>') +
      '</g>';
  }).join('');
  var vb = ALL ? '-380 -380 760 760' : '-255 -250 510 500';
  return '<div class="card"><div class="h">\u0627\u0644\u062E\u0631\u064A\u0637\u0629<em>' + N.length + ' \u062C\u062F\u0648\u0644 \xB7 ' + V.edges.length + ' \u0639\u0644\u0627\u0642\u0629</em></div>' +
    '<svg id="msvg" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<marker id="a" markerWidth="11" markerHeight="11" refX="9" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,3.5 L0,7 z" fill="#16237C"/></marker>' +
    '<marker id="ar" markerWidth="12" markerHeight="12" refX="10" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L10,3.5 L0,7 z" fill="#C0392B"/></marker></defs>' +
    '<g id="vp" transform="translate(' + Z.tx + ',' + Z.ty + ') scale(' + Z.s + ')">' + L + C + '</g></svg>' +
    '<div class="ctrls"><button id="zin">\u062A\u0643\u0628\u064A\u0631 +</button><button id="zout">\u062A\u0635\u063A\u064A\u0631 \u2212</button><button id="zreset">\u0636\u0628\u0637</button><button id="zall" class="' + (ALL ? 'on' : '') + '">' + (ALL ? '\u0643\u0644 \u0627\u0644\u062C\u062F\u0627\u0648\u0644' : '\u0627\u0644\u062C\u062F\u0627\u0648\u0644 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629') + '</button></div>' +
    '<div class="mut" style="margin-top:8px">\u0627\u0633\u062D\u0628 \u0628\u0625\u0635\u0628\u0639\u0643 \u0644\u0644\u062A\u062D\u0631\u064A\u0643\u060C \u0648\u0642\u0631\u0651\u0628 \u0628\u0625\u0635\u0628\u0639\u064A\u0646 \u0644\u0644\u062A\u0643\u0628\u064A\u0631. \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0633\u0627\u0633\u064A \u0648\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u062A\u062D\u062A\u0647 \u0628\u062E\u0637 \u0635\u063A\u064A\u0631. \u0627\u0644\u0633\u0647\u0645 \u0628\u064A\u0634\u0627\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u0645\u0631\u062C\u0639\u064A. \u062E\u0637 \u0645\u062A\u0635\u0644 = \u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A \xB7 \u0645\u062A\u0642\u0637\u0639 = \u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637 \xB7 \u0623\u062D\u0645\u0631 = \u0633\u0644\u0633\u0644\u0629 \u0645\u062D\u0633\u0648\u0628\u0629.</div></div>';
}
function chains() {
  if (!G.chains.length) return '';
  var ch = G.chains.filter(function (c) { return c.id === CH; })[0];
  return '<div class="card"><div class="h">\u0633\u0644\u0627\u0633\u0644 \u0645\u062D\u0633\u0648\u0628\u0629<em>\u0641\u064A \u0627\u0644\u0643\u0648\u062F \u0645\u0634 \u0628\u0645\u0641\u062A\u0627\u062D</em></div><div class="chips">' +
    G.chains.map(function (c) { return '<button class="chip' + (CH === c.id ? ' on' : '') + '" data-c="' + esc(c.id) + '">' + esc(c.label) + '</button>'; }).join('') + '</div>' +
    (ch ? '<div style="margin-top:10px"><b>' + esc(ch.label) + '</b><div class="mut" style="margin-top:4px">' + esc(ch.note) + '</div><div class="mut" style="margin-top:6px">' + ch.steps.map(function (s) { return esc(nm(s)); }).join(' \u2190 ') + '</div></div>' : '<div class="mut" style="margin-top:8px">\u0627\u062E\u062A\u0627\u0631 \u0633\u0644\u0633\u0644\u0629 \u062A\u0634\u0648\u0641 \u0637\u0631\u064A\u0642\u0647\u0627 \u0639\u0644\u0649 \u0627\u0644\u062E\u0631\u064A\u0637\u0629.</div>') + '</div>';
}
function detail() {
  if (!SEL) return '';
  var o = out(SEL), i = inn(SEL);
  var li = function (e, d) { var other = d === 'o' ? e.to : e.from; var arrow = d === 'o' ? (nm(SEL) + ' \u2190 ' + nm(other)) : (nm(other) + ' \u2190 ' + nm(SEL)); return '<div class="pick"><b>' + esc(arrow) + '</b> <span class="mut">\xB7 ' + esc(other) + ' \xB7 ' + esc(e.col || '') + ' \xB7 ' + (e.kind === 'fk' ? '\u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A' : '\u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637') + '</span></div>'; };
  return '<div class="card"><div class="h">' + esc(nm(SEL)) + '<em>' + esc(SEL) + '</em></div>' +
    '<div style="font-weight:700;font-size:13px;margin:6px 0">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u0649</div>' + (o.length ? o.map(function (e) { return li(e, 'o'); }).join('') : '<div class="mut">\u0645\u0641\u064A\u0634</div>') +
    '<div style="font-weight:700;font-size:13px;margin:10px 0 6px">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647</div>' + (i.length ? i.map(function (e) { return li(e, 'i'); }).join('') : '<div class="mut">\u0645\u0641\u064A\u0634</div>') +
    '<div style="margin-top:10px"><button class="chip" id="cl">\u0627\u0642\u0641\u0644 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644</button></div></div>';
}
function list() {
  var q = Q.trim();
  var rows = G.nodes.slice().sort(function (a, b) { return deg(b) - deg(a); }).filter(function (x) {
    if (!q) return true;
    return nm(x.id).indexOf(q) >= 0 || x.id.toLowerCase().indexOf(q.toLowerCase()) >= 0;
  }).map(function (x) {
    var o = out(x.id).map(function (e) { return nm(e.to) + (e.kind === 'fk' ? '' : '\u2039' + e.col + '\u203A'); });
    var i = inn(x.id).map(function (e) { return nm(e.from) + (e.kind === 'fk' ? '' : '\u2039' + e.col + '\u203A'); });
    return '<div class="t" data-id="' + esc(x.id) + '"><b>' + esc(nm(x.id)) + '</b> <span class="mut">' + esc(x.id) + '</span>' +
      '<div class="d">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647: <span>' + (i.length ? esc(i.join('\u060C ')) : '\u0645\u0641\u064A\u0634') + '</span></div>' +
      '<div class="d">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u0649: <span>' + (o.length ? esc(o.join('\u060C ')) : '\u0645\u0641\u064A\u0634') + '</span></div></div>';
  }).join('');
  return '<div class="card"><div class="h">\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0641\u064A \u0627\u0644\u0627\u062A\u062C\u0627\u0647\u064A\u0646<em>' + G.nodes.length + ' \u062C\u062F\u0648\u0644</em></div>' +
    '<input id="mq" placeholder="\u062F\u0648\u0651\u0631 \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0648 \u0628\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A (\u0645\u062B\u0627\u0644: \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0623\u0648 members)" value="' + esc(Q) + '">' +
    (rows || '<div class="mut">\u0645\u0641\u064A\u0634 \u062C\u062F\u0648\u0644 \u0628\u0627\u0644\u0627\u0633\u0645 \u062F\u0647</div>') + '</div>';
}
function applyZ() {
  var vp = document.getElementById('vp');
  if (vp) vp.setAttribute('transform', 'translate(' + Z.tx + ',' + Z.ty + ') scale(' + Z.s + ')');
}
function zoom(d, cx, cy) {
  var ns = Math.max(0.6, Math.min(6, Z.s * d));
  if (cx == null) { Z.s = ns; } else {
    Z.tx = cx - (cx - Z.tx) * (ns / Z.s);
    Z.ty = cy - (cy - Z.ty) * (ns / Z.s);
    Z.s = ns;
  }
  applyZ();
}
function bindMap() {
  var svg = document.getElementById('msvg');
  if (!svg) return;
  var pts = {};
  var last = null;
  var pinch = null;
  svg.addEventListener('pointerdown', function (ev) {
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    svg.setPointerCapture(ev.pointerId);
    var ids = Object.keys(pts);
    if (ids.length === 1) last = { x: ev.clientX, y: ev.clientY };
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: Z.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; }
  });
  svg.addEventListener('pointermove', function (ev) {
    if (!pts[ev.pointerId]) return;
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2 && pinch) {
      var a = pts[ids[0]], b = pts[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) { var ns = Math.max(0.6, Math.min(6, pinch.s * (d / pinch.d))); Z.s = ns; applyZ(); }
      return;
    }
    if (last) {
      var rect = svg.getBoundingClientRect();
      var k = (ALL ? 760 : 470) / rect.width;
      Z.tx += (ev.clientX - last.x) * k;
      Z.ty += (ev.clientY - last.y) * k;
      last = { x: ev.clientX, y: ev.clientY };
      applyZ();
    }
  });
  var up = function (ev) { delete pts[ev.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (Object.keys(pts).length === 0) last = null; };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', function (ev) { ev.preventDefault(); var rect = svg.getBoundingClientRect(); var k = (ALL ? 760 : 470) / rect.width; zoom(ev.deltaY < 0 ? 1.15 : 0.87, (ev.clientX - rect.left) * k - 235, (ev.clientY - rect.top) * k - 235); }, { passive: false });
  var zi = document.getElementById('zin'); if (zi) zi.onclick = function () { zoom(1.3); };
  var zo = document.getElementById('zout'); if (zo) zo.onclick = function () { zoom(0.77); };
  var zr = document.getElementById('zreset'); if (zr) zr.onclick = function () { Z = { s: 1, tx: 0, ty: 0 }; applyZ(); };
  var za = document.getElementById('zall'); if (za) za.onclick = function () { ALL = !ALL; Z = { s: 1, tx: 0, ty: 0 }; draw(); };
}
function draw() {
  document.getElementById('app').innerHTML = svg() + chains() + detail() + list();
  Array.prototype.forEach.call(document.querySelectorAll('g[data-id]'), function (g) { g.onclick = function () { SEL = g.getAttribute('data-id'); draw(); }; });
  Array.prototype.forEach.call(document.querySelectorAll('.t[data-id]'), function (g) { g.onclick = function () { SEL = g.getAttribute('data-id'); draw(); }; });
  Array.prototype.forEach.call(document.querySelectorAll('.chip[data-c]'), function (b) { b.onclick = function () { CH = CH === b.getAttribute('data-c') ? '' : b.getAttribute('data-c'); draw(); }; });
  var cl = document.getElementById('cl'); if (cl) cl.onclick = function () { SEL = ''; draw(); };
  var mq = document.getElementById('mq');
  if (mq) { mq.oninput = function () { Q = mq.value; draw(); var n2 = document.getElementById('mq'); if (n2) { n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); } }; }
  bindMap();
}
draw();
<\/script></body></html>`;
}
__name(publicMapHtml, "publicMapHtml");
function exportMapSvg(graph, LBL) {
  const esc = /* @__PURE__ */ __name((v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), "esc");
  const nm = /* @__PURE__ */ __name((id) => LBL[id] || id, "nm");
  const N = graph.nodes.slice();
  const E = graph.edges.slice();
  const outOf = /* @__PURE__ */ __name((id) => E.filter((e) => e.from === id), "outOf");
  const inOf = /* @__PURE__ */ __name((id) => E.filter((e) => e.to === id), "inOf");
  const deg = /* @__PURE__ */ __name((x2) => outOf(x2.id).length + inOf(x2.id).length, "deg");
  const W = 1800, H = 1440;
  const hub = N.filter((x2) => x2.id === "members")[0] || N[0];
  const others = N.filter((x2) => x2.id !== hub.id).sort((a, b) => deg(b) - deg(a));
  const pos = {};
  pos[hub.id] = [W / 2, H / 2 + 20];
  const c1 = others.filter((x2) => outOf(x2.id).some((e) => e.to === hub.id) || inOf(x2.id).some((e) => e.from === hub.id));
  const c2 = others.filter((x2) => c1.indexOf(x2) < 0);
  const R1 = 345, R2 = 580;
  const cx = W / 2, cy = H / 2 - 10;
  c1.forEach((x2, i2) => {
    const a = i2 / Math.max(1, c1.length) * Math.PI * 2 - Math.PI / 2;
    pos[x2.id] = [cx + Math.cos(a) * R1, cy + Math.sin(a) * R1];
  });
  c2.forEach((x2, i2) => {
    const a = i2 / Math.max(1, c2.length) * Math.PI * 2 - Math.PI / 2 + 0.22;
    pos[x2.id] = [cx + Math.cos(a) * R2, cy + Math.sin(a) * R2];
  });
  const RAD = {};
  N.forEach((x2) => {
    RAD[x2.id] = x2.id === hub.id ? 62 : Math.max(20, Math.min(34, 14 + Math.sqrt(deg(x2)) * 5));
  });
  const lines = E.map((e) => {
    const a = pos[e.from], b = pos[e.to];
    if (!a || !b) return "";
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const sa = RAD[e.from] + 2, sb = RAD[e.to] + 6;
    return '<line x1="' + (a[0] + ux * sa).toFixed(1) + '" y1="' + (a[1] + uy * sa).toFixed(1) + '" x2="' + (b[0] - ux * sb).toFixed(1) + '" y2="' + (b[1] - uy * sb).toFixed(1) + '" stroke="' + (e.kind === "fk" ? "#16237C" : "#8E97AE") + '" stroke-width="' + (e.kind === "fk" ? 2.6 : 1.6) + '" stroke-dasharray="' + (e.kind === "fk" ? "0" : "8 6") + '" opacity="0.72" marker-end="url(#arw)"/>';
  }).join("");
  const nodes = N.map((x2) => {
    const p = pos[x2.id];
    const isHub = x2.id === hub.id;
    const r = RAD[x2.id];
    const dx = p[0] - cx, dy = p[1] - cy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const dist = r + 26 + (Math.abs(uy) > 0.55 ? 30 : 0);
    const lx = p[0] + ux * dist, ly = p[1] + uy * dist + 7;
    const anchor = isHub ? "middle" : ux > 0.35 ? "start" : ux < -0.35 ? "end" : "middle";
    const fs = isHub ? 30 : 21;
    return '<g><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" fill="' + (isHub ? "#16237C" : "#E9EDF7") + '" stroke="#16237C" stroke-width="2"/>' + (isHub ? '<text x="' + p[0] + '" y="' + (p[1] + 9) + '" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">' + esc(nm(x2.id)) + "</text>" : '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '" font-size="' + fs + '" font-weight="700" fill="#16237C" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">' + esc(nm(x2.id)) + '</text><text x="' + lx.toFixed(1) + '" y="' + (ly + 17).toFixed(1) + '" text-anchor="' + anchor + '" font-size="13" fill="#7C86A0">' + esc(x2.id) + "</text>") + "</g>";
  }).join("");
  const legend = '<g transform="translate(30,' + (H - 140) + ')"><rect x="0" y="0" width="470" height="104" rx="12" fill="#FFFFFF" stroke="#DCE1EE"/><line x1="18" y1="26" x2="76" y2="26" stroke="#16237C" stroke-width="2.6" marker-end="url(#arw)"/><text x="92" y="32" font-size="17" fill="#141A2E">\u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A (\u0627\u0644\u0633\u0647\u0645 \u0646\u0627\u062D\u064A\u0629 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u0645\u0631\u062C\u0639\u064A)</text><line x1="18" y1="56" x2="76" y2="56" stroke="#8E97AE" stroke-width="1.8" stroke-dasharray="8 6" marker-end="url(#arw)"/><text x="92" y="62" font-size="17" fill="#141A2E">\u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637 \u0628\u064A\u0646 \u062C\u062F\u0648\u0644\u064A\u0646</text><text x="18" y="92" font-size="16" fill="#4A5372">\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0633\u0627\u0633\u064A \u0648\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u062A\u062D\u062A\u0647 \xB7 ' + N.length + " \u062C\u062F\u0648\u0644 \xB7 " + E.length + " \u0639\u0644\u0627\u0642\u0629</text></g>";
  const title = '<text x="' + (W - 30) + '" y="52" text-anchor="end" font-size="34" font-weight="700" fill="#16237C">\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \xB7 \u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629</text><text x="' + (W - 30) + '" y="82" text-anchor="end" font-size="17" fill="#5A6382">\u0628\u062A\u062A\u0648\u0644\u062F \u0645\u0646 \u0634\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0641\u0633\u0647\u0627 \u2014 \u0623\u0633\u0645\u0627\u0621 \u0627\u0644\u062C\u062F\u0627\u0648\u0644 \u0648\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0628\u0633\u060C \u0645\u0641\u064A\u0634 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0639\u0636\u0627\u0621</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" font-family="system-ui,Segoe UI,Tahoma,sans-serif" direction="ltr"><defs><marker id="arw" markerWidth="14" markerHeight="14" refX="12" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L12,4.5 L0,9 z" fill="#16237C"/></marker></defs><rect width="' + W + '" height="' + H + '" fill="#F7F9FD"/>' + title + lines + nodes + legend + "</svg>";
}
__name(exportMapSvg, "exportMapSvg");


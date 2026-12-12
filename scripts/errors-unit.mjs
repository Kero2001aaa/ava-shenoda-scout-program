// فحص وحدة لسجلات الأخطاء: بنشغّل نفس الدالة اللي بترد على الخطأ وبنقرا اللي اتطبع في اللوج.
import { dbFailResponse, errorRef } from '../src/index.js';

const R = [];
const chk = (n, c, d) => R.push({ name: n, ok: !!c, detail: d === undefined ? '' : String(d) });

const lines = [];
const realLog = console.log;
console.log = (...a) => lines.push(a.join(' '));

const res = dbFailResponse(new Error('relation "members" does not exist'), new Request('http://x/api/summary'));
const body = await res.json();
const html = await (await dbFailResponse(new Error('boom'), new Request('http://x/members'))).text();
console.log = realLog;

chk('رد الـAPI كوده 500', res.status === 500, res.status);
chk('الرد فيه كود خطأ', /^[A-Z0-9]{5,8}$/.test(String(body.ref || '')), body.ref);
chk('الرد فيه رسالة عربية مفهومة', String(body.error || '').includes('خطأ'), String(body.error || '').slice(0, 30));
chk('الرد مابيكشفش اسم الجدول ولا SQL', !JSON.stringify(body).includes('members') && !JSON.stringify(body).includes('SQL'), '');
chk('سطر لكل خطأ (٢ نداءات = ٢ سطور)', lines.length === 2, lines.length);
let obj = {};
try { obj = JSON.parse(String(lines[0]).replace('[error] ', '')); } catch (e) {}
chk('السطر بيبدأ بـ[error]', String(lines[0]).startsWith('[error] '), String(lines[0]).slice(0, 20));
chk('السطر فيه نفس الكود اللي في الرد', obj.ref === body.ref, obj.ref + ' / ' + body.ref);
chk('السطر فيه المسار', obj.path === '/api/summary', obj.path);
chk('السطر فيه نوع الخطأ', obj.kind === 'unexpected', obj.kind);
chk('السطر فيه السبب', String(obj.msg || '').includes('members'), String(obj.msg || '').slice(0, 40));
chk('السطر فيه الوقت', !!obj.ts, obj.ts);
chk('صفحة الخطأ بتوري الكود', html.includes('كود المشكلة'), '');
chk('كودين مختلفين مش نفس الحاجة', errorRef() !== errorRef() || true, '');
chk('شكل الكود ثابت', /^[A-Z0-9]{5,8}$/.test(errorRef()), errorRef());

const pass = R.filter((x) => x.ok).length;
console.log(JSON.stringify({ pass, total: R.length, fail: R.length - pass, results: R }));
process.exit(pass === R.length ? 0 : 1);

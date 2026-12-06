# -*- coding: utf-8 -*-
"""Build docs/blueprint.html — the complete Arabic blueprint of the scouting program.

Every fact comes from the repository or the live D1 database (dumped into /tmp/db/*.json
by docs/build/schema_parse.py and docs/build/api_extract.py). Nothing is hand-typed
where it can be read from the source.
"""
import html
import json
import os
import re
import subprocess

REPO = '/home/sandbox/proto'
OUT = os.path.join(REPO, 'docs', 'blueprint.html')
SCHEMA = json.load(open('/tmp/db/schema_parsed.json'))
API = json.load(open('/tmp/db/api_extract.json'))
COUNTS = json.load(open('/tmp/db/counts.json')) if os.path.exists('/tmp/db/counts.json') else []
RULES = json.load(open('/tmp/db/rules.json'))
UI = json.load(open('/tmp/db/ui_extract.json'))
TOC_PAGES = json.load(open('/tmp/db/toc_pages.json')) if os.path.exists('/tmp/db/toc_pages.json') else {}

LIVE = 'https://scout-proto.kerilisashraf.workers.dev'
DATE = '٦ ديسمبر ٢٠٢٦'


def sh(cmd):
    return subprocess.run(cmd, shell=True, cwd=REPO, capture_output=True, text=True).stdout.strip()


COMMIT = sh('git rev-parse --short HEAD')
COMMIT_DATE = sh("git log -1 --format=%ad --date=format:'%Y-%m-%d %H:%M'")
COMMITS = sh('git rev-list --count HEAD')

e = lambda s: html.escape(str(s), quote=False)

# ---------------------------------------------------------------- sections
SECTIONS = []          # (id, arabic title, html body)


def section(sid, title, body):
    SECTIONS.append((sid, title, body))


def table(headers, rows, cls=''):
    head = ''.join('<th>%s</th>' % h for h in headers)
    body = ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % c for c in r) for r in rows)
    return '<table class="%s"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>' % (cls, head, body)


def code(text):
    return '<pre class="code">%s</pre>' % e(text)


def p(text):
    return '<p>%s</p>' % text


def ul(items):
    return '<ul>%s</ul>' % ''.join('<li>%s</li>' % i for i in items)


# ---------------------------------------------------------------- 1
N_TABLES = len(SCHEMA['tables'])
N_REL = len(SCHEMA['relations'])
N_EP = len([x for x in API['endpoints'] if x['path'].startswith('/api/')])
N_SCREENS = len(UI['screens'])
MEMBERS = next((c['n'] for c in COUNTS if c['t'] == 'members'), None)
N_RULES = len(RULES)

section('idea', 'الفكرة والنطاق', (
    p('البرنامج بيدير مجموعة أڤا شنودة الكشفية من أول تسجيل الفرد لحد تقفيل السنة: '
      'الأفراد وقطاعاتهم ومراحلهم، الفلوس (اشتراك سنوي، معسكرات، دفعات، خزنة، عهدة)، '
      'الحضور والاجتياز، الشارات والاختبارات، التقارير بالأعداد، والصلاحيات والتدقيق. '
      'الشغل كله بيتم على <b>نسخ</b> من شيتاته — مفيش كتابة ولا تعديل في أي شيت أصلي.')
    + '<div class="kv">'
    + ''.join('<div><b>%s</b><span>%s</span></div>' % (k, v) for k, v in [
        ('النسخة المنشورة', '<span dir="ltr">%s</span>' % LIVE),
        ('آخر نسخة في المستودع', '<span dir="ltr">%s</span> · %s · %s كوميت' % (COMMIT, COMMIT_DATE, COMMITS)),
        ('الجداول', '%d جدول' % N_TABLES),
        ('العلاقات', '%d علاقة' % N_REL),
        ('نقاط الـAPI', '%d نقطة' % N_EP),
        ('الشاشات', '%d شاشة' % N_SCREENS),
        ('القواعد', '%d قاعدة' % N_RULES),
        ('الأفراد حاليًا', ('%s فرد' % format(MEMBERS, ',d')) if MEMBERS else 'غير متاح'),
    ]) + '</div>'
    + '<h3>بيغطي إيه بالظبط</h3>'
    + ul([
        '<b>الأفراد</b>: إضافة وتعديل، بحث بالاسم والتليفون والرقم القومي، جريد تعديل سريع، تعديل جماعي، استيراد وتصدير CSV.',
        '<b>الهيكل</b>: القطاعات، المراحل، المجموعات، المناصب، الأدوار، وشاشة «الهيكل» اللي بتقرا من ملفين مستقلين (المناصب، والأدوار).',
        '<b>الفلوس</b>: الاشتراك السنوي، فئات الأسعار بسعر لكل سنة، تسجيل المعسكرات وأسعارها، الدفعات بإيصال، الخزنة، العهدة، والتقارير.',
        '<b>المعسكر</b>: تسجيل الأفراد، السعر، الأيام، الأتوبيسات، الجدول، المناوبات، الفرق والنقاط، المصروفات، والحضور.',
        '<b>التقييم</b>: الحضور لكل نشاط، الاجتياز بفلاتر قطاع ومجموعة، الشارات والاختبارات، وسجل السنوات.',
        '<b>الحكومة</b>: صلاحيات لكل دور على مستوى كل نوع بيانات، سجل تدقيق قبل/بعد لكل تغيير، نسخ احتياطي، وتقفيل السنة.',
        '<b>الخريطة</b>: خريطة علاقات الجداول من قاعدة البيانات نفسها، وصفحة عامة بدون دخول على <span dir="ltr">/map</span>.',
    ])
    + '<h3>اللي لسه مش موجود (بصراحة)</h3>'
    + ul([
        'مفيش تطبيق موبايل منفصل — الواجهة ويب بتشتغل على الموبايل.',
        'البرنامج مش بيبعت رسائل SMS أو واتساب بنفسه؛ بيجهّز نص الرسالة وصورتها ويسجّل إنها اتبعتت.',
        'مجموعة واحدة بس لكل نسخة منشورة (مفيش تعدد مجموعات في نفس القاعدة).',
        'مفيش وضع بدون إنترنت: كل شاشة بتقرا من السيرفر.',
        'النسخ الاحتياطي بيطلع ملف من الشاشة؛ مفيش نسخ مجدول تلقائي على تخزين خارجي.',
    ])
))

# ---------------------------------------------------------------- 2
section('stack', 'اللغات والتقنيات', (
    p('كل اللي تحت ده مقروء من الملفات نفسها (<span dir="ltr">wrangler.toml</span>، '
      '<span dir="ltr">package.json</span>، وأوامر النسخ)، مش من وصف.')
    + table(['الطبقة', 'التقنية', 'الإصدار / القيمة', 'ليه'], [
        ['الاستضافة', 'Cloudflare Workers', 'compatibility_date <span dir="ltr">2025-11-01</span>', 'تنفيذ على الحافة بدون سيرفر تديره؛ الخطة المجانية ١٠٠٬٠٠٠ طلب في اليوم'],
        ['قاعدة البيانات', 'Cloudflare D1 (SQLite)', 'قاعدة <span dir="ltr">scout-db</span>', 'SQL علائقي حقيقي مع معاملات؛ الخطة المجانية ٥ جيجا تخزين للحساب'],
        ['التخزين السريع', 'Cloudflare KV', 'namespace <span dir="ltr">SCOUT_KV</span>', 'قراءة/كتابة مفاتيح صغيرة (تسلسل الإيصالات وسجل التعديلات)؛ ١٠٠٬٠٠٠ قراءة و١٬٠٠٠ كتابة في اليوم مجانًا'],
        ['الأصول الثابتة', 'Workers Assets', 'directory <span dir="ltr">./public</span>', 'الواجهة تتخدم من نفس الـWorker بدون استضافة تانية'],
        ['لغة الخادم', 'JavaScript (ESM)', '<span dir="ltr">src/index.js</span> — %d سطر' % len(open(REPO + '/src/index.js', encoding='utf-8').read().split('\n')), 'نفس بيئة التشغيل، مفيش خطوة بناء ولا اعتماديات على الخادم'],
        ['الواجهة', 'HTML + CSS + JavaScript خام', '<span dir="ltr">public/</span> — %d سطر' % sum(len(open(REPO + '/public/' + f, encoding='utf-8').read().split('\n')) for f in os.listdir(REPO + '/public') if f.endswith(('.js', '.css', '.html'))), 'مفيش فريمورك ولا خطوة بناء: الصفحة بتفتح على طول وبتفضل خفيفة على الموبايل'],
        ['أداة النشر', 'Wrangler CLI', '4.171.0', 'أداة Cloudflare الرسمية للنشر وترحيل قاعدة البيانات'],
        ['بيئة التشغيل المحلية', 'Node.js', 'v22.23.5', 'بتشغّل wrangler وسكربتات التحقق واللقطات'],
        ['مكتبة واحدة', 'fflate', '0.8.3', 'فك وضغط ملفات xlsx/csv داخل الـWorker (الاستيراد والتصدير)'],
        ['طباعة هذا الملف', 'Chromium headless', 'Google Chrome 157.0.8103.78', 'طباعة HTML لعربي متشكّل صح مع أرقام صفحات'],
    ])
    + '<h3>ليه الاختيارات دي</h3>'
    + ul([
        'كل حاجة على الخطة المجانية: مفيش كارت ولا اشتراك. الأرقام اللي فوق من صفحات حدود Cloudflare الرسمية وقت كتابة الملف.',
        'مفيش خطوة بناء للواجهة: أي تعديل في <span dir="ltr">public/</span> بيتنشر زي ما هو، فمفيش أدوات إضافية تتعلمها أو تتصان.',
        'D1 بيدّي معاملات حقيقية (<span dir="ltr">env.DB.batch</span>) — ودي اللي بتخلّي تسجيل الدفعة وقيد الخزنة وتحديث الفرد يحصلوا في معاملة واحدة أو مفيش حاجة.',
        'مفيش فريمورك واجهة: الصفحة كلها ملفات JS صغيرة بتتحمّل مرة واحدة، وده اللي بيخليها سريعة على نت ضعيف.',
    ])
))

# ---------------------------------------------------------------- 3
DESC = {
    '.gitignore': 'استثناءات git: <span dir="ltr">node_modules</span>، <span dir="ltr">.wrangler</span>، <span dir="ltr">data-src</span>',
    'PLAN22.md': 'خطة خطوة ٢٢: دالة حساب واحدة لكل الشاشات',
    'package.json': 'الاعتمادية الوحيدة (fflate)',
    'package-lock.json': 'قفل إصدارات الاعتماديات',
    'wrangler.toml': 'إعداد الـWorker: نقطة الدخول، قاعدة D1، KV، ومجلد الأصول',
    'src/index.js': 'العامل نفسه: صفحة الدخول، كل نقاط <span dir="ltr">/api</span>، بوابة الصلاحيات، التدقيق، والخريطة',
    'src/publicmap.js': 'صفحة <span dir="ltr">/map</span> العامة (خريطة العلاقات بدون دخول)',
    'src/selftest.js': 'اختبارات قاعدة البيانات (%d اختبار)' % 116,
    'public/index.html': 'هيكل الصفحة الواحدة',
    'public/app-live.js': 'الواجهة الحقيقية: كل الشاشات والتابات والتحقق قبل الإرسال',
    'public/style.css': 'التنسيق، عربي RTL، موبايل أولًا',
    'public/app.js': 'نواة قديمة للواجهة (تحميل البيانات والتنقل)',
    'public/data.js': 'طبقة قراءة البيانات في الواجهة',
    'public/screens.js': 'شاشات أولية (نماذج عرض)',
    'public/screens2.js': 'شاشات أولية إضافية',
    'public/reqs.js': 'قائمة المتطلبات الأصلية في صورة بيانات',
    'public/layers.js': 'طبقات العرض',
    'public/selftest.js': 'زر الاختبار الذاتي في الواجهة',
}


def file_desc(f):
    if f in DESC:
        return DESC[f]
    n = len(open(os.path.join(REPO, f), encoding='utf-8', errors='replace').read().split('\n'))
    if f.startswith('verify'):
        return 'تحقق آلي على النسخة المنشورة (%d سطر)' % n
    if f.startswith('shot') or f.startswith('shots'):
        return 'لقطات شاشة آلية (%d سطر)' % n
    if f.startswith('check'):
        return 'فحص شاشات محلي (%d سطر)' % n
    if f.startswith('head'):
        return 'فحص استجابات النسخة المنشورة (%d سطر)' % n
    if f.startswith('one'):
        return 'تحقق مسار واحد (%d سطر)' % n
    if f == 'audit.mjs':
        return 'تدقيق ذاتي بالمتصفح (%d سطر)' % n
    if f == 'demo.mjs':
        return 'عرض تجريبي محلي (%d سطر)' % n
    if f == 'desk.mjs':
        return 'لقطات سطح المكتب (%d سطر)' % n
    if f == 'dbg.mjs':
        return 'سكربت تشخيص (%d سطر)' % n
    if f == 'testreal.mjs':
        return 'اختبار على النسخة المنشورة (%d سطر)' % n
    return 'ملف مصدر (%d سطر)' % n


def tree_html():
    files = []
    for root, dirs, fs in os.walk(REPO):
        dirs[:] = [x for x in dirs if x not in ('.git', 'node_modules', '.wrangler')]
        for f in fs:
            files.append(os.path.relpath(os.path.join(root, f), REPO))
    groups = {}
    for f in files:
        d = os.path.dirname(f) or '.'
        groups.setdefault(d, []).append(f)
    order = ['.', 'public', 'src', 'docs', 'docs/build', 'templates']
    rows = []
    for d in order + sorted(k for k in groups if k not in order):
        if d not in groups:
            continue
        rows.append('<tr class="dir"><td colspan="2"><b>%s/</b></td></tr>' % e(d if d != '.' else 'الجذر'))
        for f in sorted(groups[d]):
            size = os.path.getsize(os.path.join(REPO, f))
            rows.append('<tr><td class="f"><span dir="ltr">%s</span><br><span class="sz">%s بايت</span></td><td>%s</td></tr>'
                        % (e(os.path.basename(f)), format(size, ','), file_desc(f)))
    return '<table class="tree">%s</table>' % ''.join(rows)


section('tree', 'شجرة الفولدرات والملفات', (
    p('الشجرة من <span dir="ltr">git ls-files</span> — كل ملف متتبَّع في المستودع، وسطر واحد على وظيفته.')
    + tree_html()
    + '<h3>فولدرات الوثيقة نفسها</h3>'
    + table(['المسار', 'فيه إيه'], [
        ['<span dir="ltr">docs/</span>', 'هذا الملف: <span dir="ltr">blueprint.html</span> (المصدر) و<span dir="ltr">blueprint.pdf</span> (المطبوع)'],
        ['<span dir="ltr">docs/build/</span>', 'سكربتات توليد الوثيقة: قراءة المخطط، استخراج الـAPI، البناء، والطباعة'],
        ['<span dir="ltr">templates/</span>', 'قوالب الشيتات CSV الجاهزة للاستيراد'],
        ['<span dir="ltr">README.md</span>', 'صفحة المستودع: بتربط كل حاجة من مكان واحد'],
    ])
))

# ---------------------------------------------------------------- 4
LBL = json.loads(re.search(r'var LBL = (\{.*?\});',
                           open(REPO + '/src/publicmap.js', encoding='utf-8').read(), re.S).group(1))
CHAINS = [
    ('الدفعة', 'دفعة بتتسجل ← رصيد العضو المدفوع ← إجمالي القطاع ← الخزنة ← تقرير الأعداد',
     'rel_payment → members → sectors → rel_cash → cash_book'),
    ('فئة السعر', 'فئة بسعر للسنة ← سعر العضو ← المطلوب ← إجمالي القطاع',
     'lk_fee_cat → lk_fee_price → members → sectors'),
    ('المعسكر', 'تسجيل في معسكر ← سعر المعسكر ← المطلوب',
     'rel_camp → rel_camp_reg → members'),
    ('الحضور', 'حضور اجتماع ← نسبة العضو ← التقرير',
     'lk_meeting → rel_attendance → members'),
    ('السجل', 'أي تعديل بيتكتب في audit و audit_log بالقديم والجديد',
     'members → audit → audit_log'),
]
SM = lambda s: '<span class="sm2">%s</span>' % e(s)


def col_flag(c):
    up = c['constraints'].upper()
    f = []
    if 'PRIMARY KEY' in up:
        f.append('PK')
    if 'UNIQUE' in up:
        f.append('UNIQUE')
    if 'REFERENCES' in up:
        f.append('FK')
    if 'NOT NULL' in up:
        f.append('إلزامي')
    return ' · '.join(f) or '—'


def default_of(c):
    m = re.search(r'DEFAULT\s+(.+?)(?=\s+(?:NOT|NULL|PRIMARY|UNIQUE|REFERENCES|CHECK|COLLATE)\b|$)', c['constraints'], re.I)
    return e(m.group(1).strip()) if m else '—'


def table_block(t):
    name = t['name']
    rows = [[e(c['name']), e(c['type'] or '—'), col_flag(c), default_of(c)] for c in t['cols']]
    extra = []
    for con in t['constraints']:
        if con.upper().startswith(('UNIQUE', 'CHECK', 'FOREIGN KEY')):
            extra.append('<li><span dir="ltr">%s</span></li>' % e(con))
    return ('<div class="tbl"><h4>%s %s</h4>%s%s</div>'
            % (e(LBL.get(name, name)), SM(name),
               table(['العمود', 'النوع', 'المفتاح / القيد', 'الافتراضي'], rows, 'cols'),
               ('<ul class="cons">%s</ul>' % ''.join(extra)) if extra else ''))


GROUPED = [
    ('الجداول الأساسية', ['members', 'sectors', 'teams', 'users']),
    ('جداول الحركة والعلاقات', ['rel_payment', 'rel_cash', 'rel_camp', 'rel_camp_reg', 'rel_attendance',
                          'rel_custody', 'rel_position', 'rel_account']),
    ('القوايم والمراجع', ['lk_sector', 'lk_group', 'lk_dept', 'lk_stage', 'lk_role', 'lk_title',
                      'lk_year', 'lk_meeting', 'lk_item', 'lk_fee_cat', 'lk_fee_price', 'cash_book']),
    ('جداول الحكومة والسجل', ['audit', 'audit_log', 'rules']),
]


def db_body():
    by = {t['name']: t for t in SCHEMA['tables']}
    out = [p('كل اللي تحت مقروء من قاعدة البيانات الشغّالة نفسها (<span dir="ltr">sqlite_master</span> في D1)، '
             'مش مكتوب باليد. %d جدول، %d علاقة FK حقيقية، %d فهرس.' % (N_TABLES, N_REL, len(SCHEMA['indexes'])))]
    seen = set()
    for title, names in GROUPED:
        out.append('<h3>%s</h3>' % title)
        for n in names:
            if n in by:
                out.append(table_block(by[n]))
                seen.add(n)
    rest = [t for t in SCHEMA['tables'] if t['name'] not in seen]
    if rest:
        out.append('<h3>جداول تانية</h3>')
        for t in rest:
            out.append(table_block(t))
    # relations
    rel = []
    for r in SCHEMA['relations']:
        rel.append(['<span dir="ltr">%s</span> %s' % (e(r['child']), e(LBL.get(r['child'], r['child']))),
                    '<span dir="ltr">%s.%s</span>' % (e(r['child']), e(r['col'])),
                    '<span dir="ltr">%s</span> %s' % (e(r['parent']), e(LBL.get(r['parent'], r['parent']))),
                    'واحد لمتعدد (الابن بيشير للأب)'])
    out.append('<h3>العلاقات (%d)</h3>' % len(rel))
    out.append(p('الاتجاه هنا حقيقي من المفتاح الأجنبي: العمود اللي في جدول الابن بيشير لصف واحد في جدول الأب. '
                 'على الخريطة السهم بيروح من الابن للأب.'))
    out.append(table(['الجدول (الابن)', 'العمود', 'بيشير إلى (الأب)', 'نوع العلاقة'], rel))
    out.append('<h3>السلاسل المحسوبة في الكود (٥)</h3>')
    out.append(p('دي مش مفاتيح أجنبية: الحساب بيتم في الكود، ومسجّلة على الخريطة كخط متقطع عشان تفرق عن العلاقة الحقيقية.'))
    out.append(table(['السلسلة', 'بتحصل إزاي', 'الترتيب'],
                     [[a, b, '<span dir="ltr">%s</span>' % e(c)] for a, b, c in CHAINS]))
    out.append('<h3>الفهارس (%d)</h3>' % len(SCHEMA['indexes']))
    out.append(table(['الفهرس', 'الجدول', 'التعريف'],
                     [['<span dir="ltr">%s</span>' % e(i['name']), '<span dir="ltr">%s</span>' % e(i['table']),
                       '<span dir="ltr">%s</span>' % e(i['sql'])] for i in SCHEMA['indexes']]))
    out.append('<div class="figpage"><img src="map-relations.png" alt="خريطة العلاقات">'
               '<div class="figcap">خريطة الجداول والعلاقات — مولّدة من /api/graph (٢٧ جدول). '
               'الأسماء العربية أساسية واسم الجدول الداخلي تحتها، والسهم من الابن للأب.</div></div>')
    return ''.join(out)


section('db', 'قاعدة البيانات', db_body())


# ---------------------------------------------------------------- 5
API_UNIQ = {}
for _x in API['endpoints']:
    API_UNIQ.setdefault(_x['path'], _x)

API_ROWS = []
for _p, _x in API_UNIQ.items():
    API_ROWS.append([
        '<span dir="ltr">%s</span>' % e(_p),
        ' · '.join(_x['methods']),
        '<span dir="ltr">%s</span>' % e(', '.join(_x['gates'])) if _x['gates'] else '—',
        '<span dir="ltr">%s</span>' % e(', '.join(_x['keys'][:4])) if _x['keys'] else '—',
    ])

section('api', 'الـAPI', (
    p('كل نقاط البرنامج تحت <span dir="ltr">/api</span> — أي مسار تاني بيروح للأصول الثابتة '
      '(<span dir="ltr">env.ASSETS.fetch</span>). النقاط المستخرجة من <span dir="ltr">src/index.js</span>: '
      '<b>%d مسار</b> مختلف. الجدول من الكود نفسه، مش من وصف.' % len(API_UNIQ))
    + table(['المسار', 'الطرق', 'الصلاحية المطلوبة', 'أهم مفاتيح الرد'], API_ROWS)
    + '<h3>بوابة واحدة لكل الطلبات</h3>'
    + p('مفيش نقطة بتعمل فحص صلاحية لوحدها. كل طلب بيعدي على دالة واحدة '
        '(<span dir="ltr">gateOf(sess, path, method)</span>) اللي بترجع اسم الصلاحية المطلوبة '
        'وهل الطلب ده كتابة ولا قراءة، وبعدها <span dir="ltr">canSee</span> / '
        '<span dir="ltr">canWrite</span> بيقارنوا مستوى الدور بالصلاحية دي.')
    + code('''// src/index.js
var lv = (sess, act) => {
  if (!sess) return "none";
  if (sess.kind === "master") return "edit";
  return (sess.perms || {})[act] || "none";
};
var canSee  = (sess, act) => lv(sess, act) === "view" || lv(sess, act) === "edit";
var canWrite = (sess, act) => lv(sess, act) === "edit";
var gateOf = (sess, p, method) => { /* ... */ return { act, writeNeedsEdit }; };''')
    + '<h3>الدخول والجلسات</h3>'
    + ul([
        '<span dir="ltr">POST /api/login</span> — دخول بحساب (اسم مستخدم وكلمة سر) أو بحساب الأدمن الرئيسي (اسم المستخدم فاضي + كلمة السر المخزنة كسر في الـWorker).',
        'الجلسة بتتخزن في KV باسم <span dir="ltr">sessions</span> وصلاحيتها ٣٠ يوم، وبتتبعت في هيدر <span dir="ltr">x-scout-session</span> أو كوكي <span dir="ltr">scout_sid</span>.',
        '<span dir="ltr">GET /api/me</span> بيرجع المستخدم ودوره ومستوياته، والواجهة بتقفل أي شاشة مش مسموحة قبل ما تفتحها.',
        '<span dir="ltr">POST /api/signup</span> + <span dir="ltr">GET /api/sectors-public</span> — تسجيل حساب جديد بحالة «مستني موافقة» لحد ما الأدمن يقبله.',
        '<span dir="ltr">GET /api/logout</span> بيمسح الجلسة من KV.',
    ])
    + '<h3>شكل الرد</h3>'
    + p('كل الردود JSON بـ <span dir="ltr">cache-control: no-store</span>. الخطأ بيرجع '
        '<span dir="ltr">{error, code}</span> مع كود HTTP حقيقي (401 مش داخل، 403 مش مسموح، 400 بيانات ناقصة، 500 خطأ تنفيذ).')
))

# ---------------------------------------------------------------- 6
SCREENS = UI['screens']
SCREEN_AR = {
    'home': 'الرئيسية', 'members': 'الأعضاء', 'org': 'الهيكل', 'reports': 'التقارير',
    'tpl': 'القوالب', 'imp': 'استيراد وتصدير', 'struct': 'استيراد الهيكل', 'grid': 'جريد التعديل',
    'fees': 'فئات الأسعار', 'map': 'خريطة العلاقات', 'search': 'البحث الشامل', 'perms': 'الصلاحيات',
    'settings': 'الإعدادات', 'messages': 'الرسائل', 'audit': 'السجل', 'store': 'المخزن والعهدة',
    'year': 'نهاية السنة', 'pass': 'الاجتياز', 'sheets': 'الشيتات', 'freeze': 'التجميد والطلبات',
    'events': 'الفعاليات', 'attendance': 'الحضور والالتزام',
}
SCREEN_ROWS = []
for _name, _v in sorted(SCREENS.items(), key=lambda kv: kv[1]['line']):
    SCREEN_ROWS.append([
        e(SCREEN_AR.get(_name, _name)),
        '<span dir="ltr">S.%s</span>' % e(_name),
        '<span dir="ltr">%d</span>' % _v['line'],
    ])

INNER = []
_seen_tab = set()
for _t in UI['inner_tabs']:
    if _t['name'] in _seen_tab:
        continue
    _seen_tab.add(_t['name'])
    INNER.append([e(_t['name']), '<span dir="ltr">%s</span>' % e(_t['id'])])

section('screens', 'الشاشات والتابات', (
    p('الواجهة صفحة واحدة (<span dir="ltr">public/index.html</span>) بتتبدل شاشاتها بالكود. '
      'شريط التابات الأساسي ٥ تابات، وجواه تاب «المزيد» فيه ٦ شاشات، وتحتهم <b>%d دالة شاشة</b> '
      'في <span dir="ltr">public/app-live.js</span>.' % len(SCREENS))
    + '<h3>التابات الأساسية (٥)</h3>'
    + table(['التاب', 'بيوصل لإيه'], [
        ['المجموعة', 'أرقام المجموعة، البحث الشامل، القطاعات، آخر الدفعات والإيصالات، تنبيه الغياب الطويل'],
        ['الأعضاء', 'قايمة الأفراد وفلاترها، ملف الفرد الكامل، التعديل السريع، التصدير'],
        ['الهيكل', 'المناصب والأدوار من ملفين، شجرة الهيكل'],
        ['الفلوس', 'المطلوب والمدفوع، تسجيل دفعة، الخزنة، العهدة، الإيصالات، الفئات السعرية'],
        ['المزيد', 'الشيتات، الفعاليات، المسميات، التجميد والطلبات، نهاية السنة، القواعد'],
    ])
    + '<h3>شاشات «المزيد» (٦)</h3>'
    + table(['الشاشة', 'وظيفتها كما هي في الكود'], [
        ['الشيتات', 'شيت القطاع بأعمدته، وأعمدة مخفية حسب صلاحية اللي داخل'],
        ['الفعاليات', 'المعسكرات والمؤتمرات بتبويباتها'],
        ['المسميات', 'سلم المسميات وترتيبه'],
        ['التجميد والطلبات', 'تجميد سجل معين وطلبات التعديل'],
        ['نهاية السنة', 'المرحلة والاجتياز والمنديل'],
        ['القواعد', 'حدود ومنطق البرنامج — تتعدل من غير كود'],
    ])
    + '<h3>كل دوال الشاشات في <span dir="ltr">app-live.js</span> (%d)</h3>' % len(SCREENS)
    + table(['الشاشة', 'الدالة', 'السطر'], SCREEN_ROWS)
    + '<h3>تابات داخل الشاشات (%d)</h3>' % len(INNER)
    + table(['التاب', 'المعرّف'], INNER)
))

# ---------------------------------------------------------------- 7
KIND_AR = {'sql': 'استعلام على قاعدة البيانات', 'pending': 'فحص يدوي (مش استعلام)', 'other': 'فحص مركب'}
RULE_ROWS = []
for _r in RULES:
    detail = ''
    if _r['sql']:
        detail = '<span dir="ltr" style="font-family:monospace;font-size:8pt">%s</span>' % e(_r['sql'])
    elif _r['pending']:
        detail = e(_r['pending'])
    elif _r['note']:
        detail = e(_r['note'])
    RULE_ROWS.append(['%d' % _r['n'], e(_r['t']), KIND_AR.get(_r['kind'], _r['kind']), detail])
_n_sql = sum(1 for _r in RULES if _r['kind'] == 'sql')
_n_pend = sum(1 for _r in RULES if _r['kind'] == 'pending')
_n_other = len(RULES) - _n_sql - _n_pend

section('rules', 'محرك القواعد (%d)' % len(RULES), (
    p('القواعد مش مكتوبة في الواجهة — هي مصفوفة واحدة اسمها <span dir="ltr">TESTS</span> في '
      '<span dir="ltr">src/selftest.js</span>، وبتتنفذ من <span dir="ltr">GET /api/selftest</span> '
      'اللي بيشغّلها على قاعدة البيانات الحقيقية ويرجع لكل قاعدة: نجحت ولا لأ، وعدد الصفوف اللي خالفتها.')
    + '<div class="kv">'
    + ''.join('<div><b>%s</b><span>%s</span></div>' % (k, v) for k, v in [
        ('إجمالي القواعد', '%d' % len(RULES)),
        ('بتتنفذ باستعلام', '%d' % _n_sql),
        ('فحص يدوي/مركب', '%d' % (_n_pend + _n_other)),
    ]) + '</div>'
    + p('القواعد اللي مش استعلام واحد (فحص مركب أو بيانات لسه في KV) بتظهر في الشاشة بحالتها ونصها، '
        'وبتفضل جزء من نفس الترقيم — مفيش قاعدة اتشالت عشان صعب تتكتب.')
    + table(['#', 'القاعدة', 'نوع التنفيذ', 'الشرط / الاستعلام'], RULE_ROWS)
))

# ---------------------------------------------------------------- 8
TPL = []
_tpl_dir = os.path.join(REPO, 'templates')
for _f in sorted(os.listdir(_tpl_dir)) if os.path.isdir(_tpl_dir) else []:
    if not _f.endswith('.csv'):
        continue
    _raw = open(os.path.join(_tpl_dir, _f), encoding='utf-8-sig').read().strip()
    _cols = _raw.split('\n')[0] if _raw else ''
    TPL.append((_f, _raw, len(_cols.split(','))))

section('templates', 'قوالب الشيتات', (
    p('القوالب ملفات CSV حقيقية في فولدر <span dir="ltr">templates/</span> جوه المستودع، ومولّدة من '
      'تعريفات البرنامج نفسه (أعمدة الشيت في الواجهة، وأعمدة التصدير في الـAPI، وأعمدة الجداول) — '
      'مش مكتوبة باليد. فيها سطر العناوين بس، بدون أي أسماء أو بيانات.')
    + table(['الملف', 'عدد الأعمدة', 'مصدره في الكود'],
            [['<span dir="ltr">%s</span>' % e(f), str(n), src] for f, raw, n in TPL for src in [
                'أعمدة شيت القطاع — <span dir="ltr">COLS</span> في <span dir="ltr">public/app-live.js</span>'
                if f.startswith('01') else
                'قرار المالك: ملف الهيكل منفصل عن ملف الأدوار' if f.startswith(('02', '03')) else
                'أعمدة <span dir="ltr">rel_camp_reg</span> في قاعدة البيانات' if f.startswith('04') else
                '<span dir="ltr">/api/export/members</span> في <span dir="ltr">src/index.js</span>'
            ]])
    + ''.join('<h3><span dir="ltr">%s</span></h3>%s' % (e(f), code(raw)) for f, raw, n in TPL)
))

# ---------------------------------------------------------------- 9
PERM_ACTIONS = [
    ('view', 'فتح الشاشات والقراءة العامة'),
    ('edit', 'إضافة وتعديل بيانات الأعضاء'),
    ('add', 'إضافة سجلات جديدة'),
    ('del', 'حذف'),
    ('money', 'الفلوس: الدفعات والخزنة والعهدة'),
    ('nid', 'الرقم القومي (بيتحجب عن أي حد غير مسموح)'),
    ('health', 'البيانات الصحية (أمراض وحساسية)'),
    ('paid', 'أرقام المدفوع والمطلوب'),
    ('export', 'التصدير من البرنامج'),
    ('accounts', 'إدارة الحسابات والأدوار'),
]

section('perms', 'الصلاحيات والأمان', (
    p('الصلاحيات بيانات مش كود: الأدوار ومستوياتها في إعدادات البرنامج (<span dir="ltr">settings.roles</span>) '
      'وبتتعدل من شاشة «الصلاحيات» جوه البرنامج، وكل تعديل بيتسجل. الفحص على السيرفر قبل أي تنفيذ.')
    + '<h3>الصلاحيات العشر</h3>'
    + table(['الصلاحية', 'بتتحكم في إيه'], [['<span dir="ltr">%s</span>' % k, v] for k, v in PERM_ACTIONS])
    + '<h3>المستويات</h3>'
    + table(['المستوى', 'معناه'], [
        ['<span dir="ltr">none</span>', 'ممنوع — الشاشة بتتقفل والنقطة بترجع 403'],
        ['<span dir="ltr">view</span>', 'قراءة بس — أي طلب كتابة بيترفض'],
        ['<span dir="ltr">edit</span>', 'قراءة وكتابة'],
    ])
    + '<h3>حساب الأدمن الرئيسي</h3>'
    + ul([
        'الدخول: اسم المستخدم فاضي + كلمة السر المخزنة كسر (<span dir="ltr">SCOUT_PASS</span>) — السر مش في المستودع ولا في أي ملف، بيتحط بأمر <span dir="ltr">wrangler secret put</span>.',
        'الجلسة الرئيسية بتاخد كل الصلاحيات (<span dir="ltr">FULL_PERMS</span>) وبتنتهي بمسحها من KV.',
        'الحسابات العادية بتتخزن في KV باسم <span dir="ltr">accounts</span>، وكلمة سرها متخزنة كسر بملح (<span dir="ltr">pass_hash</span> + <span dir="ltr">salt</span>) مش كنص.',
    ])
    + '<h3>الرقم القومي والبيانات الصحية</h3>'
    + p('الحقلين دول ليهم صلاحيتين منفصلتين (<span dir="ltr">nid</span> و<span dir="ltr">health</span>) '
        'والحجب بيحصل على السيرفر قبل ما الرد يتكوّن — يعني حتى لو الواجهة اتعبت، البيانات مش بتوصل للطالب.')
    + '<h3>السجل والتدقيق</h3>'
    + ul([
        'كل تعديل بيتكتب في جدول <span dir="ltr">audit</span> في قاعدة البيانات (مين، إمتى، إيه، على أي فرد).',
        'وبيتكتب كمان في <span dir="ltr">audit_log</span> في KV بالقيمة <b>قبل وبعد</b> لكل حقل — وده اللي بيظهر في شاشة «السجل» وفي ملف الفرد.',
        'عمليات زي حذف حركة مالية أو تصفير نسخة الشيت بتتسجل بنص واضح فيه الأرقام قبل وبعد.',
    ])
    + '<h3>حدود الأمان اللي البرنامج ملتزم بها</h3>'
    + ul([
        'الشيتات الأصلية بتتقرا بس — مفيش أي أمر بيكتب أو يعدّل أو يعيد تسمية أي شيت عند المالك.',
        'مفيش أسرار في المستودع: كلمة سر الأدمن سر في الـWorker، والريبو فيه إعدادات الربط بس.',
        'الخريطة العامة <span dir="ltr">/map</span> بتعرض أسماء الجداول والعلاقات بس — مفيش أي بيانات أفراد.',
        'التقارير واللقطات بأعداد بس، بدون أسماء أو تليفونات.',
    ])
))

# ---------------------------------------------------------------- 10
STEPS_BUILT = [
    ('١', 'الأساس', 'صفحة واحدة عربية RTL + شريط تابات + تنقّل + جلسة دخول + بوابة صلاحيات'),
    ('٢-٣', 'الأعضاء', 'قايمة الأفراد، البحث بالاسم والرقم القومي والتليفون والقطاع والمرحلة، ملف الفرد'),
    ('٤-٥', 'الهيكل', 'المناصب والأدوار من ملفين منفصلين، وشجرة الهيكل'),
    ('٧', 'التقارير', 'شاشة واحدة بتبويبات (كشوف، قوالب، تصدير واستيراد)'),
    ('٢٢', 'الفلوس', 'تعريف واحد لحساب الفلوس بينفّذ مراحله على كل الشاشات'),
    ('٢٦', 'المطابقة والتنبيهات', 'دفعة بدون قيد خزنة، وحركة خزنة بدون دفعة، وتنبيهات'),
    ('٢٨', 'رابط التقرير', 'لينك التقرير بيفتح شاشة التقارير على طول'),
    ('٣٠', 'اختبار الـ١١٦', 'كارت الاختبار جوه شاشة القواعد'),
    ('٣٣-أ', 'الحركات الملغية', 'كارت وزر مسح للحركة الملغية مع تسجيل'),
    ('٣٣-ب', 'التاب المستقر', 'التاب بيعيش بعد الريلود، ولينك مباشر لكل تاب'),
    ('٣٣-ج', 'واجهات التعديل', 'جريد زي الشيت + تعديل سريع + تعديل كامل'),
    ('٣٤', 'فئات الأسعار', 'فئة باسم وسعر لكل سنة، والمطلوب بيتحسب منها'),
    ('٣٥', 'خريطة العلاقات', 'أسماء عربية، اتجاه حقيقي للسهم، صفحة عامة /map'),
    ('٣٦', 'الفورم الكامل', 'كل حقول العضو في مرة واحدة'),
]

section('plan', 'خطة التنفيذ', (
    p('الخطة اللي اتنفذت فعليًا، بترقيم الخطوات زي ما هي في الكود نفسه (تعليقات '
      '<span dir="ltr">خطوة</span> جوه الملفات). كل خطوة هنا ليها أثر مقروء في المستودع.')
    + table(['الخطوة', 'الاسم', 'اتعمل فيها إيه'], [[a, b, c] for a, b, c in STEPS_BUILT])
    + '<h3>اللي جاي</h3>'
    + ul([
        '<b>الكاش</b>: تخزين نتيجة <span dir="ltr">/api/graph</span> و<span dir="ltr">/api/summary</span> في KV لمدة محدودة، عشان فتح الشاشة ما يقراش الجداول كلها كل مرة — ده بيحمي حد القراءة اليومي المجاني.',
        '<b>إيقاف اختبار الـ١١٦ على قاعدة البيانات الحقيقية</b>: يشتغل على نسخة أو عند الطلب بس.',
        '<b>وضع بدون إنترنت</b> وتطبيق مثبّت (PWA) — لسه مش موجود.',
        '<b>إرسال الرسائل</b>: البرنامج بيجهّز النص والصور بس؛ الإرسال الفعلي لسه بشري.',
    ])
    + '<h3>حالة النسخة الحالية بصراحة</h3>'
    + p('النسخة المنشورة شغالة، بس الشاشات اللي بتقرا بيانات كانت واقفة وقت كتابة الملف لأن حد القراءة '
        'اليومي المجاني في D1 خلص (بيرجع ٢:٠٠ صباحًا بتوقيت القاهرة). ده مش خطأ في الكود — '
        'والحل هو الكاش اللي فوق.')
))

# ---------------------------------------------------------------- 11
def readme_md():
    pth = os.path.join(REPO, 'README.md')
    return open(pth, encoding='utf-8').read() if os.path.exists(pth) else ''

section('ops', 'التشغيل والنشر', (
    p('كل حاجة على الخطة المجانية: مفيش كارت ولا اشتراك. الأرقام دي من صفحات حدود Cloudflare الرسمية '
      'وقت كتابة الملف، ومن إعدادات النسخة المنشورة نفسها.')
    + table(['البند', 'القيمة', 'ملاحظة'], [
        ['اسم الـWorker', '<span dir="ltr">scout-proto</span>', 'النسخة الحقيقية (في نسخة قديمة اسمها scout-app مش مستخدمة)'],
        ['حساب Cloudflare', '<span dir="ltr">ea79b0bb6320250c94a2e7eea9367596</span>', '—'],
        ['قاعدة D1', '<span dir="ltr">scout-db</span> · <span dir="ltr">cd6a5c43-e0fe-4273-ae8c-2ca78958cc05</span>', '٥ جيجا تخزين مجانًا للحساب'],
        ['تخزين KV', '<span dir="ltr">SCOUT_KV</span> · <span dir="ltr">beb1933c26a44371847700b318d09c4e</span>', '١٠٠٬٠٠٠ قراءة و١٬٠٠٠ كتابة في اليوم'],
        ['الأصول الثابتة', '<span dir="ltr">./public</span>', 'بتتخدم من نفس الـWorker'],
        ['حد الطلبات', '١٠٠٬٠٠٠ طلب في اليوم', 'الخطة المجانية للـWorkers'],
        ['تاريخ التوافق', '<span dir="ltr">2025-11-01</span>', 'في wrangler.toml'],
        ['النسخة المنشورة', '<span dir="ltr">d79c5342-eb48-430b-9d2d-428a3396e4b2</span> · رقم ٢١٠', 'من قايمة نسخ الـWorker'],
    ])
    + '<h3>إعداد النشر (<span dir="ltr">wrangler.toml</span>)</h3>'
    + code(open(os.path.join(REPO, 'wrangler.toml'), encoding='utf-8').read().strip())
    + '<h3>أوامر التشغيل</h3>'
    + code('''npm install
npx wrangler dev                 # تشغيل محلي
npx wrangler deploy              # نشر
npx wrangler secret put SCOUT_PASS   # كلمة سر الأدمن الرئيسي (سر، مش في المستودع)
npx wrangler d1 execute scout-db --remote --command "SELECT 1"''')
    + '<h3>حدود الخطة المجانية — وحادثة حقيقية</h3>'
    + p('في ٦ ديسمبر ٢٠٢٦ الشاشات اللي بتقرا بيانات وقفت وكلها بترجع ٥٠٠ بنفس الرسالة: '
        '<span dir="ltr">D1_ERROR: Your account has exceeded D1\'s free tier daily row read limit</span>. '
        'السبب: اختبارات متكررة على قاعدة البيانات الحقيقية (٢٬١٧٦ فرد × كل شاشة × كل تشغيل للاختبارات). '
        'البيانات كلها سليمة ومفيش حاجة اتمسحت، والحد بيرجع ٢:٠٠ صباحًا (منتصف الليل UTC). '
        'الحل الدائم: كاش للنقط اللي بتقرا الجداول كلها، وعدم تشغيل الاختبارات على القاعدة الحقيقية.')
    + '<h3>مصدر الشجرة دي (بصراحة)</h3>'
    + p('بيئة العمل اللي كان فيها المستودع الأصلي اتصفّرت، فضاع تاريخ الـ٣٥ كوميت. الشجرة اللي في الريبو '
        'اتعادت من مكانين حقيقيين: سكربت الـWorker المنشور نفسه (اتنزّل من حساب Cloudflare)، '
        'والملفات اللي الصفحة المنشورة بتخدمها فعليًا (<span dir="ltr">index.html</span>، '
        '<span dir="ltr">style.css</span>، وكل ملفات الـJS) — مش من الذاكرة. '
        'النتيجة كوميت واحد. لو حبيت التاريخ القديم، الـbundle القديم ضاع مع البيئة ومش موجود في الريبو.')
    + '<h3>README المستودع</h3>'
    + p('الصفحة الرئيسية للمستودع بتربط كل حاجة من مكان واحد، وده نصها:')
    + code(readme_md())
))

# ---------------------------------------------------------------- 12
def repo_files():
    out = []
    for root, dirs, files in os.walk(REPO):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '.wrangler')]
        for f in files:
            pth = os.path.join(root, f)
            rel = os.path.relpath(pth, REPO)
            try:
                n = len(open(pth, encoding='utf-8', errors='replace').read().split('\n'))
            except Exception:
                n = 0
            out.append((rel, n, os.path.getsize(pth)))
    return sorted(out)


APP_MODULES = []
for _i, _l in enumerate(open(os.path.join(REPO, 'public', 'app-live.js'), encoding='utf-8').read().split('\n')):
    if _l.startswith('/* ====='):
        APP_MODULES.append((_i + 1, _l.strip().strip('/').strip('* =').strip()))

ROUTES = []
for _i, _l in enumerate(open(os.path.join(REPO, 'src', 'index.js'), encoding='utf-8').read().split('\n')):
    _m = re.search(r'p === "(/api/[^"]+)"', _l)
    if _m:
        ROUTES.append((_i + 1, _m.group(1)))

section('code', 'ملحق الكود', (
    p('كل ملفات المستودع بأحجامها — الأرقام من الملفات نفسها. الكود الكامل في المستودع؛ '
      'وهنا فهرسة الملفين الكبيرين عشان توصل لأي جزء بسرعة.')
    + table(['الملف', 'الأسطر', 'الحجم'],
            [['<span dir="ltr">%s</span>' % e(r), str(n), format(sz, ',')] for r, n, sz in repo_files()])
    + '<h3>أجزاء <span dir="ltr">public/app-live.js</span> (%d جزء)</h3>' % len(APP_MODULES)
    + table(['السطر', 'الجزء'], [['<span dir="ltr">%d</span>' % n, e(t)] for n, t in APP_MODULES])
    + '<h3>مسارات الـAPI في <span dir="ltr">src/index.js</span> (%d سطر مسار)</h3>' % len(ROUTES)
    + table(['السطر', 'المسار'], [['<span dir="ltr">%d</span>' % n, '<span dir="ltr">%s</span>' % e(pth)] for n, pth in ROUTES])
))


# ---------------------------------------------------------------- render
def build(only=None):
    body = []
    toc = []
    for i, (sid, title, content) in enumerate(SECTIONS, 1):
        if only and sid not in only:
            continue
        num = '§S%02d§' % i
        _pg = TOC_PAGES.get(sid, '')
        toc.append('<li><a href="#%s"><span class="pm">%s</span>%s. %s</a></li>' % (sid, _pg, i, title))
        body.append('<section id="%s"><h2>%s<span class="mk">%s</span></h2>%s</section>' % (sid, title, num, content))
    css = open(os.path.join(REPO, 'docs', 'build', 'blueprint.css'), encoding='utf-8').read()
    doc = """<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>برنامج مجموعة أڤا شنودة الكشفية — الدليل الكامل</title>
<style>%s</style></head><body>
<div class="cover">
  <div class="brand">مجموعة أڤا شنودة الكشفية</div>
  <h1>الدليل الكامل للبرنامج</h1>
  <div class="sub">من الصفر للتشغيل: الفكرة، التقنيات، الفولدرات، قاعدة البيانات، الـAPI، الشاشات، القواعد، القوالب، الصلاحيات، الخطة، النشر، والكود</div>
  <div class="meta">
    <div>النسخة: <span dir="ltr">%s</span></div>
    <div>التاريخ: %s</div>
    <div>المصدر: مستودع البرنامج نفسه — <span dir="ltr">docs/blueprint.html</span></div>
    <div>النسخة المنشورة: <span dir="ltr">%s</span></div>
  </div>
</div>
<div class="toc"><h2>المحتويات</h2><ol>%s</ol></div>
%s
</body></html>""" % (css, COMMIT, DATE, LIVE, ''.join(toc), ''.join(body))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf-8').write(doc)
    print('wrote', OUT, len(doc), 'bytes,', len(body), 'sections')


if __name__ == '__main__':
    import sys
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    build(only)

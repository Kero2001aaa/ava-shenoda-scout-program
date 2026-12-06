// بيانات تجريبية للبروتوتايب — مفيش أي حفظ، كله في الذاكرة
const DB = {
  team: 'مجموعة أڤا شنودة الكشفية',

  // الإدارات — فروع بتتعلّق بالمنصب، مش مسميات
  admins: [
    { id: 'ad1', name: 'السكرتارية', icon: '🗂' },
    { id: 'ad2', name: 'الخدمة العامة', icon: '🤝' },
    { id: 'ad3', name: 'القطاعات', icon: '🏕' },
    { id: 'ad4', name: 'الشارات', icon: '🎖' },
    { id: 'ad6', name: 'المالية', icon: '💰' },
  ],

  // سلم المسميات — الرتب بس، من غير أي إدارات. الترتيب هنا هو ترتيب الشجرة.
  titles: [
    { id: 't_leader', name: 'قائد المجموعة', rank: 1 },
    { id: 't_deputy', name: 'نائب المجموعة', rank: 2 },
    { id: 't_lead', name: 'قائد', rank: 3 },
    { id: 't_vice', name: 'نائب', rank: 4 },
    { id: 't_official', name: 'مسؤول', rank: 5 },
    { id: 't_assistant', name: 'مساعد', rank: 6 },
  ],

  // شجرة الهيكل: كل منصب ليها مسمى من السلم، وممكن يكون ليها إدارة (فرع) جنبه
  nodes: [
    { id: 'n0', parent: null, title: 't_leader', person: 'p0' },
    { id: 'n1', parent: 'n0', title: 't_deputy', person: 'p1' },
    { id: 'n2', parent: 'n0', title: 't_deputy', person: 'p2' },

    // السكرتارية
    { id: 'n10', parent: 'n0', title: 't_lead', dept: 'ad1' },
    { id: 'n11', parent: 'n10', title: 't_official', dept: 'ad1', person: 'p3' },
    { id: 'n12', parent: 'n11', title: 't_assistant', dept: 'ad1', person: 'p4' },

    // الخدمة العامة
    { id: 'n20', parent: 'n0', title: 't_lead', dept: 'ad2' },
    { id: 'n21', parent: 'n20', title: 't_official', dept: 'ad2', person: 'p5' },

    // القطاعات
    { id: 'n30', parent: 'n0', title: 't_lead', dept: 'ad3' },
    { id: 'n31', parent: 'n30', title: 't_official', dept: 'ad3', person: 'p6' },
    { id: 'n32', parent: 'n30', title: 't_official', dept: 'ad3', person: 'p7' },
    { id: 'n33', parent: 'n31', title: 't_assistant', dept: 'ad3', person: 'p8' },
    { id: 'n34', parent: 'n30', title: 't_assistant', dept: 'ad3', person: 'p12' },

    // الشارات
    { id: 'n40', parent: 'n0', title: 't_lead', dept: 'ad4' },
    { id: 'n41', parent: 'n40', title: 't_official', dept: 'ad4', person: 'p6' },

    // sizel
    { id: 'n50', parent: 'n0', title: 't_lead', dept: 'ad5' },
    { id: 'n51', parent: 'n50', title: 't_official', dept: 'ad5', person: 'p9' },

    // المالية
    { id: 'n60', parent: 'n0', title: 't_lead', dept: 'ad6' },
    { id: 'n61', parent: 'n60', title: 't_official', dept: 'ad6', person: 'p17' },
  ],

  people: [
    { id: 'p0', name: 'م. كيرو أشرف', sector: 'القيادة' },
    { id: 'p1', name: 'أ. مينا فؤاد', sector: 'القيادة' },
    { id: 'p2', name: 'أ. مارينا سمير', sector: 'القيادة' },
    { id: 'p3', name: 'أ. بيشوي حنا', sector: 'السكرتارية' },
    { id: 'p4', name: 'أ. مريم عادل', sector: 'السكرتارية' },
    { id: 'p5', name: 'أ. يوسف نبيل', sector: 'الخدمة العامة' },
    { id: 'p6', name: 'أ. كيرلس مجدي', sector: 'أشبال' },
    { id: 'p7', name: 'أ. نورهان رأفت', sector: 'زهرات' },
    { id: 'p8', name: 'أ. تادرس لبيب', sector: 'أشبال' },
    { id: 'p9', name: 'أ. مينا صفوت', sector: 'sizel' },
    { id: 'p10', name: 'مينا عادل', sector: 'أشبال' },
    { id: 'p11', name: 'مريم عادل', sector: 'زهرات' },
    { id: 'p12', name: 'يوحنا سمير', sector: 'أشبال' },
    { id: 'p13', name: 'كيرلس سمير', sector: 'أشبال' },
    { id: 'p14', name: 'مارك رامي', sector: 'كشافة' },
    { id: 'p15', name: 'سارة نبيل', sector: 'زهرات' },
    { id: 'p16', name: 'بيتر مجدي', sector: 'كشافة' },
    { id: 'p17', name: 'هالة يوسف', sector: 'مرشدات' },
  ],

  // القوالب الجاهزة
  templates: [
    { id: 't_leader', name: 'قائد مجموعة', levels: { people: 'free', finance: 'free', sheets: 'free', rules: 'free', events: 'free', equipment: 'free', reports: 'free' } },
    { id: 't_deputy', name: 'نائب', levels: { people: 'free', finance: 'read', sheets: 'request', rules: 'read', events: 'free', equipment: 'free', reports: 'read' } },
    { id: 't_sector', name: 'قائد قطاع', levels: { people: 'free', finance: 'read', sheets: 'request', rules: 'none', events: 'free', equipment: 'request', reports: 'read' } },
    { id: 't_official', name: 'مسؤول إدارة', levels: { people: 'read', finance: 'none', sheets: 'read', rules: 'none', events: 'free', equipment: 'free', reports: 'read' } },
    { id: 't_finance', name: 'مسؤول مالية', levels: { people: 'read', finance: 'free', sheets: 'request', rules: 'none', events: 'read', equipment: 'read', reports: 'free' } },
    { id: 't_store', name: 'مسؤول مخزن', levels: { people: 'read', finance: 'none', sheets: 'read', rules: 'none', events: 'read', equipment: 'free', reports: 'none' } },
    { id: 't_assistant', name: 'مساعد', levels: { people: 'read', finance: 'none', sheets: 'none', rules: 'none', events: 'read', equipment: 'request', reports: 'none' } },
    { id: 't_read', name: 'قراءة فقط', levels: { people: 'read', finance: 'none', sheets: 'read', rules: 'none', events: 'read', equipment: 'read', reports: 'read' } },
  ],

  // طبقات القواعد (بتتضاف وتتحذف)
  rules: [
    { id: 'r0', name: 'قائد مجموعة', template: 't_leader' },
    { id: 'r1', name: 'قائد قطاع', template: 't_sector' },
    { id: 'r2', name: 'مسؤول إدارة', template: 't_official' },
    { id: 'r3', name: 'مسؤول مالية', template: 't_finance' },
    { id: 'r4', name: 'مساعد', template: 't_assistant' },
    { id: 'r5', name: 'قراءة فقط', template: 't_read' },
  ],

  // عضوية الشخص في إدارات بقواعد مختلفة
  memberships: [
    { person: 'p0', admin: 'ad3', rule: 'r0' },
    { person: 'p6', admin: 'ad3', rule: 'r1' },
    { person: 'p6', admin: 'ad4', rule: 'r2' },
    { person: 'p7', admin: 'ad3', rule: 'r1' },
    { person: 'p3', admin: 'ad1', rule: 'r2' },
    { person: 'p4', admin: 'ad1', rule: 'r4' },
    { person: 'p5', admin: 'ad2', rule: 'r2' },
    { person: 'p9', admin: 'ad5', rule: 'r2' },
    { person: 'p1', admin: 'ad1', rule: 'r5' },
  ],

  // استثناءات شخصية: (شخص + إدارة + بند) = مستوى مختلف عن القاعدة
  overrides: [
    { person: 'p6', admin: 'ad4', key: 'finance', level: 'read', note: 'اتفقنا إنه يشوف أرقام الشارات بس' },
  ],

  modules: [
    { key: 'people', name: 'الأفراد وملفاتهم' },
    { key: 'finance', name: 'الفلوس (مدفوعات/خزنة/مصروفات)' },
    { key: 'sheets', name: 'الشيتات والتعديل عليها' },
    { key: 'rules', name: 'القواعد والصلاحيات' },
    { key: 'events', name: 'الفعاليات والمعسكرات' },
    { key: 'equipment', name: 'التجهيزات والمخزن' },
    { key: 'reports', name: 'التقارير' },
  ],

  // شيت تجريبي
  sheet: {
    name: 'شيت أشبال',
    cols: [
      { key: 'serial', label: 'الرقم' },
      { key: 'name', label: 'الاسم' },
      { key: 'grade', label: 'المرحلة' },
      { key: 'phone1', label: 'تليفون 1' },
      { key: 'paid', label: 'المدفوع' },
      { key: 'left', label: 'الباقي' },
      { key: 'health', label: 'ملاحظات طبية' },
      { key: 'nid', label: 'الرقم القومي' },
    ],
    rows: [
      { serial: 1, name: 'مينا عادل', grade: 'رابعة ابتدائي', phone1: '01000000001', paid: 1200, left: 600, health: 'ربو خفيف', nid: '30101011234567' },
      { serial: 2, name: 'يوحنا سمير', grade: 'رابعة ابتدائي', phone1: '01000000002', paid: 1800, left: 0, health: '', nid: '30101011234568' },
      { serial: 3, name: 'كيرلس سمير', grade: 'خامسة ابتدائي', phone1: '01000000003', paid: 900, left: 1000, health: 'حساسية ألبان', nid: '30101011234569' },
      { serial: 4, name: 'مارك رامي', grade: 'خامسة ابتدائي', phone1: '01000000004', paid: 1800, left: 0, health: '', nid: '30101011234570' },
      { serial: 5, name: 'بيتر مجدي', grade: 'سادسة ابتدائي', phone1: '01000000005', paid: 600, left: 1300, health: '', nid: '30101011234571' },
    ],
    // أعمدة مخفية لكل قاعدة
    hidden: { 'r0': ['nid'], 'r1': ['nid'], 'r2': ['nid', 'health'], 'r3': ['nid', 'health'], 'r4': ['nid', 'health', 'phone1'], 'r5': ['nid', 'health', 'phone1'] },
  },

  // فعالية كفرع
  events: [
    {
      id: 'e1', name: 'معسكر 2027', kind: 'معسكر', dates: '٢٠–٢٣ يناير ٢٠٢٧',
      tabs: [
        { key: 'book', name: 'حجز' },
        { key: 'go', name: 'أفراد طالعين' },
        { key: 'store', name: 'عهدة/مخزن' },
        { key: 'meals', name: 'وجبات' },
        { key: 'buses', name: 'أتوبيسات' },
        { key: 'money', name: 'مالية' },
      ],
    },
    { id: 'e2', name: 'مؤتمر 2027', kind: 'مؤتمر', dates: 'مارس ٢٠٢٧', tabs: [{ key: 'book', name: 'حجز' }, { key: 'money', name: 'مالية' }] },
  ],

  eventData: {
    book: { cols: ['الاسم', 'القطاع', 'حجز', 'دفع', 'الباقي'], rows: [['مينا عادل', 'أشبال', 200, 200, 0], ['كيرلس سمير', 'أشبال', 200, 100, 100], ['سارة نبيل', 'زهرات', 200, 200, 0], ['مارك رامي', 'كشافة', 200, 0, 200]] },
    go: { cols: ['الاسم', 'القطاع', 'المجموعة', 'ملاحظة'], rows: [['مينا عادل', 'أشبال', 'مجموعة النور', '—'], ['كيرلس سمير', 'أشبال', 'مجموعة السلام', 'حساسية ألبان'], ['سارة نبيل', 'زهرات', 'مجموعة الأمل', '—']] },
    store: { cols: ['الصنف', 'النوع', 'خرج', 'رجع', 'الباقي'], rows: [['خيام', 'مستدام', 6, 6, 0], ['بطاريات', 'مستهلك', 20, 0, 20], ['حبال', 'مستدام', 4, 2, 2]] },
    meals: { cols: ['اليوم', 'الفطار', 'الغداء', 'العشاء', 'حساسية'], rows: [['الجمعة', 62, 62, 58, 4], ['السبت', 60, 60, 55, 3]] },
    buses: { cols: ['الأتوبيس', 'المقاعد', 'الراكبين', 'الباقي'], rows: [['أتوبيس ١', 50, 48, 2], ['أتوبيس ٢', 50, 42, 8]] },
    money: { cols: ['البند', 'إيراد', 'مصروف', 'الباقي'], rows: [['اشتراكات المعسكر', 14800, 0, 14800], ['أكل', 0, 9200, 5600], ['أتوبيسات', 0, 3800, 1800], ['أدوات', 0, 1200, 600]] },
  },

  // الإخوات
  links: [{ a: 'p12', b: 'p13' }],

  // التجميد
  freezes: [],
  requests: [],

  // التجهيزات
  equipment: [
    { id: 'q1', name: 'خيام', kind: 'reusable', qty: 6 },
    { id: 'q2', name: 'بطاريات', kind: 'consumable', qty: 20 },
    { id: 'q3', name: 'حبال', kind: 'reusable', qty: 4 },
    { id: 'q4', name: 'شنط إسعاف', kind: 'reusable', qty: 3 },
    { id: 'q5', name: 'أكياس نوم', kind: 'reusable', qty: 10 },
  ],
  moves: [
    { id: 'm1', eq: 'q1', dir: 'out', qty: 6, by: 'أ. كيرلس مجدي', at: '٢٠٢٧-٠١-١٥ ٠٩:١٠', comment: 'معسكر 2027', due: '٢٠٢٧-٠١-٢٣', back: '٢٠٢٧-٠١-٢٣ ١٨:٤٠', photo: 'خيام-بعد-الرجوع.jpg' },
    { id: 'm2', eq: 'q2', dir: 'out', qty: 20, by: 'أ. كيرلس مجدي', at: '٢٠٢٧-٠١-١٥ ٠٩:١٥', comment: 'بطاريات للراديو والكشافات' },
  ],

  // نهاية السنة
  yearOps: [
    { key: 'stage', name: 'تغيير المرحلة', desc: 'نقل كل فرد للمرحلة الدراسية الجديدة حسب سلّم المراحل.', n: 118, sample: ['رابعة ابتدائي ← خامسة ابتدائي', 'خامسة ابتدائي ← سادسة ابتدائي'] },
    { key: 'sector', name: 'نقل قطاع', desc: 'نقل أفراد من قطاع لقطاع (باختيارهم أو حسب السن).', n: 9, sample: ['٣ من أشبال ← كشافة', '٦ من زهرات ← مرشدات'] },
    { key: 'pass', name: 'الاجتياز', desc: 'تحديد مجتاز / لم يجتاز لكل فرد.', n: 118, sample: ['مجتاز: ١١٢', 'لم يجتاز: ٦'] },
    { key: 'scarf', name: 'استلام منديل القطاع', desc: 'تسجيل استلام المنديل وتاريخه لكل فرد جديد.', n: 24, sample: ['٢٤ فرد لسه منديلهم مسجل'] },
  ],
  yearDone: [],
};

// ================= النسخة الجديدة: القطاعات والأعضاء والخزنة =================
// أسماء القطاعات الحقيقية عند كيرو
DB.sections = [
  { id: 'ashbal',      name: 'أشبال',  leader: 'أ. كيرلس مجدي', color: '#2B6CB0', n: 24 },
  { id: 'zahrat',      name: 'زهرات',  leader: 'أ. نورهان رأفت', color: '#B83280', n: 22 },
  { id: 'kashafa',     name: 'كشافة',  leader: 'أ. مينا صفوت',   color: '#2F855A', n: 26 },
  { id: 'morshedat',   name: 'مرشدات', leader: 'أ. هالة يوسف',   color: '#9C4221', n: 20 },
  { id: 'motaqaddem',  name: 'متقدم',  leader: 'أ. بيشوي حنا',   color: '#553C9A', n: 12 },
  { id: 'raedat',      name: 'رائدات', leader: 'أ. مريم عادل',   color: '#B7791F', n: 8 },
  { id: 'jawwala',     name: 'جوالة',  leader: 'أ. يوسف نبيل',   color: '#0987A0', n: 7 },
  { id: 'khoddam',     name: 'الخدام', leader: 'أ. تادرس لبيب',  color: '#4A5568', n: 5 },
];

// أعضاء تجريبيون — أسماء وأرقام مفتعلة بالكامل
(function () {
  const first = ['مينا','كيرلس','يوحنا','مارك','بيتر','أبانوب','فادي','رامي','شريف','عصام','بولا','جورج','أندرو','ميشيل','ماجد',
                 'مريم','سارة','نورهان','هالة','مارينا','دميانة','نرمين','ميرنا','ماريان','هبة','رودينا','فيرينا','إيريني'];
  const last = ['عادل','سمير','رامي','مجدي','نبيل','فؤاد','صفوت','لبيب','حنا','رأفت','يوسف','شاكر','عزمي','رياض','فهمي','مكرم','سعد'];
  const grades = ['ثالثة ابتدائي','رابعة ابتدائي','خامسة ابتدائي','سادسة ابتدائي','أولى إعدادي','ثانية إعدادي','ثالثة إعدادي','أولى ثانوي','ثانية ثانوي','ثالثة ثانوي','جامعة'];
  const healths = ['', '', '', '', '', '', '', '', '', '', '', 'ربو خفيف', '', '', 'حساسية ألبان', '', '', '', 'حساسية فول سوداني', '', '', '', '', ''];
  const need = 1800;
  let seed = 20261205;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const paidSet = [1800, 1800, 1800, 1200, 1800, 600, 1800, 900, 1800, 0, 1500, 1800];

  DB.members = [];
  let k = 0;
  DB.sections.forEach((sec) => {
    for (let i = 0; i < sec.n; i++) {
      k++;
      const paid = paidSet[Math.floor(rnd() * paidSet.length)];
      DB.members.push({
        id: 'm' + k,
        serial: k,
        name: pick(first) + ' ' + pick(last),
        section: sec.id,
        grade: grades[Math.min(grades.length - 1, Math.floor(rnd() * grades.length))],
        phone: '0100' + String(1000000 + Math.floor(rnd() * 8999999)).slice(0, 7),
        paid,
        due: need,
        left: need - paid,
        health: pick(healths),
        nid: '3010101' + String(1000000 + Math.floor(rnd() * 8999999)).slice(0, 7),
      });
    }
  });
})();

DB.money = { balance: 18450, income: 7800, expense: 3200, month: 'ديسمبر ٢٠٢٦' };

DB.ledger = [
  { id: 'L1', date: '٠٣ ديسمبر', desc: 'اشتراكات أشبال — دفعة أولى', inn: 4800, out: 0 },
  { id: 'L2', date: '٠٣ ديسمبر', desc: 'اشتراكات زهرات — دفعة أولى', inn: 3000, out: 0 },
  { id: 'L3', date: '٠٢ ديسمبر', desc: 'أدوات معسكر (حبال + أوتاد)', inn: 0, out: 1450 },
  { id: 'L4', date: '٢٨ نوفمبر', desc: 'إيجار قاعة الاجتماع الأسبوعي', inn: 0, out: 1200 },
  { id: 'L5', date: '٢٥ نوفمبر', desc: 'تبرع من أسرة — قطاع جوالة', inn: 2000, out: 0 },
  { id: 'L6', date: '٢٢ نوفمبر', desc: 'صيانة شنط الإسعاف', inn: 0, out: 550 },
];

// ربط إخوات تجريبي بين أعضاء الشيت
DB.links = [{ a: 'm2', b: 'm9' }, { a: 'm5', b: 'm31' }];

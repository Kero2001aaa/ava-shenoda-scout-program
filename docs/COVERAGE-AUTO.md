# خريطة تغطية المسارات (آلي)

كل مسار `/api/...` في `src/index.js` — أي ملف اختبار بيلف عليه. ده فحص نصي: وجود المسار في الاختبار مش دليل إنه متغطي بكل حالاته.

- المسارات في الكود: 83
- ليها اختبار: 56
- من غير اختبار: 27

| المسار | الاختبارات |
|---|---|
| `/api/account/pass` | stage2.py · stage2a2.py · stage2b.py |
| `/api/accounts` | d18_unknown_role.py · s8a.py · s8d.py · s9a.py |
| `/api/act` | act_modules.py · act_modules_cycle.py · activity_entity.py · camp_custody.py |
| `/api/act2` | act_modules.py · act_modules_cycle.py · activity_entity.py |
| `/api/alarms` | **مفيش** |
| `/api/approvals` | s8d.py · stage1.py · stage2.py · stage2b.py |
| `/api/approvers` | **مفيش** |
| `/api/att` | archtest.py · attendance_invariants.py · s10c.py · s7a.py |
| `/api/att/chain` | attendance_invariants.py · s7a.py · s7c.py · stage6.py |
| `/api/audit` | s9a.py · s9b.py · stage1.py · stage1b.py |
| `/api/backup` | **مفيش** |
| `/api/badges` | badges_engine.py · s10c.py · s8a.py · stage1.py |
| `/api/badges2` | badges_engine.py |
| `/api/books/recon` | camp_custody.py · ledger_invariants.py · ledger_money.py |
| `/api/build` | **مفيش** |
| `/api/camp` | camp_custody.py · ledger_invariants.py · stage5.py · stage5b.py |
| `/api/campfin` | camp_custody.py · ledger_invariants.py · stage5.py · stage5b.py |
| `/api/camptiers` | stage5.py · stage5b.py |
| `/api/card` | d15_extra.py · fee_exempt.py · ledger_invariants.py · s10a.py |
| `/api/cash` | ledger_invariants.py · ledger_money.py · s10a.py · stage1.py |
| `/api/counts` | stage1.py · status_switches.py |
| `/api/data` | stage1.py |
| `/api/doc/export` | **مفيش** |
| `/api/doc/seed` | **مفيش** |
| `/api/events` | camp_custody.py · ledger_invariants.py · s8c.py · stage1.py |
| `/api/export` | s9b.py · stage1.py · stage3.py |
| `/api/export/csv` | s9b.py |
| `/api/export/doc` | **مفيش** |
| `/api/export/full` | **مفيش** |
| `/api/export/members` | s9b.py · stage3.py |
| `/api/export/reference` | s9b.py |
| `/api/family` | **مفيش** |
| `/api/fees` | fee_exempt.py · fee_rollover.py · stage1.py |
| `/api/fees2` | fee_exempt.py · fee_rollover.py |
| `/api/first-run` | **مفيش** |
| `/api/forgot` | s8d.py |
| `/api/freeze` | s8a.py |
| `/api/graph` | **مفيش** |
| `/api/health` | **مفيش** |
| `/api/import` | **مفيش** |
| `/api/login` | d18_unknown_role.py · metatest.py · s7a.py · s7b.py |
| `/api/logins` | s9a.py · stage2.py · stage2a1.py · stage2b.py |
| `/api/logout` | stage2.py · stage2a2.py · stage2b.py |
| `/api/master-pass` | **مفيش** |
| `/api/me` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member/add` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member/del` | ar_norm.py · stage3.py · stage3b.py |
| `/api/member/edit` | d18_unknown_role.py · stage1.py · stage3.py · stage4.py |
| `/api/members` | ar_norm.py · d18_unknown_role.py · s10a.py · stage1.py |
| `/api/members/csv` | **مفيش** |
| `/api/migrate21` | **مفيش** |
| `/api/money` | fee_exempt.py · fee_rollover.py · stage1.py · stage2.py |
| `/api/pass` | **مفيش** |
| `/api/pay` | archtest.py · atomic.py · atomic2.py · camp_custody.py |
| `/api/pay2` | archtest.py · atomic.py · camp_custody.py · d15_extra.py |
| `/api/pays` | d15_extra.py · s10a.py · stage1.py · stage4.py |
| `/api/positions` | s10c.py · s7b.py · stage1.py |
| `/api/report` | s10a.py · s9a.py · stage1.py |
| `/api/reset/cancel` | **مفيش** |
| `/api/reset/code` | metatest.py · s8d.py · stage2.py · stage2a2.py |
| `/api/reset/use` | metatest.py · s8d.py · stage2.py · stage2a2.py |
| `/api/rules` | s9a.py · s9c.py · stage1.py |
| `/api/search` | stage3.py |
| `/api/sectors-public` | **مفيش** |
| `/api/selftest` | **مفيش** |
| `/api/settings` | s9a.py · s9c.py · s9d.py · stage1.py |
| `/api/setup` | **مفيش** |
| `/api/signup` | stage2.py · stage2b.py · stage2b2.py · stage2c.py |
| `/api/store` | atomic.py · camp_custody.py · ledger_invariants.py · s10c.py |
| `/api/struct/parse` | s7d.py |
| `/api/structure` | s10c.py · s7d.py · stage1.py |
| `/api/sub` | camp_custody.py · ledger_invariants.py |
| `/api/subs` | **مفيش** |
| `/api/summary` | d18_unknown_role.py · s10a.py · stage1.py · status_switches.py |
| `/api/tpl` | s8c.py · stage1.py |
| `/api/verify/status` | **مفيش** |
| `/api/version` | **مفيش** |
| `/api/visit` | **مفيش** |
| `/api/wa/inbound` | **مفيش** |
| `/api/year` | stage5c.py |
| `/api/years` | stage5c.py |
| `/api/years/plan` | **مفيش** |

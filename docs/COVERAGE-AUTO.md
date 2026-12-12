# خريطة تغطية المسارات (آلي)

كل مسار `/api/...` في `src/index.js` — أي ملف اختبار بيلف عليه. ده فحص نصي: وجود المسار في الاختبار مش دليل إنه متغطي بكل حالاته.

- المسارات في الكود: 87
- ليها اختبار: 87
- من غير اختبار: 0

| المسار | الاختبارات |
|---|---|
| `/api/account/pass` | stage2.py · stage2a2.py · stage2b.py |
| `/api/accounts` | d18_unknown_role.py · s8a.py · s8d.py · s9a.py |
| `/api/act` | act_modules.py · act_modules_cycle.py · activity_entity.py · camp_custody.py |
| `/api/act2` | act_modules.py · act_modules_cycle.py · activity_entity.py |
| `/api/alarms` | d20_routes2.py · scripts/admin-accept.py |
| `/api/approvals` | s8d.py · stage1.py · stage2.py · stage2b.py |
| `/api/approvers` | d20_routes2.py |
| `/api/att` | archtest.py · attendance_invariants.py · d20_destructive.py · s10c.py |
| `/api/att/chain` | attendance_invariants.py · s7a.py · s7c.py · stage6.py |
| `/api/audit` | s9a.py · s9b.py · stage1.py · stage1b.py |
| `/api/backup` | d20_destructive.py · scripts/backup-accept.py · scripts/restore-accept.py |
| `/api/backup/restore` | scripts/restore-accept.py |
| `/api/badges` | badges_engine.py · s10c.py · s8a.py · stage1.py |
| `/api/badges2` | badges_engine.py |
| `/api/books/recon` | camp_custody.py · ledger_invariants.py · ledger_money.py |
| `/api/build` | d20_routes3.py |
| `/api/camp` | camp_custody.py · ledger_invariants.py · stage5.py · stage5b.py |
| `/api/campfin` | camp_custody.py · ledger_invariants.py · stage5.py · stage5b.py |
| `/api/camptiers` | stage5.py · stage5b.py |
| `/api/card` | d15_extra.py · fee_exempt.py · ledger_invariants.py · s10a.py |
| `/api/cash` | ledger_invariants.py · ledger_money.py · s10a.py · stage1.py |
| `/api/counts` | stage1.py · status_switches.py · scripts/final-accept.py |
| `/api/data` | stage1.py · scripts/att-accept.py · scripts/g2-accept.py |
| `/api/doc/export` | d20_routes3.py |
| `/api/doc/seed` | d20_routes3.py |
| `/api/events` | camp_custody.py · ledger_invariants.py · s8c.py · stage1.py |
| `/api/export` | d20_destructive.py · d20_routes2.py · s9b.py · stage1.py |
| `/api/export/csv` | d20_destructive.py · s9b.py · scripts/export-accept.py |
| `/api/export/doc` | d20_routes2.py |
| `/api/export/full` | d20_destructive.py |
| `/api/export/members` | s9b.py · stage3.py · scripts/admin-accept.py |
| `/api/export/monthly` | scripts/monthly-accept.py |
| `/api/export/reference` | s9b.py |
| `/api/export/word` | scripts/export-accept.py |
| `/api/family` | d20_routes2.py |
| `/api/fees` | fee_exempt.py · fee_rollover.py · stage1.py |
| `/api/fees2` | fee_exempt.py · fee_rollover.py |
| `/api/first-run` | d20_routes2.py |
| `/api/forgot` | s8d.py |
| `/api/freeze` | s8a.py |
| `/api/graph` | d20_routes2.py |
| `/api/health` | d20_destructive.py · d20_routes2.py · stage1.py · stage1b.py |
| `/api/import` | d20_destructive.py · d25_move.py |
| `/api/login` | d18_unknown_role.py · metatest.py · s7a.py · s7b.py |
| `/api/logins` | s9a.py · stage2.py · stage2a1.py · stage2b.py |
| `/api/logout` | stage2.py · stage2a2.py · stage2b.py |
| `/api/master-pass` | d20_destructive.py |
| `/api/me` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member/add` | ar_norm.py · archtest.py · atomic.py · atomic2.py |
| `/api/member/del` | ar_norm.py · stage3.py · stage3b.py |
| `/api/member/edit` | d18_unknown_role.py · stage1.py · stage3.py · stage4.py |
| `/api/member/move` | d25_move.py |
| `/api/members` | ar_norm.py · d18_unknown_role.py · d20_destructive.py · s10a.py |
| `/api/members/csv` | d20_destructive.py |
| `/api/migrate21` | d20_routes3.py |
| `/api/money` | fee_exempt.py · fee_rollover.py · stage1.py · stage2.py |
| `/api/pass` | d20_routes3.py |
| `/api/pay` | archtest.py · atomic.py · atomic2.py · camp_custody.py |
| `/api/pay2` | archtest.py · atomic.py · camp_custody.py · d15_extra.py |
| `/api/pays` | d15_extra.py · d231_concurrency.py · s10a.py · stage1.py |
| `/api/positions` | s10c.py · s7b.py · stage1.py · scripts/positions-accept.py |
| `/api/report` | s10a.py · s9a.py · stage1.py |
| `/api/reset/cancel` | d20_destructive.py |
| `/api/reset/code` | metatest.py · s8d.py · stage2.py · stage2a2.py |
| `/api/reset/use` | metatest.py · s8d.py · stage2.py · stage2a2.py |
| `/api/rules` | s9a.py · s9c.py · stage1.py |
| `/api/search` | stage3.py |
| `/api/sectors-public` | d20_routes2.py |
| `/api/selftest` | d20_routes2.py |
| `/api/settings` | s9a.py · s9c.py · s9d.py · stage1.py |
| `/api/setup` | d20_routes3.py |
| `/api/signup` | stage2.py · stage2b.py · stage2b2.py · stage2c.py |
| `/api/store` | atomic.py · camp_custody.py · ledger_invariants.py · s10c.py |
| `/api/struct/parse` | s7d.py |
| `/api/structure` | s10c.py · s7d.py · stage1.py · scripts/structure-accept.py |
| `/api/sub` | camp_custody.py · d20_routes2.py · ledger_invariants.py |
| `/api/subs` | d20_routes2.py |
| `/api/summary` | d18_unknown_role.py · s10a.py · stage1.py · status_switches.py |
| `/api/tpl` | s8c.py · stage1.py |
| `/api/verify/status` | d20_routes2.py |
| `/api/version` | d20_destructive.py |
| `/api/visit` | d20_routes3.py · scripts/backup-accept.py |
| `/api/wa/inbound` | d20_routes3.py · d26_wa.py |
| `/api/year` | d20_routes2.py · stage5c.py |
| `/api/years` | d20_routes2.py · stage5c.py |
| `/api/years/plan` | d20_routes2.py |

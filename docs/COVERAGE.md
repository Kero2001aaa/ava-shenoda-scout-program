# خريطة تغطية الـ API — برنامج أڤا شنودة

المصدر: 78 مسار من `src/index.js` مقابل 47 ملف اختبار في `tests/`.

- مسارات ليها اختبار: **56 من 78**.
- مسارات من غير أي اختبار: **22**.

| # | المسار | الحالة | اختبارات |
|---|---|---|---|
| 1 | `/api/account/pass` | مغطى باختبار ناجح | stage2.py, stage2a2.py, stage2b.py |
| 2 | `/api/accounts` | مغطى باختبار ناجح | s8a.py, s8d.py, s9a.py +8 |
| 3 | `/api/act` | مغطى باختبار ناجح | camp_custody.py, ledger_invariants.py, stage5.py +1 |
| 4 | `/api/alarms` | بدون تغطية |  |
| 5 | `/api/approvals` | مغطى باختبار ناجح | s8d.py, stage1.py, stage2.py +4 |
| 6 | `/api/approvers` | بدون تغطية |  |
| 7 | `/api/att` | مغطى باختبار ناجح | archtest.py, attendance_invariants.py, s10c.py +5 |
| 8 | `/api/att/chain` | مغطى باختبار ناجح | archtest.py, attendance_invariants.py, s10c.py +5 |
| 9 | `/api/audit` | مغطى باختبار ناجح | s9a.py, s9b.py, stage1.py +2 |
| 10 | `/api/backup` | بدون تغطية |  |
| 11 | `/api/badges` | مغطى باختبار ناجح | s10c.py, s8a.py, stage1.py |
| 12 | `/api/books/recon` | مغطى باختبار ناجح | camp_custody.py, ledger_invariants.py, ledger_money.py |
| 13 | `/api/build` | بدون تغطية |  |
| 14 | `/api/camp` | مغطى باختبار فاشل بس | camp_custody.py, ledger_invariants.py |
| 15 | `/api/campfin` | مغطى باختبار ناجح | camp_custody.py, ledger_invariants.py, stage5.py +1 |
| 16 | `/api/camptiers` | مغطى باختبار ناجح | stage5.py, stage5b.py |
| 17 | `/api/card` | مغطى باختبار ناجح | camp_custody.py, fee_exempt.py, ledger_invariants.py +3 |
| 18 | `/api/cash` | مغطى باختبار ناجح | ledger_invariants.py, ledger_money.py, s10a.py +3 |
| 19 | `/api/counts` | مغطى باختبار ناجح | stage1.py, status_switches.py |
| 20 | `/api/data` | مغطى باختبار فاشل بس | stage1.py |
| 21 | `/api/doc/seed` | بدون تغطية |  |
| 22 | `/api/events` | مغطى باختبار ناجح | camp_custody.py, ledger_invariants.py, s8c.py +1 |
| 23 | `/api/export` | مغطى باختبار ناجح | s9b.py, stage1.py, stage3.py |
| 24 | `/api/export/csv` | مغطى باختبار ناجح | s9b.py, stage1.py |
| 25 | `/api/export/doc` | مغطى باختبار فاشل بس | stage1.py |
| 26 | `/api/export/full` | مغطى باختبار فاشل بس | stage1.py |
| 27 | `/api/export/members` | مغطى باختبار ناجح | s9b.py, stage1.py, stage3.py |
| 28 | `/api/export/reference` | مغطى باختبار ناجح | s9b.py, stage1.py |
| 29 | `/api/family` | بدون تغطية |  |
| 30 | `/api/fees` | مغطى باختبار فاشل بس | stage1.py |
| 31 | `/api/fees2` | مغطى باختبار ناجح | fee_exempt.py, fee_rollover.py |
| 32 | `/api/first-run` | بدون تغطية |  |
| 33 | `/api/forgot` | مغطى باختبار ناجح | s8d.py |
| 34 | `/api/freeze` | مغطى باختبار ناجح | s8a.py |
| 35 | `/api/graph` | بدون تغطية |  |
| 36 | `/api/health` | بدون تغطية |  |
| 37 | `/api/import` | بدون تغطية |  |
| 38 | `/api/login` | مغطى باختبار ناجح | metatest.py, s7a.py, s7b.py +17 |
| 39 | `/api/logins` | مغطى باختبار ناجح | s9a.py, stage2.py, stage2a1.py +3 |
| 40 | `/api/logout` | مغطى باختبار ناجح | stage2.py, stage2a2.py, stage2b.py |
| 41 | `/api/master-pass` | بدون تغطية |  |
| 42 | `/api/me` | مغطى باختبار ناجح | archtest.py, stage2.py, stage2a1.py +1 |
| 43 | `/api/member` | مغطى باختبار ناجح | archtest.py, atomic.py, atomic2.py +16 |
| 44 | `/api/member/add` | مغطى باختبار ناجح | archtest.py, atomic.py, atomic2.py +15 |
| 45 | `/api/member/del` | مغطى باختبار ناجح | s10a.py, stage3.py, stage3b.py |
| 46 | `/api/member/edit` | مغطى باختبار فاشل بس | s10a.py, stage1.py, stage3.py +1 |
| 47 | `/api/members` | مغطى باختبار ناجح | s10a.py, stage1.py, stage2.py +5 |
| 48 | `/api/migrate21` | بدون تغطية |  |
| 49 | `/api/money` | مغطى باختبار ناجح | fee_exempt.py, fee_rollover.py, stage1.py +3 |
| 50 | `/api/pass` | بدون تغطية |  |
| 51 | `/api/pay` | مغطى باختبار ناجح | atomic2.py, ledger_invariants.py, ledger_money.py |
| 52 | `/api/pay2` | مغطى باختبار ناجح | archtest.py, atomic.py, camp_custody.py +8 |
| 53 | `/api/pays` | مغطى باختبار فاشل بس | s10a.py, stage1.py, stage4.py |
| 54 | `/api/positions` | مغطى باختبار ناجح | s10c.py, s7b.py, stage1.py |
| 55 | `/api/report` | مغطى باختبار ناجح | s10a.py, s9a.py, stage1.py |
| 56 | `/api/reset/cancel` | بدون تغطية |  |
| 57 | `/api/reset/code` | مغطى باختبار ناجح | metatest.py, s8d.py, stage2.py +6 |
| 58 | `/api/reset/use` | مغطى باختبار ناجح | metatest.py, s8d.py, stage2.py +2 |
| 59 | `/api/rules` | مغطى باختبار ناجح | s9a.py, s9c.py, stage1.py |
| 60 | `/api/search` | مغطى باختبار فاشل بس | stage3.py |
| 61 | `/api/sectors-public` | بدون تغطية |  |
| 62 | `/api/selftest` | بدون تغطية |  |
| 63 | `/api/settings` | مغطى باختبار ناجح | s9a.py, s9c.py, s9d.py +2 |
| 64 | `/api/setup` | بدون تغطية |  |
| 65 | `/api/signup` | مغطى باختبار ناجح | stage2.py, stage2b.py, stage2b2.py +2 |
| 66 | `/api/store` | مغطى باختبار ناجح | atomic.py, camp_custody.py, ledger_invariants.py +4 |
| 67 | `/api/struct/parse` | مغطى باختبار ناجح | s7d.py |
| 68 | `/api/structure` | مغطى باختبار ناجح | s10c.py, s7d.py, stage1.py |
| 69 | `/api/sub` | مغطى باختبار فاشل بس | camp_custody.py, ledger_invariants.py |
| 70 | `/api/subs` | بدون تغطية |  |
| 71 | `/api/summary` | مغطى باختبار ناجح | s10a.py, stage1.py, status_switches.py |
| 72 | `/api/tpl` | مغطى باختبار ناجح | s8c.py, stage1.py |
| 73 | `/api/verify/status` | بدون تغطية |  |
| 74 | `/api/visit` | بدون تغطية |  |
| 75 | `/api/wa/inbound` | بدون تغطية |  |
| 76 | `/api/year` | بدون تغطية |  |
| 77 | `/api/years` | مغطى باختبار ناجح | stage5c.py |
| 78 | `/api/years/plan` | مغطى باختبار ناجح | stage5c.py |

## مسارات من غير أي اختبار

- `/api/alarms`
- `/api/approvers`
- `/api/backup`
- `/api/build`
- `/api/doc/seed`
- `/api/family`
- `/api/first-run`
- `/api/graph`
- `/api/health`
- `/api/import`
- `/api/master-pass`
- `/api/migrate21`
- `/api/pass`
- `/api/reset/cancel`
- `/api/sectors-public`
- `/api/selftest`
- `/api/setup`
- `/api/subs`
- `/api/verify/status`
- `/api/visit`
- `/api/wa/inbound`
- `/api/year`

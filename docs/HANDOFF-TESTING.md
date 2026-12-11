# Testing round handoff (internal)

Branch: `slice2-writes`. Scratch DB: `scout_test` (never the live tables). No deploy, no merge to main.

## Stage status

| stage | state | commit |
|---|---|---|
| 1 roles/permissions | done | `ae77a96` |
| 2 accounts | done | `1ee7d06` |
| 3 members | done | `50e24fa` |
| 4 money | partially verified, one open defect | see below |
| 5 camp | not started | |
| 6 store/custody | not started | |
| 7 attendance/structure/positions | not started | |
| 8 events/badges/freeze/password requests/print templates | not started | |
| 9 reports/export/audit/login log/settings | not started | |
| 10 cross-linking + re-run all | not started | |

## Stage 4 what passed

- payment 300 on a member: receipt, slot 1, `members.p1 = 300`, `rel_payment` row, cash-in row, audit row.
- zero and negative amounts refused (`مبلغ غير صحيح`).
- overpayment without a written reason refused (409), with `over_reason` accepted and logged.
- `/api/pays`, `/api/money`, `/api/cash` open; the receipt appears in the payments screen and in a cash book.
- void of a receipt works and clears the installment slot; unknown receipt -> 404.
- a view-only role is refused the money screen, recording a payment, and purging.
- installment edit from the member screen still works behind the money permission.

## Stage 4 fixed

1. An unknown member key was not refused: with no `real_data` key present the legacy path skipped the existence check and fell through to the cash insert. It now returns 400 `الفرد مش موجود في قايمة الأفراد`.
2. Both `rel_cash` inserts (`recordPayment` and `voidPayment`) used `INSERT ... SELECT` without an `id`, so they threw `null value in column "id" of relation "rel_cash"` (a 500). They now allocate `id` explicitly.

## Stage 4 open defect (next run)

Voiding a payment does **not** reverse its cash entry. `rel_payment` gets `voided = 1` and a refund receipt is returned, but no cash-out row is written: `rel_cash` keeps the original `in` row, so the cash book overstates money by the voided amount. Also every `rel_cash` row written by the doc path has `payment_id = NULL`, so a cash row cannot be traced back to its payment. The doc-path void scans the kv `cash` books for the receipt, finds nothing, and returns `cash_reversed: 0` instead of failing loudly.

## How to run the harnesses

```
cd /home/sandbox/proto
pkill -f 'node server.js'; sleep 1
(DATABASE_URL="$(cat /tmp/test_uri.txt)" DATA_MODE=tables PORT=3999 node server.js >/tmp/srv.log 2>&1 &)
sleep 6
python3 /tmp/stage2.py a ; python3 /tmp/stage2b.py ; python3 /tmp/stage2c.py ; python3 /tmp/stage2d.py
python3 /tmp/stage3.py ; python3 /tmp/stage3b.py
python3 /tmp/stage4.py
```

Each harness prints PASS/FAIL per check and a summary. One run of a stage takes 60-100 seconds because every request costs 1-2 seconds against the hosted database; split a stage in two if it overruns.

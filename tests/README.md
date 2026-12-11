# Scout app test harnesses

Each `stageN*.py` / `sN*.py` file is one stage of the ten-stage plan. They talk to a running server over HTTP and read Postgres directly with `psql` to check what was actually written.

## How to run

1. Point `DATABASE_URL` at the scratch database (`scout_test`), never at production.
2. Start the server on port 3999 with `DATA_MODE=tables`.
3. Put an admin session token in `/tmp/tok_test.txt`.
4. Run a harness: `python3 tests/stage4.py`.

`tests/runbatch.sh file1.py file2.py` starts the server once and runs several harnesses with a per-file timeout, printing only pass/fail counts.

## Rules the harnesses follow

- Synthetic data only. Every harness creates its own member/account with a unique national id, name and phone, and cleans up after itself.
- Nothing touches production tables. The scratch database is disposable.
- A check only passes when the stage's own method was executed and its expected result observed; HTTP status alone is not enough for money paths.

## Known harness requirements

- Names must not contain digits (`/api/member/add` refuses them), so uniqueness comes from an Arabic name plus a random phone and national id.
- SQL checks must run at the moment of the check, not collected and flushed at the end, or they read post-cleanup state.
- `to_char(0, '999999.99')` trims to `.00`, not `0.00`.

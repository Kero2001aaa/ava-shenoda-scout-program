#!/bin/bash
pkill -f 'node server.js'; sleep 1
cd /home/sandbox/proto
DATABASE_URL="$(cat /tmp/test_uri.txt)" DATA_MODE=tables PORT=3999 nohup node server.js >/tmp/srvbatch.log 2>&1 &
sleep 6
TMO=${TMO:-50}
for f in "$@"; do
  out=$(timeout $TMO python3 "/tmp/$f" 2>&1)
  echo "===== $f"
  echo "$out" | grep -cE '^(PASS|OK )' | sed 's/^/  pass=/'
  echo "$out" | grep -E '^(FAIL|MISMATCH)' | head -6 | sed 's/^/  /'
  echo "$out" | grep -E '^SUMMARY|^MISMATCHES|^FAILED' | head -3 | sed 's/^/  /'
  echo "$out" | grep -E 'Traceback|Error' | tail -2 | sed 's/^/  ERR /'
  echo "$out" | tail -2 | sed 's/^/  tail| /'
done

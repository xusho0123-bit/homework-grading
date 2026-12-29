#!/usr/bin/env bash
set -euo pipefail
source "$HATCH_HOOK_RUNTIME"
resp=$(curl --fail --silent --show-error --max-time 10 "<YOUR_WORKER_URL>/api/ping" || echo "")
if [ -z "$resp" ]; then
  log "fetch_failed" '{}'
  silent "ping fetch failed" '{}'
  exit 0
fi
latest=$(echo "$resp" | jq -r '.latest // ""')
pending=$(echo "$resp" | jq -r '.pending // 0')
state_file="$HATCH_HOOK_STATE_DIR/latest.txt"
seen=""
[ -f "$state_file" ] && seen=$(cat "$state_file")
if [ "$HATCH_HOOK_DRY_RUN" != "1" ]; then
  if [ -z "$seen" ] || [ "$latest" \> "$seen" ]; then
    printf '%s' "$latest" > "$state_file"
  fi
fi
if [ -n "$seen" ] && [ "$latest" \> "$seen" ] && [ "$pending" -gt 0 ]; then
  wake "老師上傳了新作業並通知批改" "{\"pending\":$pending,\"latest\":\"$latest\"}"
else
  silent "no new upload" "{\"pending\":$pending,\"latest\":\"$latest\"}"
fi

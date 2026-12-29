# Polling interval and service hours (staying within the free quota)

> AI agents: read this before deploying. Ask the user for their hours, then set up polling.
> Users: go to section 3 and tell your AI the hours you want.
> Limits checked on 2026-12-29 at <https://developers.cloudflare.com/kv/platform/pricing/>.
> They may change, so check again before deploying.

## 1. In short

- **Default: every day 15:00–22:30, one check every 30 seconds.** That is 900 checks a day, within
  the free quota.
- You can change the hours freely, but at 30 seconds keep the **daily total to 7.5 hours**. The hard
  limit is 8 hours 20 minutes; the rest is reserve for backup checks and grading.
- Uploads still work outside those hours. The 30-minute backup check picks them up.
- To stay open all day, check every 2 minutes instead (720 checks a day).
- Once about 100 submissions are stored, the available time gets shorter. See section 2.

**"Isn't it 100,000 a day?"** That is the limit for requests and reads. Each check also uses a
*list* request, which is counted separately: **1,000 a day**. It runs out first.

## 2. The numbers

Free plan limits per day, reset at 00:00 UTC (08:00 in Taiwan):

| Operation | Per day | Used by |
|---|---|---|
| List | 1,000 | One for each `/api/ping` and each `/api/admin/pending` |
| Read | 100,000 | Each `/api/ping` reads **every** stored submission once |
| Write | 1,000 | Uploads, notifications, returned photos |

When one runs out, that operation fails until the reset. Without list requests, students may still
be able to upload, but the AI is not woken and cannot get the pending list.

| Interval | Checks per hour | Theoretical maximum | Recommended (100 in reserve) |
|---|---|---|---|
| 15 s | 240 | 4 h 10 min | 3 h 45 min |
| **30 s (default)** | **120** | **8 h 20 min** | **7 h 30 min** |
| 45 s | 80 | 12 h 30 min | 11 h 15 min |
| 60 s | 60 | 16 h 40 min | 15 h |
| 120 s | 30 | All day (720) | All day |

**Rule of thumb: interval in seconds = hours open per day × 4.**

Reads grow with stored submissions. Graded ones count too, and all are kept for 60 days:

| Stored submissions | Every 2 min | Every 30 s |
|---|---|---|
| 100 | All day | 7 h 30 min |
| 200 | 15 h | 3 h 45 min |
| 300 | 10 h | 2 h 30 min |
| 500 | 6 h | 1 h 30 min |

Ten submissions a day reaches about 600 in 60 days. For regular use by many students, make the code
change in section 4.

## 3. Setting service hours

### For users

Fill this in and give it to your AI. You can change it at any time.

```text
Service hours for homework grading:
- Monday to Friday: 18:00–21:30
- Saturday: 09:00–12:00
- Sunday: closed
- Time zone: Asia/Taipei
- Check interval: 30 seconds
Set this up following docs/en/polling-and-hours.md and tell me how many checks a day it uses.
```

### For AI agents

1. **Ask for the hours first.** With no preference, use the default. Never poll every 30 seconds all
   day.
2. **Work out the count:** hours × 3600 ÷ interval, for the busiest day. Keep it at **900 or less**,
   and keep checks × stored submissions at 90,000 or less.
3. **If it is over, do not enable it.** Offer shorter hours, a longer interval or section 4.
4. **Add the block below to the hook.** Do not call `/api/ping` outside service hours; ignoring the
   result does not help, because the call already counts.
5. **Keep the 30-minute backup check** all day, unless the user wants no grading outside the hours.
6. **Explain what happens outside the hours:** uploads are kept and picked up within about 30
   minutes, or at the next opening if the backup check is limited too. Show the hours on the upload
   page.
7. **After any change, report** the hours, interval and checks per day.

### Hook block

Place it in `scripts/homework-upload-notify.sh` after `source "$HATCH_HOOK_RUNTIME"` and before
`curl`:

```bash
# -- Service hours: change only these three lines --
WINDOWS="1-7 1500-2230"   # default 15:00-22:30 daily. Format: days start-end; 1=Mon, 7=Sun; separate entries with ;
TZ_NAME="Asia/Taipei"
POLL_SECS=30              # default 30 s; at least hours open per day x 4

in_window() {
  local d t days range w
  d=$(TZ="$TZ_NAME" date +%u)
  t=$(TZ="$TZ_NAME" date +%H%M)
  local IFS=';'
  for w in $WINDOWS; do
    days=${w%% *}; range=${w##* }
    [ "$d" -ge "${days%-*}" ] && [ "$d" -le "${days#*-}" ] || continue
    [ "$((10#$t))" -ge "$((10#${range%-*}))" ] && [ "$((10#$t))" -lt "$((10#${range#*-}))" ] && return 0
  done
  return 1
}

if ! in_window; then
  silent "outside service hours" '{}'
  exit 0
fi

poll_file="$HATCH_HOOK_STATE_DIR/last_poll.txt"
now=$(date +%s)
last=0
[ -f "$poll_file" ] && last=$(cat "$poll_file")
if [ $((now - last)) -lt $((POLL_SECS - 5)) ]; then   # 5 s tolerance, so a tiny early tick is not skipped
  silent "poll interval not reached" '{}'
  exit 0
fi
printf '%s' "$now" > "$poll_file"
```

- Weekday evenings and Saturday morning: `WINDOWS="1-5 1800-2130;6 0900-1200"`, `POLL_SECS=30`.
- All day, every 2 minutes: `WINDOWS="1-7 0000-2400"`, `POLL_SECS=120`.
- Split hours that pass midnight. Friday 22:00 to 01:00 is `5 2200-2400;6 0000-0100`.
- Set the hook's `poll_interval_secs` equal to `POLL_SECS`. If the platform's interval is fixed, make
  `POLL_SECS` a multiple of it.

## 4. If that is not enough

| Option | Result | Cost |
|---|---|---|
| Service hours (default) | 30-second checks for up to 7.5 hours a day | Up to 30 minutes' wait outside the hours |
| Every 2 minutes | Open all day | Grading starts up to about 2 minutes after notifying |
| Change the code to avoid listing | 30-second checks all day, however many submissions | Edit `worker.js` and redeploy |
| Paid plan, from US$5 a month | 1 million lists and 10 million reads a month | Costs money; reads can still run out with many submissions |

**The code change (not yet made in this repo):**

1. On upload and notify, also write one fixed `signal` key holding only the latest time.
2. Make `/api/ping` read only `signal`. Every 30 seconds all day is 2,880 reads.
3. Have the hook compare only the latest time, and call `/api/admin/pending` after waking.
4. KV updates can take about 60 seconds to appear, so a notification may arrive a minute late.

# Deployment (Cloudflare + Muse)

Replace `<YOUR_WORKER_URL>`, `<ADMIN_SECRET>`, `<KV_NAMESPACE_ID>`, `<SCHOOL_NAME>`,
`<ASSISTANT_NAME>` and `<SPACE_SLUG>` with your own values.

## A. Connect Cloudflare

1. Create a Cloudflare account. The free plan works if you set service hours as described in
   [polling-and-hours.md](polling-and-hours.md).
2. Connect it in Muse through OAuth and choose **Full access**. Read-only access cannot create a
   site.

## B. Create KV and deploy the Worker

1. Create a KV namespace, such as `homework-upload-kv`, and note its ID.
2. Generate the admin secret: `python3 -c "import secrets;print(secrets.token_urlsafe(24))"`.
   Save it to a local `admin-secret.txt` with chmod 600. Never put it in the repo, messages or logs.
3. Replace `<SCHOOL_NAME>` and `<ASSISTANT_NAME>` in `worker/worker.js`, then deploy with
   `PUT /accounts/{account_id}/workers/scripts/<worker-name>` (multipart: metadata + worker.js):
   - `{type:'kv_namespace', name:'KV', namespace_id:'<KV_NAMESPACE_ID>'}`
   - `{type:'secret_text', name:'ADMIN_SECRET', text:'<ADMIN_SECRET>'}`
   - main_module `worker.js`, compatibility_date `2025-01-01`
   - To change the secret later: `PUT .../scripts/<name>/secrets` with
     `{name:'ADMIN_SECRET', text:'<new secret>', type:'secret_text'}`
4. In Muse's Cloudflare execute tool, `code` must be a bare async arrow function:
   ```js
   async () => {
     const fd = new FormData();
     fd.append('metadata', new Blob([JSON.stringify({...})], {type:'application/json'}));
     fd.append('worker.js', new Blob([code], {type:'application/javascript+module'}), 'worker.js');
     return cloudflare.request({method:'PUT',
       path:`/accounts/${accountId}/workers/scripts/<worker-name>`, body:fd});
   }
   ```
   Do not wrap it in a call or paste only its body. Each failed attempt triggers another approval.
5. Enable the subdomain with `POST .../scripts/<name>/subdomain` and `{enabled:true}`.
   PUT returns 405.
6. Wait a few minutes for the certificate. New routes may briefly return 404.
7. Check that `/` shows the page, `/api/ping` returns `{pending,latest}`, `/api/exams` returns the
   list, and `/api/admin/pending` returns 401 without the secret and a list with it.

## C. QR code and poster

Point the QR code at `<YOUR_WORKER_URL>`. The poster has three steps: upload photos, press notify,
keep the pickup code. Share the link only with your teachers and students.

## D. Handwriting font

1. Download `ChenYuluoyan-2.0-Thin.ttf` (OFL 1.1) from
   https://github.com/Chenyu-otf/chenyuluoyan_thin. Do not commit it.
2. Dehint it, or PIL fails with `too many function definitions`:
```python
from fontTools.ttLib import TTFont
f = TTFont('ChenYuluoyan-2.0-Thin.ttf')
for t in ['fpgm', 'prep', 'cvt ', 'DSIG']:
    if t in f: del f[t]
f.save('ChenYuluoyan-dehinted.ttf')
```
3. Mark in red, about RGB 215,25,25. See `scripts/annotate.py`.

## E. Hook and backup check in Muse

1. Start from `scripts/homework-upload-notify.sh`, set your URL, and add the service-hours block from
   [polling-and-hours.md](polling-and-hours.md).
2. Create the hook with `poll_interval_secs=30` (default hours 15:00–22:30). It polls the public
   `/api/ping`, so it needs no secret; never put secrets in a hook. It wakes the agent when `latest`
   is newer and `pending` is above 0. Dry-run it, then enable it. The wake prompt should include
   sections 2 and 7 of the README.
3. Add a backup check every 30 minutes, all day.

## F. Library and Space

1. Create `exam-library.md` ([format](exam-library-example.md)).
2. For each new paper: add it to the library, update the dropdown, register it in the Space.
3. Build the Space from [space-admin-spec.md](space-admin-spec.md).

## G. Test checklist

- [ ] Scan the QR code, upload several pages, copy the pickup code
- [ ] Press notify; the AI wakes in about 30 seconds (test during service hours)
- [ ] The right paper is matched; marked photos and summary appear on the page
- [ ] Marked and original photos can be viewed and saved
- [ ] The lead teacher is notified and the Space shows the record with photos
- [ ] Paper PDFs can be previewed and downloaded
- [ ] A lost pickup code can be found by time

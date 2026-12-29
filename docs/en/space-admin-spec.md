# Muse Space admin spec (for the lead teacher)

Build a Muse fullstack Space with the slug `<SPACE_SLUG>`. Its public link is a separate copy whose
data does not come back, so use the Space for admin only. Uploads go through the Cloudflare page.

## 1. Pickup codes (default tab)

- After each grading, the AI calls `recordpickupcode` with `code`, `exam`, `status` (pending/done),
  `note` (main mistakes), `pages`, `uploadedAt`, `gradedAt` (ISO times), `detail` (each question)
  and an optional `category`. Upsert by `code`.
- `listpickupcodes` returns recent records, newest first, 100 by default.
- Each row shows a large pickup code (tap to copy), paper, category, status, pages, summary and
  both times.
- Filter by category with counts, group by date, search by code, paper or note, and allow manual
  entries. This is how a lost code is found: by upload time and paper.

## 2. Grading list

- Merge homework in the Space with pickup-code records, without duplicates, newest first.
- Totals (all, pending, grading, awaiting correction, done) must include pickup-code records and
  match the first tab.
- Each card opens details: paper, category, code, times, summary, per-question detail and the marked
  photos from `<YOUR_WORKER_URL>/api/report?code=<code>&i=<page>`, with zoom and download. If a photo
  fails to load, show the code and the upload page link.

## 3. Paper library

- `registerexamfile` takes `name`, `category` (optional), `checkCode` (optional), `kind`
  (`original` or `explained`), `fileName` and `file` (PDF). Upsert by name + kind.
- `listexamfiles` returns the list without file contents.
- Filter by category, group by date, and offer download and preview. Open the preview inside the
  card, with page turning and zoom, because a new tab may be blocked.
- Mark papers older than 10 days. The teacher can also upload PDFs here.

## 4. Optional tabs

Test upload, homework settings, QR poster, parent lookup, AI guide.

## Categories

Decide from the paper name: grade 7, 8 or 9 math, physics and chemistry, English, biology, otherwise
other. A category passed in the call takes priority.

## After every grading

1. Send the marked photos and summary to the upload page.
2. Call `recordpickupcode`.
3. Notify the lead teacher.

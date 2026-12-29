# Homework Photo Grading System

[中文](README.md) | **English**

Students photograph their handwritten homework and upload it. An AI marks it in red pen
directly on the photo and sends it back. No login and no forms.

This repo is public and free to download. **It contains only code and documentation: no exam
papers, handouts or student data.** Use only papers you have the right to use, and do not put
them anywhere public.

## Getting started

These docs are written mainly for **Muse**, and we suggest using Muse to set the system up:

1. Have a Muse account and a Cloudflare account (the free plan is enough to start).
2. Give Muse the URL of this repo, or choose **Code → Download ZIP** and hand it the files.
3. Paste this:

```text
Read README.en.md and everything in docs/en/ in this repo, then set up the homework photo
grading system for me. First ask me for: the school name, the name you should use, the
teacher's name, and the hours it will be used each day. Start after I answer. Whenever you
need my authorization, tell me first what you are about to do.
```

4. Test it with a page of homework you wrote yourself before giving students the QR code.

The upload page in `worker/worker.js` is in Traditional Chinese. Ask Muse to translate the
page text if your students need another language.

## Why Muse

| What is needed | Muse | Claude or another AI |
|---|---|---|
| Admin area (pickup codes, grading list, paper library) | Has its own Space to install it in | You provide a website and database |
| Start grading when a student uploads | Woken in about 30 seconds during service hours | You set up a schedule or polling |
| Tell the teacher when grading is done | Built in | You connect a notification channel |
| Remember answer keys and grading rules | Long-term memory | You save and reload files |

Claude can also follow these docs, edit the code and deploy the upload page. It has no Space of
its own to install the whole system in, so you would supply the missing parts yourself.

## Before you use it

- **Free quota:** checking for new homework every 30 seconds works for about 7.5 hours a day in
  total, so set service hours. See [Polling and service hours](docs/en/polling-and-hours.md).
- **Student privacy:** photos stay in your Cloudflare account for 60 days. Tell students and
  parents first, and follow your local rules.
- **The AI makes mistakes:** have a teacher check any grade that matters.
- **Do not post the upload link publicly:** anyone who has it can upload.

## Documents

| File | Contents |
|---|---|
| [Deployment](docs/en/deployment.md) | Step-by-step setup |
| [Polling and service hours](docs/en/polling-and-hours.md) | How the free quota works and how to change the hours (read before deploying) |
| [AI operating guide](docs/en/ai-operating-guide.md) | What the AI follows each time it grades |
| [Space admin spec](docs/en/space-admin-spec.md) | What to build in the Muse Space |
| [Paper library example](docs/en/exam-library-example.md) | Format of the paper list, with fictional entries |

## License

[MIT](LICENSE). You may use, change, share and sell it, as long as you keep the copyright notice.
It comes with no warranty. The ChenYuluoyan handwriting font is not included and has its own license.

---

# Full specification for Muse (or another AI agent)

> With this file plus the code and docs in the repo, you can rebuild the same system on a new
> account. A cram school teacher (the "lead teacher" below) set the requirements for the original
> system; an AI assistant built it and tested it end to end.

## 0. Placeholders to replace first

| Placeholder | Replace with |
|---|---|
| `<YOUR_WORKER_URL>` | Your Cloudflare Worker URL, such as `https://<worker-name>.<subdomain>.workers.dev` |
| `<ADMIN_SECRET>` | A random admin secret you generate. Keep it only on your machine and as a Worker secret, never in the repo |
| `<KV_NAMESPACE_ID>` | The ID of the Cloudflare KV namespace you create |
| `<SCHOOL_NAME>` | School name, shown in the upload page title |
| `<ASSISTANT_NAME>` | The AI assistant's name, shown on the notify button |
| `<TEACHER_NAME>` | The lead teacher's name |
| `<SPACE_SLUG>` | The slug of the Muse Space |

## 1. Purpose and roles

- **Lead teacher:** supplies papers (questions, answers and solutions as PDF), sets the grading
  rules and manages everything in the admin area.
- **Teachers and students:** scan a QR code or open the link, upload photos of handwritten work
  and collect the marked photos. Students may also upload a paper nobody registered; the AI then
  solves it before grading.
- **AI assistant:** matches the paper, marks the original photo in red, returns it and notifies
  the lead teacher.
- Any subject works. Focus on setting up equations in math, on spelling, grammar and sentence
  structure in English, on concepts, units and working in physics and chemistry, and on concepts
  and reading charts in biology.
- Handouts and syllabus ranges are optional reference material for keeping solutions at the right
  level.

## 2. Hard rules

1. **No login and no forms.** Scan, photograph, upload. A missing student name is fine.
2. **Choosing a paper is optional.** The page has a dropdown, newest first. If nothing is chosen,
   the AI matches the heading in the photo (grade, chapter, date, questions) against the library.
   Always state which paper was used.
3. **The check code comes first.** A 7–8 digit code at the bottom right of a paper is its only
   unique identifier; the same title with a different code is a different paper. Without a code,
   match on heading and question text. If the paper is not in the library, solve it and grade
   without waiting. Mark anything unclear as "needs teacher confirmation". Never guess, including
   student names.
4. **Mark on the photo itself** with ticks, lines and short corrections in red handwriting
   (ChenYuluoyan font). No long PDF reports.
5. **Marking:** tick correct answers, say what is wrong with incorrect ones, and leave blank
   questions unmarked.
6. **Grade 7–8 word problems** need only correct variables and equations. If those are right, tick
   the question even when the calculation is unfinished. Accept equivalent equations. Adjust the
   focus for other grades and question types.
7. **Do not re-solve** a paper that comes with an answer table and solutions. If there are none,
   make an answer key once, save it to the library, then grade.
8. **From official solution papers use only the answers.** Write solutions separately, like a
   tutor: concept first, then each step, then why each option is right or wrong, within the
   syllabus. Lay out the PDF with clear type sizes, one option per line, bold key terms, boxed
   concepts and simple diagrams. It must stay readable in black and white.
9. **Keep papers for 10 days,** newest first, then remove them.
10. **Notify immediately.** After uploading, the user presses the notify button and the AI wakes in
    about 30 seconds during service hours (default 15:00–22:30 daily). A backup check runs every
    30 minutes. Read `docs/en/polling-and-hours.md` before deploying.
11. **Tell the lead teacher when done:** pickup code, paper used and main mistakes.
12. **Run without asking.** A file from the lead teacher is work to process. If it is a paper, read
    it, add it to the top of the library, update the dropdown, register it in the Space and report
    briefly. Ask about its purpose only if it is not a paper.
13. **Approval prompts appear only for account changes** such as deploying the Worker or changing
    the secret. Daily work needs none. Check the command format before deploying so that a failed
    attempt does not trigger another prompt.
14. **Corrections can go several rounds,** each with a new pickup code.

## 3. Architecture

```text
Phone ── QR code or link ──▶ Cloudflare Worker upload page (no login)
   │ choose paper (optional) → photos (JPEG, max 1800 px, up to 10 pages)
   │ saved in KV → 6-character pickup code → notify button
   ▼
Muse hook: polls public /api/ping every 30 s during service hours
   │ (returns only a count and a time) → wakes the agent; backup check every 30 min
   ▼
AI agent, with X-Admin-Secret: fetches the pending list and photos
   │ matches the paper → grades → marks the photo in red
   │ returns the photo and a summary; records the result in the Space
   ▼
The same page shows the marked photos and summary, with downloads
The AI notifies the lead teacher, who manages everything in the Muse Space
```

A Muse Space's public link is a separate copy. Data entered there does not come back to the
owner's Space, so use the Space only for the lead teacher's admin work, never as the upload page.

## 4. Repo contents

- `worker/worker.js`: the whole Worker, upload page plus API
- `scripts/homework-upload-notify.sh`: Muse hook template. Add the service-hours block from
  `docs/en/polling-and-hours.md`
- `scripts/annotate.py`: example of red-pen marking with PIL
- `docs/`: Chinese docs; `docs/en/`: English docs. Update both when you change one
- `.gitignore`: blocks secrets, student photos, fonts and PDFs

## 5. Worker API

Public:
- `GET /`: upload page
- `GET /api/exams` → `{exams:[...]}`
- `POST /api/upload {images:[dataURL...], exam:"..."}`: up to 10 images → `{code}`
- `POST /api/notify {code}`: marks the upload as notified
- `GET /api/status?code=` → status, title, reportPages, pages, note, exam, created
- `GET /api/report?code=&i=0[&dl=1]`: marked photo
- `GET /api/original?code=&i=0[&dl=1]`: original photo
- `GET /api/ping` → `{pending, latest}`, with no student data

Admin (header `X-Admin-Secret` must equal the Worker's `ADMIN_SECRET`):
- `GET /api/admin/pending`: pending uploads
- `GET /api/admin/submission?code=`: original photos and metadata
- `POST /api/admin/report {code,title,images:[dataURL...]}`: returns marked photos, sets done
- `POST /api/admin/note {code,note}`: summary shown on the pickup page
- `POST /api/admin/exams {exams:[...]}`: sets the dropdown, up to 20, newest first

KV keys: `sub:<code>`, `img:<code>:<i>`, `reportimg:<code>:<i>`, all kept 60 days, and
`exams:list`.

## 6. Setup summary

1. Connect Cloudflare (choose **Full access** in OAuth).
2. Create a KV namespace bound as `KV`, and generate an admin secret.
3. Deploy the Worker and enable its workers.dev subdomain.
4. Make a QR code and an A4 poster.
5. Download and dehint the handwriting font.
6. Create the 30-second hook **with service hours**, plus the 30-minute backup check.
7. Create the paper library and the Space admin area.
8. Test the whole flow.

## 7. Each time the agent wakes

1. Read the AI operating guide and the paper library.
2. `GET /api/admin/pending`, notified uploads first. If there is nothing new, end silently.
3. Save photos to `incoming/<code>/` and match the paper.
4. Grade each question and mark the photo.
5. Send `/api/admin/report` and `/api/admin/note`, then call `recordpickupcode` in the Space.
6. Notify the lead teacher.

## 8. Security and privacy

- Keep the admin secret only on your machine and as a Worker secret, never in the repo, messages
  or logs.
- Before publishing changes, scan for names, emails, domains, account and KV IDs, real pickup or
  check codes, student data and local paths.
- Use student photos only for grading. Do not make them public without permission.
- The pickup code is the only key to a student's result, so treat it as private.

## 9. Known pitfalls

- Each `/api/ping` uses one KV list request. The free plan allows 1,000 a day, counted separately
  from the 100,000 requests. Polling every 30 seconds cannot run all day.
- With Muse's Cloudflare execute tool, `code` must be a bare async arrow function,
  `async () => { ... }`. Do not call it, and do not paste only its body.
- Enable the workers.dev subdomain with POST; PUT returns 405. A new hostname's certificate takes
  a few minutes, and new routes may briefly return 404.
- PIL cannot render the original ChenYuluoyan font until it is dehinted.
- If an approval prompt times out, the command does not run and must be sent again.
- Count pickup-code records in the Space totals, or the numbers look out of date.
- Show PDF previews inside the page; browsers may block a new tab.
- A backup check every 5 minutes exceeds Muse's daily schedule limit. Use 30 minutes.

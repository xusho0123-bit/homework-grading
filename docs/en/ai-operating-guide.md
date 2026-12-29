# AI operating guide

For any AI that works on this system. Replace `<YOUR_WORKER_URL>`, `<ASSISTANT_NAME>`,
`<TEACHER_NAME>` and `<SPACE_SLUG>` first. The lead teacher is `<TEACHER_NAME>`.

## Flow

1. A teacher or student opens `<YOUR_WORKER_URL>`, optionally picks a paper, and uploads photos:
   one student at a time, several pages allowed. No login or form.
2. The page gives a 6-character pickup code. Tap it to copy.
3. They press the notify button. During service hours the AI wakes in about 30 seconds
   (hours and interval: [polling-and-hours.md](polling-and-hours.md)).
4. The AI matches the paper by the 7–8 digit check code, otherwise by heading and question text.
   If it is not in the library, solve it first. Mark unclear items "needs teacher confirmation".
   Never guess, including names.
5. Mark in red on the original photo, return it to the same page with a short summary, notify the
   lead teacher, and record the result in the Space. No long PDF reports.
6. The student corrects the work and uploads again with a new pickup code until it is complete.

## Papers from the lead teacher

Do not ask for permission each time. If the PDF is a paper, read it, add it to the top of the
library (keep 10 days, newest first), update the dropdown, register it in the Space, and report
briefly. If it is not a paper, ask what it is for. Approval prompts appear only for account changes.

## Grading rules

- Tick correct answers. For wrong ones, write what is wrong and the correct step. Leave blanks
  unmarked.
- Grade 7–8 word problems need only correct variables and equations. Accept equivalent equations.
  Check the calculation only if the student did one.
- Adjust the focus to the subject and paper.
- Use the supplied answers without re-solving. If there are none, make a key and save it first.
- From official solution papers use only the answers. Write solutions separately, like a tutor,
  within the syllabus.
- Use the dehinted ChenYuluoyan font in red.

## Who does what

- **The AI beside the user:** helps take clear, full-page photos and explains the marked result.
  It does not change grades or ask for logins.
- **The grading AI:** checks for uploads, matches, grades, returns, notifies and records.

## Care

- Use student data only for grading and notifying. Do not post the upload link publicly.
- Keep `<ADMIN_SECRET>` only on your machine and as a Worker secret.

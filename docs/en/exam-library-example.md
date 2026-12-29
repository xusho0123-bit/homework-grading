# Paper library (newest first, kept for 10 days)

One line per paper: upload date, name, check code, number of questions and pages, answer source,
file, and keep-until date (upload date + 10 days). **All entries below are fictional.**

- Uploaded 2026-01-05 | Grade 7 linear equation word problems (check code 1234567, 20 questions, 10 pages, answer table and solutions included) | File: exams/example-grade7.pdf; text: exam-example-grade7.txt | Keep until 2026-01-15
- Uploaded 2026-01-04 | Physics and chemistry (check code 7654321, 40 multiple choice, 4 pages; no answers supplied, AI solutions in exam-example-physics-solutions.md) | File: exams/example-physics.pdf | Keep until 2026-01-14
- Uploaded 2026-01-03 | Grade 9 circles and angles (check code 2345678, 15 questions, solutions included; check labels and reasons) | File: exams/example-grade9.pdf | Keep until 2026-01-13

Upkeep:
- Add new papers at the top, then update the dropdown (`POST /api/admin/exams`) and the Space
  library (use `kind=explained` for solution files).
- After 10 days, remove the paper from the library and dropdown and mark it in the Space.
- Register papers without a check code too, and match them by heading and question text.

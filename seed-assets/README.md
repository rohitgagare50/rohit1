# Inskillo task library

The source archive `inskillo-domain-task-pdfs.zip` contains:
- 16 original internship domain PDFs (one per domain)
- 1 domain index PDF
- `task-manifest.json` with four task titles/descriptions per domain (64 task definitions total)

Each domain PDF is uploaded once to Supabase Storage. Four task records link to that same file so the student portal can track each task's submission and review separately.

Assignment rules:
- 1 month: Tasks 01-02
- 2 months: Tasks 01-03
- 3 months: Tasks 01-04

Do not generate or upload the 64 older split-PDF copies.

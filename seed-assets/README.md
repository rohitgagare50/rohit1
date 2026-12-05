# Inskillo task library

- 16 internship domains.
- Exactly one original PDF per domain, plus one domain index PDF.
- Each original domain PDF contains four progressive tasks.
- `task-manifest.json` contains 64 task definitions (4 per domain), including the original titles and descriptions.
- The importer uploads each domain PDF once and maps its four task definitions to that shared PDF.
- The split `tasks/<domain-slug>/task-01.pdf` through `task-04.pdf` files are not needed for this setup.

Assignment rules:
- 1 month: Tasks 01-02.
- 2 months: Tasks 01-03.
- 3 months: Tasks 01-04.

Keep the manifest at `seed-assets/task-manifest.json` and the original domain PDFs under `seed-assets/source-packs/`. Run `node --env-file=.env scripts/seed-task-pdfs.mjs` from the project root after configuring a local, git-ignored `.env` with the server-side Supabase key.

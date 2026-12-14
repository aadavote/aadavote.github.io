# Offline fixtures for the update pipeline

Everything here is fictional test data for `python scripts/update/run.py --dry-run --fixtures scripts/update/fixtures --out-dir <dir>`.
The jurisdiction `xx-example`, its people and its web pages do not exist; all hosts use reserved example domains.

- `data/`: input data files in the formats of docs/plan.md section 5.
- `pages/`: pages served instead of network fetches (`index.json` maps URL to file).
- `llm/<purpose>.json`: recorded model answers, one per call purpose.
- `i18n/`, `config/`: a reduced language set for the translation step.

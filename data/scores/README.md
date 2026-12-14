# Candidate score files

One file per candidate, `<candidate_id>.json`, in the format of `docs/plan.md` section 5.8.

The monthly update pipeline (`scripts/update/run.py`) writes these files with `"status": "draft"` only.
A maintainer reviews the evidence and runs the `approve-scores` workflow, which calls
`scripts/update/approve.py` to mark a draft as reviewed. The site shows a value only for reviewed files.

`search-logs/<jurisdiction_id>.json` records which source types and domains the pipeline searched for
each candidate, so coverage can be compared across the candidates in one election.

No score has been drafted or reviewed yet.

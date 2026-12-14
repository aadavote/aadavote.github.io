"""Monthly update pipeline entry point.

Usage:
    python scripts/update/run.py [--dry-run] [--fixtures <dir>] [--out-dir <dir>]
                                 [--only <steps>] [--ids <id,...>] [--open-pr]

Steps: promote, dates, candidates, evidence, scores, translate. promote needs no
model and no network. With --fixtures the run is offline and does not need the
anthropic package. --dry-run requires --out-dir and
writes nothing under data/ or i18n/. In CI, use `python -I` and --open-pr.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from update.pipeline import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main())

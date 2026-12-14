"""End-to-end dry run with fixtures: offline, without the anthropic package, nothing under data/."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from update.common import REPO_ROOT

RUN = REPO_ROOT / "scripts" / "update" / "run.py"
FIXTURES = REPO_ROOT / "scripts" / "update" / "fixtures"


def snapshot(root: Path) -> dict:
    if not root.exists():
        return {}
    return {str(p.relative_to(root)): p.stat().st_mtime_ns for p in root.rglob("*") if p.is_file()}


class DryRunTests(unittest.TestCase):
    def test_fixture_dry_run(self):
        before_data, before_i18n = snapshot(REPO_ROOT / "data"), snapshot(REPO_ROOT / "i18n")
        with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory() as stub:
            # A stub package that fails on import proves the SDK is never loaded.
            os.makedirs(os.path.join(stub, "anthropic"))
            with open(os.path.join(stub, "anthropic", "__init__.py"), "w") as fh:
                fh.write("raise ImportError('anthropic must not be imported in a fixture run')\n")
            env = dict(os.environ, PYTHONPATH=stub, NO_PROXY="*", HTTP_PROXY="http://127.0.0.1:9",
                       HTTPS_PROXY="http://127.0.0.1:9")
            env.pop("ANTHROPIC_API_KEY", None)
            out = Path(tmp) / "out"
            proc = subprocess.run([sys.executable, str(RUN), "--dry-run", "--fixtures", str(FIXTURES),
                                   "--out-dir", str(out), "--today", "2026-12-13"],
                                  capture_output=True, text=True, env=env, cwd=tmp)
            self.assertEqual(proc.returncode, 0, proc.stderr)
            scores = list((out / "scores").glob("*.json"))
            self.assertTrue(scores, "expected at least one score draft")
            for path in scores:
                self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["status"], "draft", path.name)
            body = (out / "pr_body.md").read_text(encoding="utf-8")
            self.assertIn("(dry run)", body)
            self.assertNotIn(str(REPO_ROOT), body)
            self.assertNotIn(tmp, body)
            elections = json.loads((out / "elections" / "xx-example.json").read_text(encoding="utf-8"))
            kd = {k["id"]: k for k in elections["next_election"]["key_dates"]}
            self.assertEqual(kd["xx-example-2027-general-election_day"]["date"]["status"], "verified")
            self.assertEqual(kd["xx-example-2027-primary-election_day"]["rev"], 1)
            self.assertNotIn("xx-example-2027-general-mail_ballot_return_deadline", kd)
            cands = json.loads((out / "candidates" / "xx-example.json").read_text(encoding="utf-8"))
            self.assertNotIn("Richard Moe", [c["name"] for c in cands["candidates"]])
            evidence = json.loads((out / "evidence" / "xx-example-2027-doe-jane.json").read_text(encoding="utf-8"))
            checks = {e["quote"]: e["quote_check"] for e in evidence["items"]}
            self.assertEqual(checks["We will end the use of sentence enhancements"], "failed")
            # plan-round3 3.4: the promote step moves a winner whose term has started into incumbent.
            later = json.loads((out / "elections" / "xx-later.json").read_text(encoding="utf-8"))
            self.assertNotIn("incumbent_elect", later)
            self.assertEqual(later["incumbent"]["name"]["v"], "Lee Newcomer")
            self.assertEqual(later["incumbent"]["since"], {"v": "2026-12-07", "src": ["s3"], "status": "verified"})
            self.assertEqual(later["incumbent"]["how"], {"v": "elected", "src": ["s2"], "status": "verified"})
            self.assertEqual(later["last_reviewed"], "2026-12-13")
            self.assertIn("### Officeholder changes", body)
            self.assertIn("`Pat Former` | `Lee Newcomer` | `2026-12-07`", body)
            self.assertIn("`promote`", body)
        self.assertEqual(snapshot(REPO_ROOT / "data"), before_data)
        self.assertEqual(snapshot(REPO_ROOT / "i18n"), before_i18n)

    def test_dry_run_requires_out_dir(self):
        proc = subprocess.run([sys.executable, str(RUN), "--dry-run", "--fixtures", str(FIXTURES)],
                              capture_output=True, text=True)
        self.assertNotEqual(proc.returncode, 0)


if __name__ == "__main__":
    unittest.main()

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from update import approve
from update.common import write_json


def draft(cid, replaces=None, history=None):
    rec = {"schema_version": 1, "candidate_id": cid, "rubric_version": 1, "status": "draft",
           "drafted": {"date": "2026-12-03", "model": "claude-opus-5-5", "run_id": "2026-12", "evidence_hash": "abc"},
           "reviewed": None, "dimensions": {}, "composite": {"value": 2.5, "min": 2, "max": 3, "n_dims": 3,
                                                              "confidence": "low"},
           "summary": {"en": "s"}, "history": history or []}
    if replaces:
        rec["drafted"]["replaces_reviewed"] = replaces
    return rec


class ApproveTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def run_main(self, *args):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(io.StringIO()):
            code = approve.main(["--data", str(self.data), "--date", "2026-12-20", *args])
        return code, buf.getvalue()

    def read(self, cid):
        return json.loads((self.data / "scores" / f"{cid}.json").read_text(encoding="utf-8"))

    def test_marks_reviewed_by_maintainer_with_date(self):
        cid = "xx-example-2027-doe-jane"
        write_json(self.data / "scores" / f"{cid}.json", draft(cid))
        code, out = self.run_main("--candidates", cid)
        self.assertEqual(code, 0)
        rec = self.read(cid)
        self.assertEqual(rec["status"], "reviewed")
        self.assertEqual(rec["reviewed"], {"by": "maintainer", "date": "2026-12-20"})
        self.assertIn("approved", out)

    def test_previous_reviewed_version_moves_into_history(self):
        cid = "xx-example-2027-doe-jane"
        old = {"date": "2026-06-01", "composite": {"value": 2.0, "min": 2, "max": 2, "n_dims": 3, "confidence": "low"},
               "rubric_version": 1}
        older = {"date": "2025-06-01", "composite": None, "rubric_version": 1}
        write_json(self.data / "scores" / f"{cid}.json", draft(cid, replaces=old, history=[older]))
        self.assertEqual(self.run_main("--candidates", cid)[0], 0)
        rec = self.read(cid)
        self.assertEqual(rec["history"], [older, old])
        self.assertNotIn("replaces_reviewed", rec["drafted"])

    def test_several_ids_and_already_reviewed(self):
        a, b = "xx-example-2027-doe-jane", "xx-example-2027-roe-john"
        write_json(self.data / "scores" / f"{a}.json", draft(a))
        write_json(self.data / "scores" / f"{b}.json", draft(b))
        self.assertEqual(self.run_main("--candidates", f"{a}, {b}")[0], 0)
        code, out = self.run_main("--candidates", a)
        self.assertEqual(code, 0)
        self.assertIn("already reviewed", out)
        self.assertEqual(self.read(b)["status"], "reviewed")

    def test_missing_file_fails(self):
        self.assertEqual(self.run_main("--candidates", "xx-example-2027-nobody-x")[0], 1)

    def test_rejects_ids_that_could_escape_the_directory(self):
        for bad in ("../../etc/passwd", "xx-example-2027-doe-jane/../../x", "XX-EXAMPLE-2027-DOE"):
            with self.subTest(bad=bad):
                self.assertEqual(self.run_main("--candidates", bad)[0], 1)


if __name__ == "__main__":
    unittest.main()

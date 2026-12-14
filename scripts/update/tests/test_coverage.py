"""Basic-coverage jurisdictions only get the date check (plan-round2 section 4.3)."""

import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from update import pipeline
from update.common import Paths, RunLog, write_json


def sv(v, status="verified"):
    return {"v": v, "src": ["s1"] if status != "unverified" else [], "status": status}


def jur(jid, rank, phase1):
    return {"id": jid, "state": "XX", "priority": {"tier": 1, "rank": rank, "phase1": phase1}}


def elections(jid, cycle, coverage=None):
    el = {"schema_version": 1, "jurisdiction_id": jid,
          "next_election": {"cycle": sv(cycle) if cycle else sv(None, "unverified"), "contests": [], "key_dates": []}}
    if coverage:
        el["coverage"] = coverage
    return el


class CoverageSelectionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="coverage-test-"))
        data = self.tmp / "data"
        write_json(data / "jurisdictions.json", {"jurisdictions": [
            jur("xx-full", 1, True),          # phase 1, full guide
            jur("xx-basic", 2, False),        # basic, election year known
            jur("xx-basic-null", 3, False),   # basic, election year unknown
            jur("xx-upgraded", 4, False),     # not phase 1, upgraded to a full guide
            jur("xx-pending", 5, False),      # no elections file
        ]})
        write_json(data / "elections" / "xx-full.json", elections("xx-full", 2027))
        write_json(data / "elections" / "xx-basic.json", elections("xx-basic", 2027, "basic"))
        write_json(data / "elections" / "xx-basic-null.json", elections("xx-basic-null", None, "basic"))
        write_json(data / "elections" / "xx-upgraded.json", elections("xx-upgraded", 2027, "full"))
        self.paths = Paths(data_in=data, i18n_in=self.tmp / "i18n", config_in=self.tmp / "config",
                           rubric=data / "rubric.json", out_root=self.tmp / "out")
        self.log = RunLog(run_id="test", dry_run=True, steps=list(pipeline.STEPS))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def select(self):
        return pipeline.select_jurisdictions(self.paths, {"lookahead_months": 18}, "2026-12-13", None, self.log)

    def test_selection(self):
        jids, _, basic = self.select()
        self.assertEqual(jids, ["xx-full", "xx-basic", "xx-upgraded"])
        self.assertEqual(basic, {"xx-basic"})
        self.assertIn("xx-basic-null", [s["item"] for s in self.log.skipped])
        self.assertNotIn("xx-pending", jids)

    def test_basic_gets_only_the_date_step(self):
        jids, _, basic = self.select()
        self.assertEqual(pipeline.steps_for("dates", jids, basic, self.log), jids)
        for step in ("candidates", "evidence", "scores", "translate"):
            self.assertEqual(pipeline.steps_for(step, jids, basic, self.log), ["xx-full", "xx-upgraded"], step)

    def test_main_passes_basic_only_to_dates(self):
        calls = {}

        def rec(name):
            return lambda ctx, jids, *a: calls.__setitem__(name, list(jids))

        fake = mock.MagicMock()
        fake.usage.as_dict.return_value = {}
        with mock.patch.object(pipeline, "make_paths", return_value=self.paths), \
                mock.patch.object(pipeline, "load_update_config", return_value={"lookahead_months": 18}), \
                mock.patch("update.llm.FixtureLLM", return_value=fake), \
                mock.patch("update.fetcher.FixtureFetcher", return_value=mock.MagicMock()), \
                mock.patch.object(pipeline, "build_pr_body", return_value="body"), \
                mock.patch.multiple(pipeline.steps, step_dates=rec("dates"), step_candidates=rec("candidates"),
                                    step_evidence=rec("evidence"), step_scores=rec("scores"),
                                    step_translate=rec("translate")):
            code = pipeline.main(["--dry-run", "--fixtures", str(self.tmp), "--out-dir", str(self.tmp / "out"),
                                  "--today", "2026-12-13"])
        self.assertEqual(code, 0)
        self.assertEqual(calls["dates"], ["xx-full", "xx-basic", "xx-upgraded"])
        for step in ("candidates", "evidence", "scores", "translate"):
            self.assertEqual(calls[step], ["xx-full", "xx-upgraded"], step)


if __name__ == "__main__":
    unittest.main()

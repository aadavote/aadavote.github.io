"""The skeleton candidates file that step_candidates creates must pass scripts/validate_data.py.

Plan section 21.2: with no known list, list_status is {"v": "none_yet", "src": [], "status": "unverified"}.
"""

import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import test_validate_data as tvd
import validate_data as vd
from update import steps
from update.common import Paths, RunLog, write_json


class CandidatesSkeletonTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="skeleton-test-"))
        self.data_in = self.tmp / "data_in"
        self.out = self.tmp / "out"
        self.files = tvd.fixture()
        # The step creates the candidates file only when none exists yet.
        del self.files["candidates/%s.json" % tvd.JID]
        del self.files["evidence/%s.json" % tvd.CID]
        del self.files["scores/%s.json" % tvd.CID]
        for rel, obj in self.files.items():
            write_json(self.data_in / rel, obj)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def make_ctx(self):
        paths = Paths(data_in=self.data_in, i18n_in=self.tmp / "i18n", config_in=self.tmp / "config",
                      rubric=self.data_in / "rubric.json", out_root=self.out)
        jur = {j["id"]: j for j in self.files["jurisdictions.json"]["jurisdictions"]}
        log = RunLog(run_id="test", dry_run=True, steps=["candidates"])
        return steps.Ctx(paths=paths, config={}, llm=None, fetcher=None, log=log, today="2026-12-13",
                         run_id="test", states=self.files["states.json"], jurisdictions=jur)

    def test_skeleton_passes_validator(self):
        ctx = self.make_ctx()
        real_apply = steps._apply_candidates

        def apply_and_keep(*args, **kwargs):
            real_apply(*args, **kwargs)
            return True  # force the write so the skeleton itself is checked

        with mock.patch.object(steps, "official_domains", return_value=["example.gov"]), \
                mock.patch.object(steps, "_search_then_extract",
                                  return_value=({"list_status": "none_yet", "candidates": []}, None)), \
                mock.patch.object(steps, "_apply_candidates", side_effect=apply_and_keep):
            steps.step_candidates(ctx, [tvd.JID])

        written = self.out / "candidates" / ("%s.json" % tvd.JID)
        self.assertTrue(written.exists(), ctx.log.skipped or ctx.log.errors)
        skeleton = json.loads(written.read_text(encoding="utf-8"))
        self.assertEqual(skeleton["list_status"], {"v": "none_yet", "src": [], "status": "unverified"})
        self.assertEqual(skeleton["candidates"], [])

        (self.data_in / "candidates").mkdir(parents=True, exist_ok=True)
        shutil.copy(written, self.data_in / "candidates" / written.name)
        buf = io.StringIO()
        code = vd.run(str(self.data_in), vd.KINDS, None, True, out=buf)
        self.assertEqual(code, 0, buf.getvalue())


if __name__ == "__main__":
    unittest.main()

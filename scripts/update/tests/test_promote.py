"""The promote step and city records in the monthly pipeline (plan-round3 sections 2.3, 2.7 and 3.4)."""

import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from update import pipeline, scoring, steps
from update.common import REPO_ROOT, STEPS, Paths, RunLog, write_json
from update.prbody import build_pr_body


def sv(v, src=("s1",), status="verified"):
    return {"v": v, "src": list(src) if status != "unverified" else [], "status": status}


SOURCES = [
    {"id": "s1", "url": "https://results.example.gov/2026", "title": "Certified results", "publisher": "Example Elections",
     "tier": "official", "retrieved": "2026-12-01", "archived_url": None},
    {"id": "s2", "url": "https://laws.example.gov/terms", "title": "Terms of office", "publisher": "Example Legislature",
     "tier": "official", "retrieved": "2026-12-01", "archived_url": None},
]


def elections(jid, takes_office, coverage=None, name_status="verified", cycle=2030):
    el = {"schema_version": 1, "jurisdiction_id": jid,
          "office": {},
          "incumbent": {"name": sv("Pat Former"), "since": sv("2022-12-05"), "how": sv("elected")},
          "incumbent_elect": {"name": sv("Lee Newcomer", status=name_status), "takes_office": takes_office,
                              "contest_id": f"{jid}-2026-general"},
          "next_election": {"cycle": sv(cycle), "contests": [], "key_dates": []},
          "history": [], "sources": [dict(s) for s in SOURCES], "last_reviewed": "2026-12-01"}
    if coverage:
        el["coverage"] = coverage
    return el


def jur(jid, rank, **extra):
    j = {"id": jid, "state": "XX", "name_en": jid, "display_name_en": jid, "office_title_code": "district_attorney",
         "priority": {"tier": 1, "rank": rank, "phase1": True, "research_pkg": "west"}}
    j.update(extra)
    return j


def city(jid, rank):
    """A city record as in plan-round3 2.3: tier null, phase1 false."""
    return jur(jid, rank, unit_type="city", office_title_code="city_attorney", case_scope="misdemeanor_only",
               parent_id="xx-county", priority={"tier": None, "rank": rank, "phase1": False, "research_pkg": None})


class PromoteTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="promote-test-"))
        self.data = self.tmp / "data"
        write_json(self.data / "jurisdictions.json", {"jurisdictions": [
            jur("xx-county", 1), jur("xx-due", 2), jur("xx-future", 3),
            city("xx-harbor-city", 4), jur("xx-nodate", 5), jur("xx-noname", 6)]})
        write_json(self.data / "elections" / "xx-due.json", elections("xx-due", sv("2026-12-07", ("s2",))))
        write_json(self.data / "elections" / "xx-future.json", elections("xx-future", sv("2027-01-04", ("s2",))))
        # A basic-coverage city file whose election year is beyond the lookahead window still takes part.
        write_json(self.data / "elections" / "xx-harbor-city.json",
                   elections("xx-harbor-city", sv("2026-12-14", ("s2",)), coverage="basic", cycle=2034))
        write_json(self.data / "elections" / "xx-nodate.json", elections("xx-nodate", sv(None, status="unverified")))
        write_json(self.data / "elections" / "xx-noname.json",
                   elections("xx-noname", sv("2026-12-01", ("s2",)), name_status="secondary"))
        self.out = self.tmp / "out"
        self.paths = Paths(data_in=self.data, i18n_in=self.tmp / "i18n", config_in=self.tmp / "config",
                           rubric=REPO_ROOT / "data" / "rubric.json", out_root=self.out)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def ctx(self, today="2026-12-14"):
        jurs = {j["id"]: j for j in json.loads((self.data / "jurisdictions.json").read_text(encoding="utf-8"))["jurisdictions"]}
        log = RunLog(run_id="2026-12", dry_run=True, steps=["promote"])
        return steps.Ctx(paths=self.paths, config={}, llm=None, fetcher=None, log=log, today=today, run_id="2026-12",
                         states={}, jurisdictions=jurs)

    def written(self, jid):
        p = self.out / "elections" / f"{jid}.json"
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    def test_promotes_when_the_term_has_started(self):
        ctx = self.ctx()
        steps.step_promote(ctx)
        el = self.written("xx-due")
        self.assertNotIn("incumbent_elect", el)
        self.assertEqual(el["incumbent"], {"name": sv("Lee Newcomer"), "since": sv("2026-12-07", ("s2",)),
                                           "how": sv("elected")})
        self.assertEqual(el["last_reviewed"], "2026-12-14")
        self.assertEqual(list(el)[:4], ["schema_version", "jurisdiction_id", "office", "incumbent"], "key order kept")
        change = [c for c in ctx.log.officeholder_changes if c["jurisdiction"] == "xx-due"][0]
        self.assertEqual((change["old"], change["new"], change["since"]), ("Pat Former", "Lee Newcomer", "2026-12-07"))
        self.assertEqual(change["urls"], ["https://results.example.gov/2026", "https://laws.example.gov/terms"])

    def test_start_date_is_inclusive_and_coverage_or_cycle_do_not_matter(self):
        ctx = self.ctx("2026-12-14")
        steps.step_promote(ctx)
        el = self.written("xx-harbor-city")
        self.assertEqual(el["incumbent"]["since"]["v"], "2026-12-14")
        self.assertEqual(el["coverage"], "basic")
        self.assertIn("City Attorney", [c for c in ctx.log.officeholder_changes if c["jurisdiction"] == "xx-harbor-city"][0]["office"])

    def test_future_start_is_left_alone(self):
        ctx = self.ctx()
        steps.step_promote(ctx)
        self.assertIsNone(self.written("xx-future"))
        ctx = self.ctx("2027-01-04")
        steps.step_promote(ctx)
        self.assertEqual(self.written("xx-future")["incumbent"]["name"]["v"], "Lee Newcomer")

    def test_unverified_start_or_name_is_not_promoted(self):
        ctx = self.ctx()
        steps.step_promote(ctx)
        self.assertIsNone(self.written("xx-nodate"))
        self.assertIsNone(self.written("xx-noname"))
        self.assertIn("promote xx-nodate", [s["item"] for s in ctx.log.skipped])
        self.assertIn("incumbent_elect xx-noname", [m["item"] for m in ctx.log.manual_checks])

    def test_ids_filter(self):
        ctx = self.ctx()
        steps.step_promote(ctx, ["xx-harbor-city"])
        self.assertIsNone(self.written("xx-due"))
        self.assertIsNotNone(self.written("xx-harbor-city"))

    def test_pr_body_section(self):
        ctx = self.ctx()
        steps.step_promote(ctx)
        body = build_pr_body(ctx.log, {})
        self.assertIn("### Officeholder changes", body)
        self.assertIn("| Officeholder changes | 2 |", body)
        self.assertIn("confirm that the new officeholder has taken office", body)
        self.assertIn("`Pat Former` | `Lee Newcomer` | `2026-12-07` | <https://results.example.gov/2026>", body)
        empty = build_pr_body(RunLog(run_id="x", dry_run=True, steps=[]), {})
        self.assertNotIn("### Officeholder changes", empty)

    def test_only_promote_runs_no_model_step(self):
        self.assertEqual(STEPS[0], "promote")
        args = pipeline.parse_args(["--dry-run", "--out-dir", str(self.out), "--only", "promote"])
        self.assertEqual(args.only, "promote")
        calls = []
        fake = mock.MagicMock()
        fake.usage.as_dict.return_value = {}
        rec = lambda name: (lambda *a, **k: calls.append(name))  # noqa: E731
        with mock.patch.object(pipeline, "make_paths", return_value=self.paths), \
                mock.patch.object(pipeline, "load_update_config", return_value={"lookahead_months": 18}), \
                mock.patch("update.llm.FixtureLLM", return_value=fake), \
                mock.patch("update.fetcher.FixtureFetcher", return_value=mock.MagicMock()), \
                mock.patch.multiple(pipeline.steps, step_dates=rec("dates"), step_candidates=rec("candidates"),
                                    step_evidence=rec("evidence"), step_scores=rec("scores"),
                                    step_translate=rec("translate")):
            code = pipeline.main(["--dry-run", "--fixtures", str(self.tmp), "--out-dir", str(self.out),
                                  "--only", "promote", "--today", "2026-12-14"])
        self.assertEqual(code, 0)
        self.assertEqual(calls, [])
        self.assertEqual(self.written("xx-due")["incumbent"]["name"]["v"], "Lee Newcomer")
        summary = json.loads((self.out / "run_summary.json").read_text(encoding="utf-8"))
        self.assertEqual(summary["counts"]["officeholder_changes"], 2)

    def test_only_promote_needs_no_model_client(self):
        # A real (non-fixture) run of promote alone, as docs/operations.md
        # describes for a manual promotion: no anthropic package, no API key.
        with mock.patch.object(pipeline, "make_paths", return_value=self.paths), \
                mock.patch.object(pipeline, "load_update_config", return_value={"lookahead_months": 18}), \
                mock.patch("update.llm.AnthropicLLM", side_effect=AssertionError("model client created")), \
                mock.patch("update.fetcher.Fetcher", side_effect=AssertionError("fetcher created")):
            code = pipeline.main(["--dry-run", "--out-dir", str(self.out), "--only", "promote", "--today", "2026-12-14"])
        self.assertEqual(code, 0)
        self.assertEqual(self.written("xx-due")["incumbent"]["name"]["v"], "Lee Newcomer")
        self.assertIn("### Officeholder changes", (self.out / "pr_body.md").read_text(encoding="utf-8"))


class CityPipelineTest(unittest.TestCase):
    """City records (phase1 false, tier null) are selected by coverage level like any other record."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="city-pipeline-"))
        data = self.tmp / "data"
        write_json(data / "jurisdictions.json", {"jurisdictions": [
            jur("xx-county", 1),
            city("xx-full-city", 2),
            city("xx-basic-city", 3),
            city("xx-pending-city", 4),
        ]})
        for jid, cov in (("xx-county", None), ("xx-full-city", None), ("xx-basic-city", "basic")):
            el = elections(jid, sv("2027-01-04", ("s2",)), coverage=cov, cycle=2027)
            del el["incumbent_elect"]
            write_json(data / "elections" / f"{jid}.json", el)
        self.paths = Paths(data_in=data, i18n_in=self.tmp / "i18n", config_in=self.tmp / "config",
                           rubric=REPO_ROOT / "data" / "rubric.json", out_root=self.tmp / "out")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_selection_and_steps(self):
        log = RunLog(run_id="t", dry_run=True, steps=list(STEPS))
        jids, jurs, basic = pipeline.select_jurisdictions(self.paths, {"lookahead_months": 18}, "2026-12-14", None, log)
        self.assertEqual(jids, ["xx-county", "xx-full-city", "xx-basic-city"])
        self.assertEqual(basic, {"xx-basic-city"})
        self.assertNotIn("xx-pending-city", jids)
        self.assertEqual(pipeline.steps_for("dates", jids, basic, log), jids)
        self.assertEqual(pipeline.steps_for("scores", jids, basic, log), ["xx-county", "xx-full-city"])

    def test_labels_for_prompts(self):
        jurs = {j["id"]: j for j in json.loads((self.paths.data_in / "jurisdictions.json").read_text(encoding="utf-8"))["jurisdictions"]}
        ctx = steps.Ctx(paths=self.paths, config={}, llm=None, fetcher=None, log=None, today="2026-12-14",
                        run_id="t", states={}, jurisdictions=jurs)
        self.assertEqual(steps.office_title(ctx, "xx-full-city"), "City Attorney")


class CaseScopeTest(unittest.TestCase):
    """plan-round3 2.7: one definition of the dimensions that do not apply, shared with the site."""

    def setUp(self):
        self.rubric = json.loads((REPO_ROOT / "data" / "rubric.json").read_text(encoding="utf-8"))

    def test_shared_table(self):
        table = json.loads((REPO_ROOT / "src" / "case-scope.json").read_text(encoding="utf-8"))
        self.assertEqual(scoring.load_case_scope(), table)
        codes = {d["code"] for d in self.rubric["dimensions"]}
        for scope, dims in table["not_applicable"].items():
            self.assertTrue(set(dims) <= codes, scope)
        self.assertEqual(scoring.scope_not_applicable({"case_scope": "misdemeanor_only"}), {"death_penalty", "juvenile"})
        self.assertEqual(scoring.scope_not_applicable({}), set())
        self.assertEqual(scoring.case_scope_of(None), "felony_and_misdemeanor")

    def ctx(self, jurisdictions, config=None):
        return steps.Ctx(paths=None, config=config or {}, llm=None, fetcher=None, log=None, today="2026-12-14",
                         run_id="t", states={}, jurisdictions=jurisdictions)

    def test_not_applicable_dims_for_a_city(self):
        ctx = self.ctx({"xx-city": {"state": "XX", "case_scope": "misdemeanor_only"}, "xx-county": {"state": "XX"}})
        na = steps.not_applicable_dims(ctx, "xx-city", self.rubric)
        self.assertEqual(set(na), {"death_penalty", "juvenile"})
        self.assertEqual(na["juvenile"], scoring.NA_SCOPE)
        self.assertEqual(steps.not_applicable_dims(ctx, "xx-county", self.rubric), {})
        # The state rule still applies, and the scope rule names its own reason.
        ctx = self.ctx(ctx.jurisdictions, {"death_penalty_states": ["YY"]})
        self.assertEqual(set(steps.not_applicable_dims(ctx, "xx-county", self.rubric)), {"death_penalty"})
        self.assertEqual(steps.not_applicable_dims(ctx, "xx-city", self.rubric)["death_penalty"], scoring.NA_SCOPE)

    def test_scope_dims_are_not_scored_or_counted(self):
        items = [{"id": f"e{i}", "dimension": d, "type": "A", "url": f"https://x.example.org/{i}", "quote_check": "passed"}
                 for i, d in enumerate(["bail", "diversion", "low_level", "juvenile", "death_penalty"])]
        passes = {"dimensions": [{"code": d, "score": 3, "evidence_ids": [f"e{i}"], "conflict": False, "rationale_en": "r"}
                                 for i, d in enumerate(["bail", "diversion", "low_level", "juvenile", "death_penalty"])]}
        na = {"juvenile": scoring.NA_SCOPE, "death_penalty": scoring.NA_SCOPE}
        combined = scoring.combine_passes(passes, passes, self.rubric, items, na)
        for code in na:
            self.assertEqual(combined["dimensions"][code]["score"], None)
            self.assertTrue(combined["dimensions"][code]["na"])
            self.assertEqual(combined["dimensions"][code]["rationale_en"], scoring.NA_SCOPE)
        comp = scoring.composite(combined["dimensions"], self.rubric, combined["diagnostics"])
        composite_codes = {d["code"] for d in self.rubric["dimensions"] if d["group"] == "composite"}
        scored = [c for c in composite_codes if combined["dimensions"][c].get("score") is not None]
        self.assertEqual(comp["n_dims"], len(scored))
        self.assertNotIn("juvenile", scored)


if __name__ == "__main__":
    unittest.main()

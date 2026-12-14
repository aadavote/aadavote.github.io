import json
import tempfile
import unittest
from pathlib import Path

from update import scoring, steps
from update.common import REPO_ROOT, Paths, RunLog, load_update_config, write_json
from update.llm import FixtureLLM

RUBRIC = json.loads((REPO_ROOT / "data" / "rubric.json").read_text(encoding="utf-8"))


def item(i, dim, typ, url="https://a.example.org/x", check="passed"):
    return {"id": f"e{i}", "dimension": dim, "type": typ, "url": url, "quote": f"q{i}", "summary_en": f"s{i}",
            "quote_check": check}


def pass_data(scores, conflicts=()):
    return {"dimensions": [{"code": c, "score": s, "evidence_ids": [], "conflict": c in conflicts, "rationale_en": "r"}
                           for c, s in scores.items()], "summary_en": "x"}


class GateTests(unittest.TestCase):
    def test_ab_or_two_c_from_different_sources(self):
        self.assertTrue(scoring.dimension_gate([item(1, "bail", "A")], "bail")["eligible"])
        self.assertTrue(scoring.dimension_gate([item(1, "bail", "B")], "bail")["eligible"])
        self.assertFalse(scoring.dimension_gate([item(1, "bail", "C")], "bail")["eligible"])
        same_host = [item(1, "bail", "C", "https://news.example.com/a"), item(2, "bail", "C", "https://news.example.com/b")]
        self.assertFalse(scoring.dimension_gate(same_host, "bail")["eligible"])
        two_hosts = [item(1, "bail", "C", "https://news.example.com/a"), item(2, "bail", "C", "https://tv.example.net/b")]
        self.assertTrue(scoring.dimension_gate(two_hosts, "bail")["eligible"])

    def test_scoring_evidence_excludes_failed_and_type_d(self):
        items = [item(1, "bail", "A"), item(2, "bail", "B", check="failed"), item(3, "bail", "D"),
                 item(4, "bail", "C", check="not_run")]
        self.assertEqual([i["id"] for i in scoring.scoring_evidence(items)], ["e1"])


class CombineAndCompositeTests(unittest.TestCase):
    def combine(self, p1, p2, items, na=()):
        return scoring.combine_passes(pass_data(p1), pass_data(p2), RUBRIC, items, set(na))

    def test_gate_overrides_model_score(self):
        items = [item(1, "bail", "C")]
        out = self.combine({"bail": 2}, {"bail": 2}, items)
        self.assertIsNone(out["dimensions"]["bail"]["score"])

    def test_agreeing_passes_high_confidence_and_composite(self):
        items = [item(i, d, "A") for i, d in enumerate(["bail", "diversion", "low_level", "enhancements"], 1)]
        scores = {"bail": 2, "diversion": 3, "low_level": 3, "enhancements": 4}
        out = self.combine(scores, scores, items)
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual(comp, {"value": 3.0, "min": 2, "max": 4, "n_dims": 4, "confidence": "high"})
        self.assertEqual(out["dimensions"]["bail"]["confidence"], "high")

    def test_wide_split_gives_low_confidence(self):
        items = [item(i, d, "B") for i, d in enumerate(["bail", "diversion", "low_level", "enhancements"], 1)]
        out = self.combine({"bail": 1, "diversion": 3, "low_level": 3, "enhancements": 3},
                           {"bail": 3, "diversion": 3, "low_level": 3, "enhancements": 3}, items)
        self.assertEqual(out["dimensions"]["bail"]["score"], 2)
        self.assertEqual(out["dimensions"]["bail"]["confidence"], "low")
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual(comp["confidence"], "low")

    def test_split_on_standalone_dimension_also_lowers_composite_confidence(self):
        items = [item(i, d, "A") for i, d in enumerate(["bail", "diversion", "low_level", "enhancements", "hate_crimes"], 1)]
        base = {"bail": 2, "diversion": 2, "low_level": 2, "enhancements": 2}
        out = self.combine({**base, "hate_crimes": 1}, {**base, "hate_crimes": 5}, items)
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual(comp["confidence"], "low")

    def test_exactly_three_dimensions_is_low(self):
        items = [item(i, d, "A") for i, d in enumerate(["bail", "diversion", "low_level"], 1)]
        s = {"bail": 2, "diversion": 3, "low_level": 3}
        out = self.combine(s, s, items)
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual((comp["value"], comp["n_dims"], comp["confidence"]), (2.7, 3, "low"))

    def test_only_c_evidence_or_conflict_is_medium(self):
        items = [item(1, "bail", "C", "https://a.example.com/1"), item(2, "bail", "C", "https://b.example.com/2")]
        items += [item(i, d, "A") for i, d in enumerate(["diversion", "low_level", "enhancements"], 3)]
        s = {"bail": 2, "diversion": 3, "low_level": 3, "enhancements": 3}
        out = self.combine(s, s, items)
        self.assertEqual(out["dimensions"]["bail"]["confidence"], "medium")
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual(comp["confidence"], "medium")  # only three dimensions have A/B evidence
        items2 = [item(i, d, "A") for i, d in enumerate(["bail", "diversion", "low_level", "enhancements"], 1)]
        out2 = scoring.combine_passes(pass_data(s, conflicts=("bail",)), pass_data(s), RUBRIC, items2, set())
        comp2 = scoring.composite(out2["dimensions"], RUBRIC, out2["diagnostics"])
        self.assertEqual(out2["dimensions"]["bail"]["confidence"], "medium")
        self.assertEqual(comp2["confidence"], "medium")

    def test_insufficient_information(self):
        items = [item(1, "bail", "A"), item(2, "diversion", "A")]
        out = self.combine({"bail": 2, "diversion": 2}, {"bail": 2, "diversion": 2}, items)
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual(comp, {"value": None, "min": None, "max": None, "n_dims": 2, "confidence": None})

    def test_standalone_not_in_composite_and_na(self):
        items = [item(i, d, "A") for i, d in enumerate(["bail", "diversion", "low_level", "death_penalty", "hate_crimes"], 1)]
        s = {"bail": 1, "diversion": 1, "low_level": 1, "death_penalty": 1, "hate_crimes": 5}
        out = self.combine(s, s, items, na=("death_penalty",))
        self.assertTrue(out["dimensions"]["death_penalty"]["na"])
        comp = scoring.composite(out["dimensions"], RUBRIC, out["diagnostics"])
        self.assertEqual((comp["value"], comp["n_dims"]), (1.0, 3))

    def test_rounding_toward_middle(self):
        self.assertEqual(scoring._round_toward_middle(2.5), 3)
        self.assertEqual(scoring._round_toward_middle(3.5), 3)
        self.assertEqual(scoring._round_toward_middle(1.5), 2)
        self.assertEqual(scoring._round_toward_middle(4.5), 4)


class DraftOnlyTests(unittest.TestCase):
    def test_build_draft_is_always_draft(self):
        items = [item(1, "bail", "A")]
        combined = scoring.combine_passes(pass_data({"bail": 2}), pass_data({"bail": 2}), RUBRIC, items, set())
        previous = {"status": "reviewed", "reviewed": {"by": "maintainer", "date": "2026-01-01"},
                    "composite": {"value": 2.0}, "rubric_version": 1, "history": []}
        rec = scoring.build_draft(candidate_id="xx-example-2027-doe-jane", rubric=RUBRIC, combined=combined,
                                  summary_en="s", date="2026-12-13", model="m", run_id="2026-12", ev_hash="h",
                                  previous=previous)
        self.assertEqual(rec["status"], "draft")
        self.assertIsNone(rec["reviewed"])
        self.assertEqual(rec["drafted"]["replaces_reviewed"]["date"], "2026-01-01")
        self.assertEqual(rec["history"], [])


class ScoringStepMaskingTests(unittest.TestCase):
    """The scoring call gets only passed evidence, with names and parties masked, and no tools."""

    def test_scoring_input_is_masked_and_tool_free(self):
        fixtures = REPO_ROOT / "scripts" / "update" / "fixtures"
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            write_json(out / "evidence" / "xx-example-2027-doe-jane.json", {
                "schema_version": 1, "candidate_id": "xx-example-2027-doe-jane", "items": [
                    {"id": "e1", "dimension": "bail", "type": "A", "summary_en": "Jane Doe, a Democrat, ended cash bail.",
                     "quote": "Doe ended cash bail", "url": "https://janedoe.example.org/p", "quote_check": "passed"},
                    {"id": "e2", "dimension": "bail", "type": "B", "summary_en": "Raw page text should not appear.",
                     "quote": "SECRET FAILED QUOTE", "url": "https://janedoe.example.org/q", "quote_check": "failed"}]})
            paths = Paths(data_in=fixtures / "data", i18n_in=fixtures / "i18n", config_in=fixtures / "config",
                          rubric=REPO_ROOT / "data" / "rubric.json", out_root=out, fixtures=fixtures)
            llm = FixtureLLM(fixtures, load_update_config())
            log = RunLog(run_id="2026-12", dry_run=True, steps=["scores"])
            jurs = {"xx-example": {"id": "xx-example", "state": "XX"}}
            ctx = steps.Ctx(paths=paths, config=load_update_config(), llm=llm, fetcher=None, log=log,
                            today="2026-12-13", run_id="2026-12", states={}, jurisdictions=jurs)
            steps.step_scores(ctx, ["xx-example"], None)
            score_calls = [c for c in llm.calls if c["purpose"].startswith("scores.")]
            self.assertEqual(len(score_calls), 2)
            for call in score_calls:
                self.assertIsNone(call["tools"])
                for word in ("Jane", "Doe", "Democrat", "SECRET FAILED QUOTE", "janedoe.example.org", "https://"):
                    self.assertNotIn(word, call["user"])
                self.assertIn("Candidate X", call["user"])
            rec = json.loads((out / "scores" / "xx-example-2027-doe-jane.json").read_text(encoding="utf-8"))
            self.assertEqual(rec["status"], "draft")


if __name__ == "__main__":
    unittest.main()

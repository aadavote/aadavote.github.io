"""Unit tests for scripts/validate_data.py.

Run: python -m unittest discover -s scripts -p "test_*.py"
"""

import copy
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import validate_data as vd  # noqa: E402

JID = "xx-example"
CID = JID + "-2028-doe-jane"


def src(sid, tier="official"):
    return {"id": sid, "url": "https://example.gov/" + sid, "title": "Title " + sid,
            "publisher": "Example Publisher", "tier": tier, "retrieved": "2026-12-13",
            "archived_url": None}


def sv(v, sids=("s1",), status="verified"):
    return {"v": v, "src": list(sids), "status": status}


def unv():
    return {"v": None, "src": [], "status": "unverified"}


def fixture():
    jur = {
        "schema_version": 1,
        "acs": {"dataset": "acs5", "vintage": 2024, "period": "2020-2024",
                "retrieved": "2026-12-13",
                "source_url": "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/",
                "tables": ["B01003", "B02001", "B02011", "B05003", "B05003D"]},
        "jurisdictions": [{
            "id": JID, "state": "XX", "name_en": "Example County",
            "display_name_en": "Example County", "office_title_code": "district_attorney",
            "unit_type": "county", "district_name_en": None,
            "counties": [{"fips": "99001", "name_en": "Example County"}],
            "structure": sv("single_county"), "tz": "America/Los_Angeles",
            "inclusion": {"rule": "jurisdiction_share", "qualifying_places": 1},
            "priority": {"tier": 1, "rank": 1, "phase1": True, "research_pkg": "west"},
            "census": {"total_pop": 1000000, "asian_alone": 250000, "asian_alone_share": 0.25,
                       "asian_aoic": 280000, "asian_aoic_share": 0.28, "cvap_total": 650000,
                       "asian_cvap": 140000, "asian_cvap_moe": 2500, "asian_cvap_share": 0.2154},
            "major_city": {"geoid": "9912345", "name_en": "Example City",
                           "pop_total": 400000, "pop_in_jurisdiction": 400000},
            "places": [{"geoid": "9912345", "name_en": "Example City",
                        "pop_in_jurisdiction": 400000, "asian_alone_share": 0.31}],
            "sources": [src("s1")],
        }],
    }
    states = {"schema_version": 1, "states": {"XX": {
        "name_en": "Example State", "elects_local_prosecutor": True,
        "office_title_code": "district_attorney",
        "term_years": sv(4), "partisan": sv(True),
        "election_system": sv("partisan_primary_general"), "primary_access": sv("closed"),
        "cycle_note_code": "presidential_years",
        "state_election_office": {"name_en": "Example SOS", "url": sv("https://sos.example.gov")},
        "links": {"register": sv("https://sos.example.gov/register"),
                  "check_registration": unv(), "polling_place_lookup": unv()},
        "sources": [src("s1")]}}}
    excluded = {"schema_version": 1, "states": [{
        "state": "NJ", "reason_code": "appointed_by_governor", "source": src("s1"),
        "qualifying_counties": [{"fips": "34023", "name_en": "Middlesex County",
                                 "asian_alone_share": 0.255}]}],
        "jurisdictions": [{
            "id": "xx-appointed", "state": "XX", "name_en": "Appointed County",
            "reason_code": "appointed_by_mayor", "source": src("s1"),
            "census": {"total_pop": 160000, "asian_alone_share": 0.28, "asian_cvap": 32000}}]}
    elections = {
        "schema_version": 1, "jurisdiction_id": JID,
        "office": {"term_years": sv(4), "partisan": sv(False),
                   "election_system": sv("nonpartisan_majority_primary"),
                   "primary_access": sv("nonpartisan"), "term_limit_code": sv("none")},
        "incumbent": {"name": sv("Jane Doe"), "since": sv("2023-01-02"), "how": sv("elected")},
        "next_election": {
            "cycle": {"v": 2028, "src": [], "status": "unverified"},
            "contests": [
                {"contest_id": JID + "-2028-primary", "type": "primary", "party": None,
                 "date": unv()},
                {"contest_id": JID + "-2028-general", "type": "general", "party": None,
                 "date": unv(), "conditional": True}],
            "key_dates": [
                {"id": JID + "-2028-primary-registration_deadline",
                 "contest_id": JID + "-2028-primary", "kind": "registration_deadline",
                 "date": unv(), "time_local": None, "note_code": None, "rev": 0}]},
        "history": [{"cycle": 2024, "kind": "regular", "contests": [{
            "contest_id": JID + "-2024-primary", "type": "primary", "party": None,
            "date": sv("2024-03-05"), "system": "majority",
            "candidates": [
                {"name": "Jane Doe", "party": None, "incumbent": True, "winner": True,
                 "votes": sv(81234)},
                {"name": "John Roe", "party": None, "incumbent": False, "winner": False,
                 "votes": sv(70111)}],
            "total_votes": sv(151345), "ballots_cast": sv(180002),
            "registered_voters": sv(520000),
            "uncontested": False, "rcv_final_round": False, "decided_office": True}]}],
        "sources": [src("s1")], "last_reviewed": "2026-12-13"}
    voting = {
        "schema_version": 1, "jurisdiction_id": JID,
        "election_office": {"name_en": "Example Registrar", "url": sv("https://vote.example.gov"),
                            "phone": sv("+1-555-555-0100")},
        "links": {k: sv("https://vote.example.gov/" + k) for k in vd.VOTING_LINKS},
        "methods": {"mail": sv("all_mail"), "early_in_person": sv(True),
                    "election_day_in_person": sv(True), "drop_boxes": sv(True),
                    "online_registration": sv(True), "same_day_registration": sv(True),
                    "id_rule_code": sv("no_id_most_voters")},
        "official_languages": sv(["es", "zh", "vi"]),
        "sources": [src("s1")], "last_reviewed": "2026-12-13"}
    voting["links"]["early_voting"] = unv()
    candidates = {
        "schema_version": 1, "jurisdiction_id": JID, "cycle": 2028,
        "list_status": sv("preliminary", status="secondary"),
        "candidates": [{
            "id": CID, "name": "Jane Doe", "ballot_order": None, "party": unv(),
            "incumbent": True, "status": sv("declared", status="secondary"),
            "contest_ids": [JID + "-2028-primary"],
            "campaign_url": unv(), "official_url": sv("https://example.gov/da")}],
        "sources": [src("s1")], "last_reviewed": "2026-12-13"}
    evidence = {"schema_version": 1, "candidate_id": CID, "items": [{
        "id": "e1", "dimension": "bail", "type": "A",
        "summary_en": "Office policy memo on bail.",
        "quote": "prosecutors shall not request monetary bail for misdemeanor offenses",
        "url": "https://example.gov/memo", "publisher": "Example County DA",
        "published": "2025-03-01", "retrieved": "2026-12-13", "quote_check": "passed",
        "added_by": "research"}]}
    scores = {"schema_version": 1, "candidate_id": CID, "rubric_version": 1, "status": "draft",
              "drafted": {"date": "2027-01-03", "model": "claude-opus-5-5", "run_id": "2027-01"},
              "reviewed": None,
              "dimensions": {"bail": {"score": 2, "confidence": "medium", "evidence_ids": ["e1"],
                                      "rationale_en": "Written policy (e1)."}},
              "composite": {"value": None, "min": None, "max": None, "n_dims": 1,
                            "confidence": None},
              "summary": {"en": "Short neutral description."}, "history": []}
    rubric = {"schema_version": 1, "rubric_version": 1,
              "scale": {"min": 1, "max": 5, "label_min_en": "More lenient approach",
                        "label_max_en": "Stricter approach"},
              "dimensions": [{"code": "bail", "group": "composite", "applies": "all",
                              "name_en": "Pretrial release", "question_en": "Q?",
                              "anchors_en": {str(i): "a" for i in range(1, 6)}}],
              "evidence_rules_en": ["r"],
              "confidence_rules_en": {"high": "h", "medium": "m", "low": "l"}}
    return {"jurisdictions.json": jur, "states.json": states, "excluded.json": excluded,
            "rubric.json": rubric, "elections/%s.json" % JID: elections,
            "voting/%s.json" % JID: voting, "candidates/%s.json" % JID: candidates,
            "evidence/%s.json" % CID: evidence, "scores/%s.json" % CID: scores}


class ValidatorHarness(unittest.TestCase):
    """Writes the fixture to a temporary data directory and runs the validator on it."""

    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="validate-test-")
        self.files = fixture()

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def write(self, files=None):
        for name, obj in (files or self.files).items():
            path = os.path.join(self.dir, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                json.dump(obj, fh, indent=2)

    def run_validator(self, kinds=None, strict=False, ids=None):
        self.write()
        buf = io.StringIO()
        code = vd.run(self.dir, kinds or vd.KINDS, ids, strict, out=buf)
        return code, buf.getvalue()

    def assertRejects(self, needle, **kw):
        code, out = self.run_validator(**kw)
        self.assertEqual(code, 1, out)
        self.assertIn(needle, out)


class ValidatorTest(ValidatorHarness):
    # --- valid fixtures ---
    def test_valid_fixture_passes(self):
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_main_cli_exit_codes(self):
        self.write()
        self.assertEqual(vd.main(["--data", self.dir, "--only", "jurisdictions,states"]), 0)
        self.assertEqual(vd.main(["--data", self.dir, "--only", "bogus"]), 1)

    def test_missing_optional_dirs_ok(self):
        del self.files["evidence/%s.json" % CID]
        del self.files["scores/%s.json" % CID]
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    # --- required rejections ---
    def test_verified_value_without_source(self):
        self.files["states.json"]["states"]["XX"]["term_years"] = {"v": 4, "src": [], "status": "verified"}
        self.assertRejects("needs at least one source", kinds=["states"])

    def test_unverified_value_with_date(self):
        el = self.files["elections/%s.json" % JID]
        el["next_election"]["contests"][0]["date"] = {"v": "2028-03-07", "src": [], "status": "unverified"}
        self.assertRejects("unverified value must be null", kinds=["elections"])

    def test_cycle_exception_allows_unverified_year(self):
        code, out = self.run_validator(kinds=["elections"])
        self.assertEqual(code, 0, out)

    def test_dangling_src(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["structure"]["src"] = ["s9"]
        self.assertRejects("dangling source reference 's9'", kinds=["jurisdictions"])

    def test_votes_exceed_ballots(self):
        c = self.files["elections/%s.json" % JID]["history"][0]["contests"][0]
        c["ballots_cast"] = sv(150000)
        self.assertRejects("exceed ballots_cast", kinds=["elections"])

    def test_candidate_votes_exceed_total(self):
        c = self.files["elections/%s.json" % JID]["history"][0]["contests"][0]
        c["total_votes"] = sv(100000)
        self.assertRejects("exceed total_votes", kinds=["elections"])

    def test_malformed_jurisdiction_id(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["id"] = "Example_County"
        self.assertRejects("malformed jurisdiction id", kinds=["jurisdictions"])

    def test_malformed_contest_id(self):
        el = self.files["elections/%s.json" % JID]
        el["next_election"]["contests"][0]["contest_id"] = JID + "-28-primary"
        self.assertRejects("malformed contest_id", kinds=["elections"])

    def test_malformed_candidate_id(self):
        self.files["candidates/%s.json" % JID]["candidates"][0]["id"] = "Jane Doe"
        self.assertRejects("malformed candidate id", kinds=["candidates"])

    def test_long_quote(self):
        item = self.files["evidence/%s.json" % CID]["items"][0]
        item["quote"] = " ".join(["word"] * 26)
        self.assertRejects("quote has 26 words", kinds=["evidence"])

    def test_quote_of_25_words_ok(self):
        item = self.files["evidence/%s.json" % CID]["items"][0]
        item["quote"] = " ".join(["word"] * 25)
        code, out = self.run_validator(kinds=["evidence"])
        self.assertEqual(code, 0, out)

    # --- further checks ---
    def test_ballots_cast_optional(self):
        c = self.files["elections/%s.json" % JID]["history"][0]["contests"][0]
        del c["ballots_cast"]
        del c["registered_voters"]
        code, out = self.run_validator(kinds=["elections"])
        self.assertEqual(code, 0, out)

    def test_two_winners(self):
        c = self.files["elections/%s.json" % JID]["history"][0]["contests"][0]
        c["candidates"][1]["winner"] = True
        self.assertRejects("exactly one candidate must have winner", kinds=["elections"])

    def test_key_date_id_must_match(self):
        el = self.files["elections/%s.json" % JID]
        el["next_election"]["key_dates"][0]["id"] = JID + "-2028-primary-deadline"
        self.assertRejects("must equal <contest_id>-<kind>", kinds=["elections"])

    def test_key_date_unknown_contest(self):
        el = self.files["elections/%s.json" % JID]
        kd = el["next_election"]["key_dates"][0]
        kd["contest_id"] = JID + "-2028-primary_runoff"
        kd["id"] = kd["contest_id"] + "-registration_deadline"
        self.assertRejects("unknown contest_id", kinds=["elections"])

    def test_bad_retrieved_date(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["sources"][0]["retrieved"] = "12/13/2026"
        self.assertRejects("retrieved must be a date", kinds=["jurisdictions"])

    def test_unknown_jurisdiction_reference(self):
        self.files["voting/%s.json" % JID]["jurisdiction_id"] = "xx-other"
        self.assertRejects("does not match the file name", kinds=["voting"])

    def test_candidate_contest_reference(self):
        self.files["candidates/%s.json" % JID]["candidates"][0]["contest_ids"] = [JID + "-2028-general_runoff"]
        self.assertRejects("not in elections file", kinds=["candidates"])

    def test_evidence_unknown_candidate(self):
        ev = self.files.pop("evidence/%s.json" % CID)
        other = JID + "-2028-roe-john"
        ev["candidate_id"] = other
        self.files["evidence/%s.json" % other] = ev
        del self.files["scores/%s.json" % CID]
        self.assertRejects("unknown candidate", kinds=["evidence"])

    def test_bad_enum(self):
        self.files["voting/%s.json" % JID]["methods"]["mail"] = sv("sometimes")
        self.assertRejects("not in", kinds=["voting"])

    def test_excluded_state_in_jurisdictions(self):
        j = self.files["jurisdictions.json"]["jurisdictions"][0]
        j["state"] = "NJ"
        j["id"] = "nj-example"
        j["counties"][0]["fips"] = "34001"
        self.assertRejects("excluded state", kinds=["jurisdictions"])

    def test_multi_county_unit_needs_members(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["unit_type"] = "multi_county_district"
        self.assertRejects("two or more member FIPS", kinds=["jurisdictions"])

    def test_share_must_match_counts(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["census"]["asian_alone_share"] = 0.3
        self.assertRejects("does not match the counts", kinds=["jurisdictions"])

    def test_draft_score_with_reviewed_block(self):
        self.files["scores/%s.json" % CID]["reviewed"] = {"by": "maintainer", "date": "2027-01-04"}
        self.assertRejects("must be null while status is draft", kinds=["scores"])

    def test_phase1_files_only_checked_under_strict_with_elections(self):
        del self.files["voting/%s.json" % JID]
        code, out = self.run_validator(kinds=["jurisdictions", "states"], strict=True)
        self.assertEqual(code, 0, out)
        self.assertRejects("phase1 jurisdiction file missing", strict=True)
        code, out = self.run_validator(strict=False)
        self.assertEqual(code, 0, out)

    def test_invalid_json(self):
        self.write()
        with open(os.path.join(self.dir, "states.json"), "w", encoding="utf-8") as fh:
            fh.write("{not json")
        buf = io.StringIO()
        self.assertEqual(vd.run(self.dir, ["states"], None, False, out=buf), 1)
        self.assertIn("invalid JSON", buf.getvalue())

    def test_verified_needs_official_source_strict(self):
        st = self.files["states.json"]["states"]["XX"]
        st["sources"].append(src("s2", tier="secondary"))
        st["partisan"] = sv(True, sids=("s2",))
        code, out = self.run_validator(kinds=["states"], strict=False)
        self.assertEqual(code, 0, out)
        self.assertRejects("cites no official source", kinds=["states"], strict=True)

    # --- excluded.json jurisdictions array (plan 21.1) ---
    def excluded_jur(self):
        return self.files["excluded.json"]["jurisdictions"][0]

    def test_excluded_jurisdiction_without_source(self):
        del self.excluded_jur()["source"]
        self.assertRejects("missing required field 'source'", kinds=["excluded"])

    def test_excluded_jurisdiction_needs_official_source(self):
        self.excluded_jur()["source"] = src("s1", tier="secondary")
        self.assertRejects("needs an official source", kinds=["excluded"])

    def test_excluded_jurisdiction_also_in_jurisdictions(self):
        self.excluded_jur()["id"] = JID
        self.assertRejects("in both jurisdictions.json and excluded.json", kinds=["excluded"])

    def test_excluded_jurisdiction_bad_reason_and_id(self):
        self.excluded_jur()["reason_code"] = "retired"
        self.assertRejects("not in", kinds=["excluded"])
        self.files = fixture()
        self.excluded_jur()["id"] = "Maui County"
        self.assertRejects("malformed jurisdiction id", kinds=["excluded"])
        self.files = fixture()
        self.excluded_jur()["id"] = "yy-appointed"
        self.assertRejects("id must start with 'xx-'", kinds=["excluded"])

    def test_excluded_jurisdiction_census_fields(self):
        del self.excluded_jur()["census"]["asian_cvap"]
        self.assertRejects("missing required field 'asian_cvap'", kinds=["excluded"])

    def test_excluded_without_jurisdictions_array_ok(self):
        del self.files["excluded.json"]["jurisdictions"]
        code, out = self.run_validator(kinds=["excluded"], strict=True)
        self.assertEqual(code, 0, out)

    # --- list_status (plan 21.2) and party codes (plan 21.5) ---
    def empty_candidates(self, list_status):
        c = self.files["candidates/%s.json" % JID]
        c["candidates"] = []
        c["list_status"] = list_status
        del self.files["evidence/%s.json" % CID]
        del self.files["scores/%s.json" % CID]

    def test_none_yet_unverified_accepted(self):
        self.empty_candidates({"v": "none_yet", "src": [], "status": "unverified"})
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_none_yet_verified_with_source_accepted(self):
        self.empty_candidates(sv("none_yet"))
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_other_unverified_list_status_rejected(self):
        for value in ("preliminary", "official_filed", "official_certified", "unknown"):
            self.files = fixture()
            self.empty_candidates({"v": value, "src": [], "status": "unverified"})
            self.assertRejects("unverified value must be null or one of ['none_yet']", kinds=["candidates"])

    def test_none_yet_unverified_with_src_rejected(self):
        self.empty_candidates({"v": "none_yet", "src": ["s1"], "status": "unverified"})
        self.assertRejects("takes an empty src", kinds=["candidates"])

    def test_null_list_status_rejected(self):
        self.empty_candidates(unv())
        self.assertRejects("list_status.v must not be null", kinds=["candidates"])

    def test_none_yet_unverified_not_allowed_elsewhere(self):
        self.files["states.json"]["states"]["XX"]["term_years"] = {"v": "none_yet", "src": [],
                                                                   "status": "unverified"}
        self.assertRejects("unverified value must be null", kinds=["states"])

    def test_candidate_party_code(self):
        cand = self.files["candidates/%s.json" % JID]["candidates"][0]
        cand["party"] = sv("DEM")
        code, out = self.run_validator(kinds=["candidates"], strict=True)
        self.assertEqual(code, 0, out)
        cand["party"] = sv("Democratic")
        self.assertRejects("not in ['CON', 'DEM'", kinds=["candidates"])

    def test_history_party_keeps_official_name(self):
        c = self.files["elections/%s.json" % JID]["history"][0]["contests"][0]
        c["candidates"][0]["party"] = "Democratic / Working Families"
        code, out = self.run_validator(kinds=["elections"], strict=True)
        self.assertEqual(code, 0, out)

    def test_ids_filter(self):
        self.files["voting/%s.json" % JID]["methods"]["mail"] = sv("sometimes")
        code, out = self.run_validator(kinds=["voting"], ids={"xx-other"})
        self.assertEqual(code, 0, out)



class CoverageTest(ValidatorTest):
    """plan-round2 section 4.2: coverage levels, the three-file set and a null cycle."""

    def make_basic(self, cycle_known=False):
        """Turn the fixture jurisdiction into a non-phase1 basic-coverage one."""
        j = self.files["jurisdictions.json"]["jurisdictions"][0]
        j["priority"] = {"tier": 2, "rank": 1, "phase1": False, "research_pkg": None}
        el = self.files["elections/%s.json" % JID]
        el["coverage"] = "basic"
        if not cycle_known:
            el["next_election"] = {"cycle": unv(), "contests": [], "key_dates": []}
        ca = self.files["candidates/%s.json" % JID]
        ca["cycle"] = None if not cycle_known else ca["cycle"]
        ca["candidates"] = []
        ca["list_status"] = {"v": "none_yet", "src": [], "status": "unverified"}
        for k in ("evidence/%s.json" % CID, "scores/%s.json" % CID):
            self.files.pop(k, None)
        return el, ca

    def test_basic_coverage_with_null_cycle_passes(self):
        self.make_basic()
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_full_coverage_value_accepted(self):
        self.files["elections/%s.json" % JID]["coverage"] = "full"
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_unknown_coverage_rejected(self):
        self.files["elections/%s.json" % JID]["coverage"] = "light"
        self.assertRejects("value 'light' not in ['basic', 'full']", kinds=["jurisdictions", "elections"])

    def test_phase1_basic_rejected(self):
        self.files["elections/%s.json" % JID]["coverage"] = "basic"
        self.assertRejects("phase1 jurisdictions must be full guides", kinds=["jurisdictions", "elections"])

    def test_null_cycle_needs_null_elections_cycle(self):
        self.files["candidates/%s.json" % JID]["cycle"] = None
        self.files["candidates/%s.json" % JID]["candidates"] = []
        self.files["candidates/%s.json" % JID]["list_status"] = {"v": "none_yet", "src": [], "status": "unverified"}
        self.files.pop("evidence/%s.json" % CID)
        self.files.pop("scores/%s.json" % CID)
        self.assertRejects("cycle is null but elections next_election.cycle.v is 2028", kinds=["elections", "candidates"])

    def test_cycle_must_be_integer_or_null(self):
        self.files["candidates/%s.json" % JID]["cycle"] = "2028"
        self.assertRejects("expected an integer year, or null", kinds=["candidates"])

    def test_null_cycle_without_elections_file_rejected(self):
        self.make_basic()
        del self.files["elections/%s.json" % JID]
        self.assertRejects("no elections file", kinds=["candidates"])

    def test_three_files_strict(self):
        self.make_basic()
        del self.files["voting/%s.json" % JID]
        self.assertRejects("has candidates and elections but not voting", strict=True)

    def test_three_files_warning_when_not_strict(self):
        self.make_basic()
        del self.files["candidates/%s.json" % JID]
        code, out = self.run_validator(kinds=["elections", "voting"])
        self.assertEqual(code, 0, out)
        self.assertIn("WARNING data/candidates/%s.json: missing" % JID, out)

def city_record(rank=2, parent=JID):
    """A city prosecutor record in the shape of plan-round3 section 2.3."""
    return {
        "id": "xx-harbor-point-city", "state": "XX", "name_en": "Harbor Point",
        "display_name_en": "City of Harbor Point", "office_title_code": "city_attorney",
        "unit_type": "city", "case_scope": "misdemeanor_only", "parent_id": parent,
        "place": {"geoid": "9910002", "name_en": "Harbor Point"},
        "district_name_en": None, "counties": [{"fips": "99001", "name_en": "Example County"}],
        "structure": sv("city"), "tz": "America/Los_Angeles",
        "inclusion": {"rule": "city_prosecutor", "qualifying_places": 1},
        "priority": {"tier": None, "rank": rank, "phase1": False, "research_pkg": None},
        "census": {"total_pop": 300000, "asian_alone": 60000, "asian_alone_share": 0.2,
                   "asian_aoic": 70000, "asian_aoic_share": 0.2333, "cvap_total": 200000,
                   "asian_cvap": 35000, "asian_cvap_moe": 1200, "asian_cvap_share": 0.175},
        "major_city": None, "places": [], "sources": [src("s1")],
    }


class CityRecordTest(ValidatorHarness):
    """plan-round3 section 2.3: city prosecutor records in jurisdictions.json."""

    def setUp(self):
        super().setUp()
        self.city = city_record()
        self.files["jurisdictions.json"]["jurisdictions"].append(self.city)

    def test_city_record_passes(self):
        code, out = self.run_validator(strict=True)
        self.assertEqual(code, 0, out)

    def test_city_prosecutor_office_passes(self):
        self.city["office_title_code"] = "city_prosecutor"
        code, out = self.run_validator(kinds=["jurisdictions"], strict=True)
        self.assertEqual(code, 0, out)

    def test_city_needs_parent_place_and_scope(self):
        for key, needle in (("parent_id", "missing required field 'parent_id'"),
                            ("place", "missing required field 'place'"),
                            ("case_scope", "needs case_scope 'misdemeanor_only'")):
            with self.subTest(key=key):
                rec = city_record()
                del rec[key]
                self.files["jurisdictions.json"]["jurisdictions"][-1] = rec
                self.assertRejects(needle, kinds=["jurisdictions"])

    def test_city_scope_must_be_misdemeanor_only(self):
        self.city["case_scope"] = "felony_and_misdemeanor"
        self.assertRejects("needs case_scope 'misdemeanor_only'", kinds=["jurisdictions"])

    def test_unknown_case_scope(self):
        self.city["case_scope"] = "traffic_only"
        self.assertRejects("value 'traffic_only' not in", kinds=["jurisdictions"])

    def test_city_needs_city_office_code(self):
        self.city["office_title_code"] = "district_attorney"
        self.assertRejects("needs city_attorney or city_prosecutor", kinds=["jurisdictions"])

    def test_county_cannot_use_city_office_code(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["office_title_code"] = "city_attorney"
        self.assertRejects("only for records with unit_type city", kinds=["jurisdictions"])

    def test_city_tier_must_be_null(self):
        self.city["priority"]["tier"] = 3
        self.assertRejects("must be null for a city record", kinds=["jurisdictions"])

    def test_county_tier_still_required(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["priority"]["tier"] = None
        self.assertRejects("priority.tier: must not be null", kinds=["jurisdictions"])

    def test_city_phase1_false(self):
        self.city["priority"]["phase1"] = True
        self.city["priority"]["research_pkg"] = "west"
        self.assertRejects("must be false for a city record", kinds=["jurisdictions"])

    def test_city_places_empty(self):
        self.city["places"] = [{"geoid": "9910002", "name_en": "Harbor Point", "pop_in_jurisdiction": 300000,
                                "asian_alone_share": 0.2}]
        self.assertRejects("must be empty for a city record", kinds=["jurisdictions"])

    def test_city_needs_a_county(self):
        self.city["counties"] = []
        self.assertRejects("must list at least one county", kinds=["jurisdictions"])

    def test_city_spanning_two_counties(self):
        self.city["counties"].append({"fips": "99002", "name_en": "Second County"})
        code, out = self.run_validator(kinds=["jurisdictions"], strict=True)
        self.assertEqual(code, 0, out)

    def test_city_structure_and_rule(self):
        self.city["structure"] = sv("single_county")
        self.assertRejects("a city record has structure 'city'", kinds=["jurisdictions"])

    def test_city_inclusion_rule(self):
        self.city["inclusion"]["rule"] = "place_share"
        self.assertRejects("included under rule city_prosecutor", kinds=["jurisdictions"])

    def test_county_cannot_use_city_rule_or_structure(self):
        county = self.files["jurisdictions.json"]["jurisdictions"][0]
        county["inclusion"]["rule"] = "city_prosecutor"
        county["structure"] = sv("city")
        code, out = self.run_validator(kinds=["jurisdictions"])
        self.assertEqual(code, 1, out)
        self.assertIn("rule city_prosecutor is only for records with unit_type city", out)
        self.assertIn("structure 'city' is only for records with unit_type city", out)

    def test_county_cannot_have_parent_id(self):
        self.files["jurisdictions.json"]["jurisdictions"][0]["parent_id"] = JID
        self.assertRejects("only city records have a parent_id", kinds=["jurisdictions"])

    def test_parent_must_exist(self):
        self.city["parent_id"] = "xx-nowhere"
        self.assertRejects("unknown jurisdiction 'xx-nowhere'", kinds=["jurisdictions"])

    def test_parent_must_not_be_a_city(self):
        other = city_record(rank=3)
        other["id"] = "xx-second-city"
        other["parent_id"] = "xx-harbor-point-city"
        self.files["jurisdictions.json"]["jurisdictions"].append(other)
        self.assertRejects("parent_id must name a county-level jurisdiction", kinds=["jurisdictions"])

    def test_parent_in_same_state(self):
        self.city["state"] = "XY"
        self.city["id"] = "xy-harbor-point-city"
        self.city["counties"] = []
        code, out = self.run_validator(kinds=["jurisdictions"])
        self.assertIn("is in another state", out)

    def test_city_records_after_county_records(self):
        arr = self.files["jurisdictions.json"]["jurisdictions"]
        county2 = copy.deepcopy(arr[0])
        county2["id"] = "xx-second"
        county2["priority"]["rank"] = 3
        arr.append(county2)
        self.assertRejects("city records must come after all county-level records", kinds=["jurisdictions"])

    def test_city_rank_continuous(self):
        self.city["priority"]["rank"] = 5
        self.assertRejects("priority.rank must run 1..2 without gaps", kinds=["jurisdictions"])

    def test_city_elections_file(self):
        """A city's elections, voting and candidates files use the county formats."""
        cid = "xx-harbor-point-city"
        for kind in ("elections", "voting", "candidates"):
            obj = json.loads(json.dumps(self.files["%s/%s.json" % (kind, JID)]).replace(JID, cid))
            self.files["%s/%s.json" % (kind, cid)] = obj
        code, out = self.run_validator(kinds=["jurisdictions", "elections", "voting", "candidates"], strict=True)
        self.assertEqual(code, 0, out)


class IncumbentElectTest(ValidatorHarness):
    """plan-round3 sections 3.1 and 3.3: the elected-not-yet-in-office record and the note level."""

    def setUp(self):
        super().setUp()
        el = self.files["elections/%s.json" % JID]
        el["history"].insert(0, {"cycle": 2026, "kind": "regular", "contests": [{
            "contest_id": JID + "-2026-general", "type": "general", "party": None,
            "date": sv("2026-11-03"), "system": "plurality",
            "candidates": [
                {"name": "Jane Doe", "party": None, "incumbent": True, "winner": False, "votes": sv(90000)},
                {"name": "Kim Roe", "party": None, "incumbent": False, "winner": True, "votes": sv(95000)}],
            "total_votes": sv(185000), "ballots_cast": sv(200000), "registered_voters": sv(520000),
            "uncontested": False, "rcv_final_round": False, "decided_office": True}]})
        el["incumbent_elect"] = {"name": sv("Kim Roe"), "takes_office": sv("2027-01-04"),
                                 "contest_id": JID + "-2026-general"}
        self.el = el

    def run_on(self, today, strict=True):
        self.write()
        buf = io.StringIO()
        code = vd.run(self.dir, ["jurisdictions", "elections"], None, strict, out=buf, today=today)
        return code, buf.getvalue()

    def test_valid_record_passes(self):
        code, out = self.run_on("2026-12-14")
        self.assertEqual(code, 0, out)
        self.assertNotIn("NOTE", out)

    def test_unverified_start_date_allowed(self):
        self.el["incumbent_elect"]["takes_office"] = unv()
        code, out = self.run_on("2027-06-01")
        self.assertEqual(code, 0, out)
        self.assertNotIn("NOTE", out, "no note without a verified start date")

    def test_note_after_start_date_never_fails(self):
        for today in ("2027-01-04", "2027-02-01"):
            with self.subTest(today=today):
                code, out = self.run_on(today, strict=True)
                self.assertEqual(code, 0, out)
                self.assertIn("NOTE data/elections/%s.json: incumbent_elect: the new term started on 2027-01-04" % JID, out)
                self.assertIn("--only promote", out)
                self.assertIn("OK: 0 error(s), 0 warning(s), 1 note(s)", out)

    def test_cli_today(self):
        self.write()
        buf = io.StringIO()
        old = sys.stdout
        sys.stdout = buf
        try:
            code = vd.main(["--data", self.dir, "--only", "jurisdictions,elections", "--strict", "--today", "2027-03-01"])
        finally:
            sys.stdout = old
        self.assertEqual(code, 0, buf.getvalue())
        self.assertIn("1 note(s)", buf.getvalue())
        self.assertEqual(vd.main(["--data", self.dir, "--today", "March 1"]), 1)

    def test_name_must_be_verified(self):
        self.el["incumbent_elect"]["name"] = sv("Kim Roe", status="secondary")
        self.assertRejects("must be verified from the certified result", kinds=["elections"])

    def test_name_must_match_winner(self):
        self.el["incumbent_elect"]["name"] = sv("Kim R. Roe")
        self.assertRejects("is not the winner of", kinds=["elections"])

    def test_contest_must_exist(self):
        self.el["incumbent_elect"]["contest_id"] = JID + "-2026-primary"
        self.assertRejects("unknown contest_id", kinds=["elections"])

    def test_contest_must_decide_office(self):
        self.el["history"][0]["contests"][0]["decided_office"] = False
        self.assertRejects("did not decide the office", kinds=["elections"])

    def test_contest_date_verified(self):
        self.el["history"][0]["contests"][0]["date"] = unv()
        self.assertRejects("must be verified; the page shows it", kinds=["elections"])

    def test_not_for_a_reelected_incumbent(self):
        self.el["incumbent"]["name"] = sv("Kim Roe")
        self.assertRejects("is already the incumbent", kinds=["elections"])

    def test_start_after_election(self):
        self.el["incumbent_elect"]["takes_office"] = sv("2026-11-01")
        self.assertRejects("not after the election on 2026-11-03", kinds=["elections"])

    def test_start_date_secondary_rejected(self):
        self.el["incumbent_elect"]["takes_office"] = sv("2027-01-04", status="secondary")
        self.assertRejects("must be verified from an official source", kinds=["elections"])

    def test_sv_rules_and_dangling_source(self):
        self.el["incumbent_elect"]["takes_office"] = sv("2027-01-04", sids=("s9",))
        self.assertRejects("dangling source reference 's9'", kinds=["elections"])

    def test_unknown_field_and_shape(self):
        self.el["incumbent_elect"]["since"] = sv("2027-01-04")
        self.assertRejects("unknown field 'since'", kinds=["elections"])
        self.el["incumbent_elect"] = "Kim Roe"
        self.assertRejects("expected an object {name, takes_office, contest_id}", kinds=["elections"])


if __name__ == "__main__":
    unittest.main()

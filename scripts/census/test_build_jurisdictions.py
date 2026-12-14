"""Unit tests for scripts/census/build_jurisdictions.py (synthetic .dat snippets).

Run: python -m unittest discover -s scripts -p "test_*.py"
"""

import json
import math
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_jurisdictions as bj  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))


def dat(header, rows):
    return ["|".join(header) + "\n"] + ["|".join(str(x) for x in r) + "\n" for r in rows]


GEOS_HEADER = ["FILEID", "STUSAB", "SUMLEVEL", "COMPONENT", "STATE", "COUNTY", "PLACE", "GEO_ID", "NAME"]


def geo(sumlevel, state, county, place, geo_id, name):
    return ["ACSSF", "XX", sumlevel, "00", state, county, place, geo_id, name]


def county_rec(fips, total, asian, aoic=None, cvap=None, acvap=None, moes=(10, 10, 10, 10), state="CA"):
    return {"fips": fips, "state": state, "name_en": "County " + fips, "total_pop": total,
            "asian_alone": asian, "asian_aoic": aoic if aoic is not None else asian,
            "cvap_total": cvap if cvap is not None else total // 2,
            "asian_cvap": acvap if acvap is not None else asian // 2,
            "asian_cvap_moe_sq": sum(m * m for m in moes)}


class ParseTest(unittest.TestCase):
    def test_parse_values(self):
        self.assertEqual(bj.parse_estimate("123"), 123)
        self.assertIsNone(bj.parse_estimate(""))
        self.assertIsNone(bj.parse_estimate("-666666666"))
        self.assertEqual(bj.parse_moe("-555555555"), 0)
        self.assertIsNone(bj.parse_moe("-222222222"))
        self.assertEqual(bj.parse_moe("45"), 45)

    def test_read_table_filters_and_columns(self):
        lines = dat(["GEO_ID", "B05003D_E009", "B05003D_M009", "B05003D_E011", "B05003D_M011"], [
            ["0100000US", 1, 1, 1, 1],
            ["0500000US06085", 100, 12, 50, -555555555],
            ["1550000US0668000085", 80, 9, 40, 5],
        ])
        t = bj.read_table(lines, ["B05003D_E009", "B05003D_M011"])
        self.assertNotIn("0100000US", t)
        self.assertEqual(t["0500000US06085"], {"B05003D_E009": 100, "B05003D_M011": 0})
        self.assertEqual(t["1550000US0668000085"]["B05003D_M011"], 5)

    def test_read_table_missing_column(self):
        with self.assertRaises(ValueError):
            bj.read_table(dat(["GEO_ID", "B01003_E001"], []), ["B01003_E002"])

    def test_read_geos_and_names(self):
        lines = dat(GEOS_HEADER, [
            geo("040", "06", "", "", "0400000US06", "California"),
            geo("050", "06", "085", "", "0500000US06085", "Santa Clara County, California"),
            geo("155", "06", "037", "43000", "1550000US0643000037",
                "Los Angeles County (part), Long Beach city, California"),
            geo("160", "15", "", "23150", "1600000US1523150", "Kailua CDP (Honolulu County), Hawaii"),
        ])
        g = bj.read_geos(lines)
        self.assertNotIn("0400000US06", g)
        self.assertEqual(g["0500000US06085"]["county"], "085")
        self.assertEqual(bj.clean_place_name(g["1550000US0643000037"]["name"]), "Long Beach")
        self.assertEqual(bj.clean_place_name(g["1600000US1523150"]["name"]), "Kailua")
        self.assertEqual(bj.clean_county_name("Santa Clara County, California"), "Santa Clara County")
        self.assertEqual(bj.slugify("Doña Ana"), "dona-ana")

    def test_assemble_cvap_cells(self):
        geos = {"0500000US06001": {"sumlevel": "050", "state": "06", "county": "001", "place": "",
                                   "name": "Alameda County, California"}}
        cells = bj.CVAP_CELLS
        data = {
            "B01003": {"0500000US06001": {"B01003_E001": 1000}},
            "B02001": {"0500000US06001": {"B02001_E005": 300}},
            "B02011": {"0500000US06001": {"B02011_E001": 350}},
            "B05003": {"0500000US06001": {"B05003_E%s" % c: 100 for c in cells}},
            "B05003D": {"0500000US06001": dict([("B05003D_E%s" % c, 20) for c in cells]
                                               + [("B05003D_M%s" % c, 3) for c in cells])},
        }
        counties, parts, totals = bj.assemble(data, geos)
        c = counties["06001"]
        self.assertEqual(c["cvap_total"], 400)
        self.assertEqual(c["asian_cvap"], 80)
        self.assertEqual(c["asian_cvap_moe_sq"], 36)
        self.assertEqual(c["state"], "CA")


class AggregationTest(unittest.TestCase):
    def test_moe_root_sum_of_squares(self):
        self.assertEqual(bj.combine_moe([3 * 3, 4 * 4]), 5)
        self.assertIsNone(bj.combine_moe([9, None]))

    def test_aggregate_equals_member_sums(self):
        a = county_rec("51059", 1000, 200, moes=(30, 0, 40, 0))
        b = county_rec("51600", 100, 18, moes=(5, 5, 5, 5))
        census = bj.aggregate_census([a, b])
        self.assertEqual(census["total_pop"], 1100)
        self.assertEqual(census["asian_alone"], 218)
        self.assertEqual(census["asian_cvap_moe"], int(round(math.sqrt(30 ** 2 + 40 ** 2 + 4 * 25))))
        self.assertAlmostEqual(census["asian_alone_share"], round(218 / 1100, 4))
        bj.check_member_sums(census, [a, b])
        census["total_pop"] += 1
        with self.assertRaises(AssertionError):
            bj.check_member_sums(census, [a, b])

    def test_places_aggregate_across_member_counties(self):
        parts = {("0600001", "06001"): {"pop": 15000, "asian": 2000, "name_en": "X"},
                 ("0600001", "06002"): {"pop": 15000, "asian": 1500, "name_en": "X"},
                 ("0600002", "06003"): {"pop": 90000, "asian": 50000, "name_en": "Y"}}
        totals = {"0600001": {"pop": 30000, "name_en": "X"}, "0600002": {"pop": 90000, "name_en": "Y"}}
        one = bj.jurisdiction_places(["06001"], parts, totals)
        self.assertFalse(any(bj.is_qualifying_place(p) for p in one))
        both = bj.jurisdiction_places(["06001", "06002"], parts, totals)
        self.assertEqual(both[0]["pop_in_jurisdiction"], 30000)
        self.assertTrue(bj.is_qualifying_place(both[0]))


class InclusionTest(unittest.TestCase):
    def unit(self, total, asian, places=()):
        return {"id": "xx-u", "census": {"total_pop": total, "asian_alone": asian, "asian_cvap": 1},
                "_places": list(places)}

    def place(self, pop_in, asian_in, pop_total=None):
        return {"geoid": "0000001", "name_en": "P", "pop_total": pop_total or pop_in,
                "pop_in_jurisdiction": pop_in, "asian_in_jurisdiction": asian_in}

    def test_share_threshold_is_inclusive(self):
        self.assertTrue(bj.share_ok(100, 1000))
        self.assertFalse(bj.share_ok(99, 1000))

    def test_rules_and_tiers(self):
        u = self.unit(1000, 100)
        self.assertTrue(bj.classify(u))
        self.assertEqual((u["_rule"], u["_tier"]), ("jurisdiction_share", 2))
        u = self.unit(1000000, 120000, [self.place(150000, 20000, 300000)])
        self.assertTrue(bj.classify(u))
        self.assertEqual(u["_tier"], 1)
        u = self.unit(1000000, 50000, [self.place(25000, 2500)])
        self.assertTrue(bj.classify(u))
        self.assertEqual((u["_rule"], u["_tier"]), ("place_share", 3))
        u = self.unit(1000000, 50000, [self.place(24999, 5000)])
        self.assertFalse(bj.classify(u))
        # big city outside the 100,000 in-jurisdiction rule does not make Tier 1
        u = self.unit(1000, 200, [self.place(99999, 9000, 400000)])
        self.assertTrue(bj.classify(u))
        self.assertEqual(u["_tier"], 2)


class RankingTest(unittest.TestCase):
    def mk(self, id, tier, share, cvap, big_asian=False):
        return {"id": id, "_tier": tier, "_big_asian": big_asian,
                "census": {"total_pop": 10000, "asian_alone": int(share * 10000), "asian_cvap": cvap}}

    def test_tier_order_and_ties(self):
        units = [
            self.mk("t3-small", 3, 0.05, 100), self.mk("t3-big", 3, 0.05, 50, big_asian=True),
            self.mk("t2-a", 2, 0.30, 10), self.mk("t2-b", 2, 0.20, 30), self.mk("t2-c", 2, 0.10, 20),
            self.mk("t1-low", 1, 0.12, 5), self.mk("t1-high", 1, 0.40, 1),
        ]
        ordered = bj.rank_units(units)
        ids = [u["id"] for u in ordered]
        # t2: share ranks a1 b2 c3, cvap ranks b1 c2 a3 -> sums a4 b3 c5
        self.assertEqual(ids, ["t1-high", "t1-low", "t2-b", "t2-a", "t2-c", "t3-big", "t3-small"])
        self.assertEqual([u["_rank"] for u in ordered], list(range(1, 8)))

    def test_tier2_tie_broken_by_cvap(self):
        units = [self.mk("x", 2, 0.30, 10), self.mk("y", 2, 0.20, 20)]
        ordered = bj.rank_units(units)
        self.assertEqual(units[0]["_score"], units[1]["_score"])
        self.assertEqual([u["id"] for u in ordered], ["y", "x"])


class ComputeTest(unittest.TestCase):
    def test_end_to_end_multi_county_and_excluded(self):
        counties = {
            "06001": county_rec("06001", 1000, 300),
            "06002": county_rec("06002", 500, 20),
            "06003": county_rec("06003", 800, 10),
            "34001": county_rec("34001", 900, 200, state="NJ"),
        }
        counties["06001"]["name_en"] = "Alpha County"
        counties["06003"]["name_en"] = "Gamma County"
        crosswalk = {
            "sources": [{"id": "s-law", "url": "https://example.gov/law", "title": "Law",
                         "publisher": "State", "tier": "official", "retrieved": "2026-12-13",
                         "archived_url": None},
                        {"id": "s-nj", "url": "https://example.gov/nj", "title": "NJ",
                         "publisher": "NJ", "tier": "official", "retrieved": "2026-12-13",
                         "archived_url": None}],
            "states": {"CA": {"office_title_code": "district_attorney", "tz": "America/Los_Angeles",
                              "default": "single_county", "src": ["s-law"], "status": "verified"}},
            "tz_by_county": {},
            "jurisdictions": [{"id": "ca-district", "counties": ["06001", "06002"],
                               "name_en": "District", "display_name_en": "District",
                               "unit_type": "multi_county_district", "district_name_en": "District",
                               "structure_status": "verified", "src": ["s-law"]}],
            "phase1": {"ca-district": "west"},
            "excluded_states": [{"state": "NJ", "reason_code": "appointed_by_governor",
                                 "source_id": "s-nj"}],
        }
        records, excluded, problems = bj.compute(counties, {}, {}, crosswalk)
        self.assertEqual(problems, [])
        self.assertEqual([r["id"] for r in records], ["ca-district"])
        r = records[0]
        self.assertEqual([c["fips"] for c in r["counties"]], ["06001", "06002"])
        self.assertEqual(r["census"]["total_pop"], 1500)
        self.assertEqual(r["census"]["asian_alone"], 320)
        self.assertEqual(r["priority"], {"tier": 2, "rank": 1, "phase1": True, "research_pkg": "west"})
        self.assertEqual(r["structure"]["status"], "verified")
        self.assertEqual(r["tz"], "America/Los_Angeles")
        self.assertEqual(excluded[0]["state"], "NJ")
        self.assertEqual(excluded[0]["qualifying_counties"][0]["fips"], "34001")
        jtext, etext = bj.render(2024, records, excluded, "2026-12-13")
        self.assertTrue(jtext.endswith("}\n"))
        self.assertEqual(json.loads(jtext)["acs"]["period"], "2020-2024")
        self.assertEqual(bj.render(2024, records, excluded, "2026-12-13"), (jtext, etext))


class AppointedTest(unittest.TestCase):
    def crosswalk(self):
        return {
            "sources": [{"id": "s-law", "url": "https://example.gov/law", "title": "Law",
                         "publisher": "State", "tier": "official", "retrieved": "2026-12-13",
                         "archived_url": None},
                        {"id": "s-charter", "url": "https://example.gov/charter", "title": "Charter",
                         "publisher": "County", "tier": "official", "retrieved": "2026-12-13",
                         "archived_url": None}],
            "states": {"HI": {"office_title_code": "prosecuting_attorney", "tz": "Pacific/Honolulu",
                              "default": "single_county", "src": ["s-law"], "status": "verified"}},
            "tz_by_county": {},
            "jurisdictions": [],
            "appointed_offices": [{"id": "hi-appointed", "state": "HI", "name_en": "Appointed County",
                                   "counties": ["15009"], "reason_code": "appointed_by_mayor",
                                   "source_id": "s-charter"}],
            "skip_counties": [{"fips": "15005", "name_en": "Tiny County", "reason": "test"}],
            "phase1": {},
            "excluded_states": [],
        }

    def counties(self):
        c = {"15001": county_rec("15001", 1000, 300, state="HI"),
             "15005": county_rec("15005", 80, 20, state="HI"),
             "15009": county_rec("15009", 2000, 600, aoic=900, cvap=1500, acvap=400, state="HI")}
        c["15001"]["name_en"] = "Elected County"
        c["15005"]["name_en"] = "Tiny County"
        c["15009"]["name_en"] = "Appointed County"
        return c

    def test_appointed_and_skipped_counties_leave_the_list(self):
        counties, cw = self.counties(), self.crosswalk()
        records, excluded, problems = bj.compute(counties, {}, {}, cw)
        self.assertEqual(problems, [])
        self.assertEqual([r["id"] for r in records], ["hi-elected"])
        self.assertEqual(records[0]["priority"]["rank"], 1)
        appointed, more = bj.compute_appointed(counties, cw)
        self.assertEqual(more, [])
        self.assertEqual(appointed, [{
            "id": "hi-appointed", "state": "HI", "name_en": "Appointed County",
            "reason_code": "appointed_by_mayor", "source": cw["sources"][1],
            "census": {"total_pop": 2000, "asian_alone_share": 0.3, "asian_cvap": 400}}])
        _, etext = bj.render(2024, records, excluded, "2026-12-13", appointed)
        self.assertEqual(json.loads(etext)["jurisdictions"][0]["id"], "hi-appointed")

    def test_appointed_office_problems(self):
        cw = self.crosswalk()
        cw["appointed_offices"][0]["source_id"] = "nope"
        _, problems = bj.compute_appointed(self.counties(), cw)
        self.assertTrue(any("unknown source id" in p for p in problems))
        cw = self.crosswalk()
        cw["jurisdictions"] = [{"id": "hi-appointed", "counties": ["15009"], "name_en": "X",
                                "unit_type": "county", "district_name_en": None,
                                "structure_status": "verified", "src": ["s-law"]}]
        _, _, problems = bj.compute(self.counties(), {}, {}, cw)
        self.assertTrue(any("mapped twice" in p for p in problems))


class CrosswalkTest(unittest.TestCase):
    """Integrity of the hand-researched crosswalk and the committed output."""

    @classmethod
    def setUpClass(cls):
        cls.cw = bj.load_crosswalk()

    def test_sources_resolve(self):
        ids = {s["id"] for s in self.cw["sources"]}
        for e in self.cw["jurisdictions"]:
            for s in e["src"]:
                self.assertIn(s, ids, e["id"])
            if e["structure_status"] != "unverified":
                self.assertTrue(e["src"], e["id"])
        for st, cfg in self.cw["states"].items():
            for s in cfg.get("src", []):
                self.assertIn(s, ids, st)
        for e in self.cw["excluded_states"]:
            self.assertIn(e["source_id"], ids)

    def test_appointed_offices_and_skipped_counties(self):
        ids = {s["id"] for s in self.cw["sources"]}
        tiers = {s["id"]: s["tier"] for s in self.cw["sources"]}
        mapped = {f for e in self.cw["jurisdictions"] for f in e["counties"]}
        jids = {e["id"] for e in self.cw["jurisdictions"]}
        for e in self.cw["appointed_offices"]:
            self.assertIn(e["source_id"], ids, e["id"])
            self.assertEqual(tiers[e["source_id"]], "official", e["id"])
            self.assertNotIn(e["id"], jids)
            self.assertNotIn(e["id"], self.cw["phase1"])
            for f in e["counties"]:
                self.assertNotIn(f, mapped, e["id"])
        self.assertIn("hi-maui", {e["id"] for e in self.cw["appointed_offices"]})
        skipped = {e["fips"] for e in self.cw["skip_counties"]}
        self.assertIn("15005", skipped)  # Kalawao County
        self.assertFalse(skipped & mapped)

    def test_member_counts_match_unit_types(self):
        seen = set()
        for e in self.cw["jurisdictions"]:
            n = len(e["counties"])
            if e["unit_type"] in ("county_plus_cities", "multi_county_district"):
                self.assertGreaterEqual(n, 2, e["id"])
            else:
                self.assertEqual(n, 1, e["id"])
            for f in e["counties"]:
                self.assertNotIn(f, seen)
                seen.add(f)

    def test_phase1_contract(self):
        p = self.cw["phase1"]
        # Plan 21.1: hi-maui left the list, so 32 ids remain (17 west, 15 east).
        self.assertEqual(len(p), 32)
        self.assertNotIn("hi-maui", p)
        self.assertEqual(sum(1 for v in p.values() if v == "west"), 17)
        self.assertEqual(sum(1 for v in p.values() if v == "east"), 15)

    def test_output_contract(self):
        path = os.path.join(ROOT, "data", "jurisdictions.json")
        if not os.path.exists(path):
            self.skipTest("data/jurisdictions.json not built")
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        by = {j["id"]: j for j in data["jurisdictions"]}
        for jid, pkg in self.cw["phase1"].items():
            self.assertIn(jid, by)
            self.assertTrue(by[jid]["priority"]["phase1"])
            self.assertEqual(by[jid]["priority"]["research_pkg"], pkg)
        sc = by["ca-santa-clara"]["census"]
        self.assertEqual((sc["asian_cvap"], sc["total_pop"]), (419975, 1902047))
        for j in data["jurisdictions"]:
            self.assertNotIn(j["state"], ("NJ", "CT", "DE", "AK", "RI"))
            self.assertTrue(j["tz"] and j["office_title_code"] and j["structure"])
        explicit = {e["id"]: e for e in self.cw["jurisdictions"]}
        for jid, j in by.items():
            if jid in explicit:
                self.assertEqual([c["fips"] for c in j["counties"]], sorted(explicit[jid]["counties"]))
        self.assertNotIn("hi-maui", by)
        all_fips = {c["fips"] for j in data["jurisdictions"] for c in j["counties"]}
        self.assertFalse({"15005", "15009"} & all_fips)
        self.assertEqual([j["priority"]["rank"] for j in data["jurisdictions"]],
                         list(range(1, len(data["jurisdictions"]) + 1)))
        with open(os.path.join(ROOT, "data", "excluded.json"), encoding="utf-8") as fh:
            exc = json.load(fh)
        maui = [e for e in exc["jurisdictions"] if e["id"] == "hi-maui"]
        self.assertEqual(len(maui), 1)
        self.assertEqual(maui[0]["reason_code"], "appointed_by_mayor")
        self.assertEqual(maui[0]["source"]["tier"], "official")


if __name__ == "__main__":
    unittest.main()

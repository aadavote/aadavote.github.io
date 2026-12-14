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

    def test_assemble_whole_place_census(self):
        geos = {"1600000US0644000": {"sumlevel": "160", "state": "06", "county": "", "place": "44000",
                                     "name": "Los Angeles city, California"}}
        cells = bj.CVAP_CELLS
        g = "1600000US0644000"
        data = {
            "B01003": {g: {"B01003_E001": 5000}},
            "B02001": {g: {"B02001_E005": 600}},
            "B02011": {g: {"B02011_E001": 700}},
            "B05003": {g: {"B05003_E%s" % c: 500 for c in cells}},
            "B05003D": {g: dict([("B05003D_E%s" % c, 50) for c in cells]
                                + [("B05003D_M%s" % c, 4) for c in cells])},
        }
        _, _, totals = bj.assemble(data, geos)
        t = totals["0644000"]
        self.assertEqual((t["pop"], t["name_en"]), (5000, "Los Angeles"))
        self.assertEqual(t["census"], {"total_pop": 5000, "asian_alone": 600, "asian_aoic": 700,
                                       "cvap_total": 2000, "asian_cvap": 200, "asian_cvap_moe_sq": 64})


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


def place_census(total, asian, cvap, acvap, moe=30):
    return {"total_pop": total, "asian_alone": asian, "asian_aoic": asian + total // 50,
            "cvap_total": cvap, "asian_cvap": acvap, "asian_cvap_moe_sq": 4 * moe * moe}


class CityTest(unittest.TestCase):
    """City prosecutor records (plan-round3 2.3 and 2.4)."""

    def setUp(self):
        self.counties = {
            "06001": county_rec("06001", 1000000, 300000),
            "06002": county_rec("06002", 500000, 20000),
            "06003": county_rec("06003", 800000, 100000),
            "53033": county_rec("53033", 900000, 200000, state="WA"),
        }
        for f, name in (("06001", "Alpha County"), ("06002", "Beta County"),
                        ("06003", "Gamma County"), ("53033", "Delta County")):
            self.counties[f]["name_en"] = name
        part = lambda pop, asian: {"pop": pop, "asian": asian, "name_en": "P"}
        self.parts = {
            # Harbor spans three counties: two in ca-district, one in ca-gamma.
            ("0600100", "06001"): part(60000, 12000),
            ("0600100", "06002"): part(10000, 1000),
            ("0600100", "06003"): part(5000, 500),
            ("0600200", "06003"): part(40000, 8000),   # Bay, in ca-gamma
            ("0600300", "06001"): part(24999, 9000),   # too small
            ("0600400", "06001"): part(50000, 4999),   # share below 10%
            ("0600500", "06001"): part(60000, 10000),  # Split: most in ca-district
            ("0600500", "06003"): part(30000, 6000),
        }
        self.totals = {
            "0600100": {"pop": 75000, "name_en": "Harbor",
                        "census": place_census(75000, 13500, 50000, 9000)},
            "0600200": {"pop": 40000, "name_en": "Bay",
                        "census": place_census(40000, 8000, 25000, 12000, moe=20)},
            "0600300": {"pop": 24999, "name_en": "Small", "census": place_census(24999, 9000, 15000, 4000)},
            "0600400": {"pop": 50000, "name_en": "Low", "census": place_census(50000, 4999, 30000, 2000)},
            "0600500": {"pop": 90000, "name_en": "Split", "census": place_census(90000, 16000, 60000, 7000)},
        }

    def crosswalk(self, offices=None):
        cw = {
            "sources": [{"id": "s-law", "url": "https://example.gov/law", "title": "Law",
                         "publisher": "State", "tier": "official", "retrieved": "2026-12-13",
                         "archived_url": None},
                        {"id": "s-city", "url": "https://example.gov/charter", "title": "Charter",
                         "publisher": "City", "tier": "official", "retrieved": "2026-12-14",
                         "archived_url": None}],
            "states": {"CA": {"office_title_code": "district_attorney", "tz": "America/Los_Angeles",
                              "default": "single_county", "src": ["s-law"], "status": "verified"},
                       "WA": {"office_title_code": "prosecuting_attorney", "tz": "America/Los_Angeles",
                              "default": "single_county", "src": ["s-law"], "status": "verified"}},
            "tz_by_county": {},
            "jurisdictions": [{"id": "ca-district", "counties": ["06001", "06002"],
                               "name_en": "District", "display_name_en": "District",
                               "unit_type": "multi_county_district", "district_name_en": "District",
                               "structure_status": "verified", "src": ["s-law"]}],
            "phase1": {},
            "excluded_states": [],
        }
        if offices is not None:
            cw["city_offices"] = offices
        return cw

    def office(self, id, geoid, parent, title="city_attorney"):
        name = id.split("-")[1].title()
        return {"id": id, "state": "CA", "place_geoid": geoid, "name_en": name,
                "display_name_en": "City of " + name, "office_title_code": title,
                "parent_id": parent, "src": ["s-city"]}

    def offices(self):
        return [self.office("ca-harbor-city", "0600100", "ca-district"),
                self.office("ca-bay-city", "0600200", "ca-gamma", "city_prosecutor")]

    def run_compute(self, offices):
        return bj.compute(self.counties, self.parts, self.totals, self.crosswalk(offices))

    def test_city_record_fields_and_rank(self):
        records, _, problems = self.run_compute(self.offices())
        self.assertEqual(problems, [])
        ids = [r["id"] for r in records]
        self.assertEqual(ids[-2:], ["ca-bay-city", "ca-harbor-city"])
        n_county = len(records) - 2
        self.assertEqual([r["priority"]["rank"] for r in records], list(range(1, len(records) + 1)))
        bay = records[-2]
        self.assertEqual(list(bay), ["id", "state", "name_en", "display_name_en", "office_title_code",
                                     "unit_type", "case_scope", "parent_id", "place",
                                     "district_name_en", "counties", "structure", "tz", "inclusion",
                                     "priority", "census", "major_city", "places", "sources"])
        self.assertEqual(bay["office_title_code"], "city_prosecutor")
        self.assertEqual((bay["unit_type"], bay["case_scope"], bay["parent_id"]),
                         ("city", "misdemeanor_only", "ca-gamma"))
        self.assertEqual(bay["place"], {"geoid": "0600200", "name_en": "Bay"})
        self.assertEqual(bay["counties"], [{"fips": "06003", "name_en": "Gamma County"}])
        self.assertEqual(bay["structure"], {"v": "city", "src": ["s-city"], "status": "verified"})
        self.assertEqual(bay["tz"], "America/Los_Angeles")
        self.assertEqual(bay["inclusion"], {"rule": "city_prosecutor", "qualifying_places": 1})
        self.assertEqual(bay["priority"], {"tier": None, "rank": n_county + 1, "phase1": False,
                                           "research_pkg": None})
        self.assertEqual(bay["census"], {
            "total_pop": 40000, "asian_alone": 8000, "asian_alone_share": 0.2,
            "asian_aoic": 8800, "asian_aoic_share": 0.22, "cvap_total": 25000,
            "asian_cvap": 12000, "asian_cvap_moe": 40, "asian_cvap_share": 0.48})
        self.assertIsNone(bay["major_city"])
        self.assertIsNone(bay["district_name_en"])
        self.assertEqual(bay["places"], [])
        self.assertEqual(bay["sources"], [self.crosswalk()["sources"][1]])
        # Higher Asian CVAP first; a tie falls back to the place GEOID.
        self.totals["0600200"]["census"]["asian_cvap"] = 9000
        records, _, _ = self.run_compute(self.offices())
        self.assertEqual([r["id"] for r in records][-2:], ["ca-harbor-city", "ca-bay-city"])

    def test_multi_county_city(self):
        records, _, problems = self.run_compute(self.offices())
        self.assertEqual(problems, [])
        harbor = records[-1]
        self.assertEqual(harbor["id"], "ca-harbor-city")
        # Every county with residents of the city, including one outside the parent.
        self.assertEqual([c["fips"] for c in harbor["counties"]], ["06001", "06002", "06003"])
        # The census block is the whole place, not the part in the parent.
        self.assertEqual(harbor["census"]["total_pop"], 75000)
        self.assertEqual(harbor["census"]["asian_cvap_moe"], 60)
        self.assertEqual(harbor["parent_id"], "ca-district")

    def assert_problem(self, offices, text):
        records, _, problems = self.run_compute(offices)
        self.assertTrue(any(text in p for p in problems), problems)
        # The faulty entry (the last one) produces no record.
        bad = offices[-1]
        self.assertFalse(any(r["id"] == bad["id"] and r.get("place", {}).get("geoid") == bad["place_geoid"]
                             for r in records))

    def test_missing_geoid(self):
        self.assert_problem([self.office("ca-ghost-city", "0699999", "ca-district")],
                            "place GEOID 0699999 is not in the ACS data")
        self.assert_problem([self.office("ca-harbor-city", "5300100", "ca-district")],
                            "place GEOID 5300100 is not in the ACS data")

    def test_parent_not_on_list(self):
        self.assert_problem([self.office("ca-harbor-city", "0600100", "ca-nowhere")],
                            "parent_id ca-nowhere is not on the jurisdiction list")
        # A city cannot be the parent of another city.
        self.assert_problem([self.office("ca-bay-city", "0600200", "ca-gamma"),
                             self.office("ca-harbor-city", "0600100", "ca-bay-city")],
                            "parent_id ca-bay-city is not on the jurisdiction list")

    def test_part_fails_place_test(self):
        self.assert_problem([self.office("ca-small-city", "0600300", "ca-district")],
                            "city ca-small-city: its part in ca-district (population 24999")
        self.assert_problem([self.office("ca-low-city", "0600400", "ca-district")],
                            "city ca-low-city: its part in ca-district (population 50000, "
                            "Asian alone share 0.1)")
        # Harbor has only 5,000 residents in ca-gamma.
        self.assert_problem([self.office("ca-harbor-city", "0600100", "ca-gamma")],
                            "its part in ca-gamma (population 5000")

    def test_id_collision(self):
        self.assert_problem([self.office("ca-gamma", "0600200", "ca-gamma")],
                            "city ca-gamma: id is already used by another record")
        self.assert_problem([self.office("ca-bay-city", "0600200", "ca-gamma"),
                             self.office("ca-bay-city", "0600100", "ca-district")],
                            "city ca-bay-city: id is already used by another record")

    def test_parent_holds_most_residents(self):
        self.assert_problem([self.office("ca-split-city", "0600500", "ca-gamma")],
                            "more of its residents live in ca-district (60000) than in parent_id "
                            "ca-gamma (30000)")
        records, _, problems = self.run_compute([self.office("ca-split-city", "0600500", "ca-district")])
        self.assertEqual(problems, [])

    def test_other_entry_errors(self):
        self.assert_problem([self.office("ca-bay-city", "0600200", "ca-gamma", "district_attorney")],
                            "office_title_code must be one of city_attorney, city_prosecutor")
        bad = self.office("ca-bay-city", "0600200", "ca-gamma")
        bad["src"] = ["s-missing"]
        self.assert_problem([bad], "unknown source ids: s-missing")
        bad = self.office("ca-bay-city", "0600200", "wa-delta")
        self.assert_problem([bad], "parent_id wa-delta is in another state")

    def test_empty_city_offices_leaves_output_unchanged(self):
        base = bj.compute(self.counties, self.parts, self.totals, self.crosswalk())
        empty = self.run_compute([])
        self.assertEqual(base, empty)
        self.assertFalse(any(r["unit_type"] == "city" for r in base[0]))
        self.assertEqual(bj.render(2024, base[0], base[1], "2026-12-13"),
                         bj.render(2024, empty[0], empty[1], "2026-12-13"))
        with_cities = self.run_compute(self.offices())
        # County-level records are the same, byte for byte, with or without cities.
        n = len(base[0])
        self.assertEqual(bj.dumps(with_cities[0][:n]), bj.dumps(base[0]))
        self.assertEqual(with_cities[1], base[1])

    def test_deterministic(self):
        one = self.run_compute(self.offices())
        two = self.run_compute(list(reversed(self.offices())))
        self.assertEqual(bj.render(2024, one[0], one[1], "2026-12-13"),
                         bj.render(2024, two[0], two[1], "2026-12-13"))

    def test_list_places_has_no_place_cap(self):
        for i in range(14):
            geoid = "06009%02d" % i
            self.parts[(geoid, "06003")] = {"pop": 30000 + i, "asian": 5000, "name_en": "Q%d" % i}
            self.totals[geoid] = {"pop": 30000 + i, "name_en": "Q%d" % i}
        cw = self.crosswalk()
        rows, units, problems = bj.list_places(self.counties, self.parts, self.totals, cw)
        self.assertEqual(problems, [])
        gamma = [r for r in rows if r[0] == "ca-gamma"]
        self.assertEqual(len(gamma), 16)  # Bay, Split and the 14 above
        self.assertEqual(gamma[0][1:], ("0600200", "Bay", 40000, 0.2))
        self.assertEqual([r[3] for r in gamma], sorted((r[3] for r in gamma), reverse=True))
        records, _, _ = bj.compute(self.counties, self.parts, self.totals, cw)
        rec = {r["id"]: r for r in records}["ca-gamma"]
        self.assertEqual(len(rec["places"]), bj.MAX_PLACES)
        self.assertEqual(rec["inclusion"]["qualifying_places"], 16)
        self.assertEqual(units, 2)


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

    def test_city_offices(self):
        tiers = {s["id"]: s["tier"] for s in self.cw["sources"]}
        jids = {e["id"] for e in self.cw["jurisdictions"]}
        seen = set()
        for e in self.cw["city_offices"]:
            self.assertEqual(sorted(e), sorted(["id", "state", "place_geoid", "name_en",
                                                "display_name_en", "office_title_code",
                                                "parent_id", "src"]), e["id"])
            self.assertRegex(e["id"], r"^%s-[a-z0-9-]+-city$" % e["state"].lower())
            self.assertNotIn(e["id"], seen)
            seen.add(e["id"])
            self.assertNotIn(e["id"], jids)
            self.assertRegex(e["place_geoid"], r"^\d{7}$")
            self.assertEqual(bj.STATE_FIPS[e["place_geoid"][:2]], e["state"], e["id"])
            self.assertIn(e["office_title_code"], bj.CITY_OFFICE_TITLES)
            self.assertTrue(e["parent_id"].startswith(e["state"].lower() + "-"), e["id"])
            self.assertTrue(e["src"], e["id"])
            for s in e["src"]:
                self.assertEqual(tiers.get(s), "official", (e["id"], s))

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
        # City records follow every county-level record, one per crosswalk entry.
        kinds = [j["unit_type"] == "city" for j in data["jurisdictions"]]
        self.assertEqual(kinds, sorted(kinds))
        cities = [j for j in data["jurisdictions"] if j["unit_type"] == "city"]
        self.assertEqual(sorted(j["id"] for j in cities),
                         sorted(e["id"] for e in self.cw.get("city_offices", [])))
        for j in cities:
            self.assertIn(j["parent_id"], by)
            self.assertNotEqual(by[j["parent_id"]]["unit_type"], "city")
            self.assertEqual(j["tz"], by[j["parent_id"]]["tz"])
            self.assertIsNone(j["priority"]["tier"])
            self.assertEqual((j["case_scope"], j["places"], j["major_city"]),
                             ("misdemeanor_only", [], None))
        cvaps = [(-j["census"]["asian_cvap"], j["place"]["geoid"]) for j in cities]
        self.assertEqual(cvaps, sorted(cvaps))
        with open(os.path.join(ROOT, "data", "excluded.json"), encoding="utf-8") as fh:
            exc = json.load(fh)
        maui = [e for e in exc["jurisdictions"] if e["id"] == "hi-maui"]
        self.assertEqual(len(maui), 1)
        self.assertEqual(maui[0]["reason_code"], "appointed_by_mayor")
        self.assertEqual(maui[0]["source"]["tier"], "official")


if __name__ == "__main__":
    unittest.main()

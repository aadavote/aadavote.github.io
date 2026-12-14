#!/usr/bin/env python3
"""Build data/jurisdictions.json and data/excluded.json from the ACS 5-year
table-based Summary File (no API key needed).

Usage:
  python scripts/census/build_jurisdictions.py --vintage <YYYY|auto> [--cache-dir <dir>] [--check]
  python scripts/census/build_jurisdictions.py --vintage <YYYY|auto> --list-places

Downloads go to the OS temp directory by default, never into the project.
The county-to-jurisdiction mapping, office titles, structure sources, time
zones, the fixed phase-1 list, appointed local offices (written to the
"jurisdictions" array of data/excluded.json), counties that belong to no
jurisdiction and elected city prosecutors (city_offices, written as records
with unit_type "city" after every county-level record) live in
scripts/census/crosswalk.json.

--list-places prints every place part that meets the 25,000 and 10% test in
a listed jurisdiction (plan 6.1 (b), without the MAX_PLACES cut) and writes
nothing.

Standard library only.
"""

import argparse
import datetime
import json
import math
import os
import re
import sys
import tempfile
import unicodedata
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CROSSWALK_PATH = os.path.join(HERE, "crosswalk.json")

BASE_URL = "https://www2.census.gov/programs-surveys/acs/summary_file/{y}/table-based-SF/"
TABLES = ["B01003", "B02001", "B02011", "B05003", "B05003D"]
USER_AGENT = "da-voter-guide-census-pipeline/1 (python urllib)"

# Citizen voting-age population: 18+ male native (009), 18+ male naturalized
# (011), 18+ female native (020), 18+ female naturalized (022).
CVAP_CELLS = ["009", "011", "020", "022"]

# The 50 states. DC (11) and Puerto Rico (72) do not elect a local prosecutor
# under a county structure and are left out.
STATE_FIPS = {
    "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO",
    "09": "CT", "10": "DE", "12": "FL", "13": "GA", "15": "HI", "16": "ID",
    "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA",
    "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS",
    "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ",
    "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK",
    "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN",
    "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
    "55": "WI", "56": "WY",
}

PLACE_MIN_POP = 25000
BIG_CITY_TOTAL = 250000
BIG_CITY_IN_JURISDICTION = 100000
MAX_PLACES = 12


# --------------------------------------------------------------------------
# Download
# --------------------------------------------------------------------------

def table_url(vintage, table):
    return (BASE_URL.format(y=vintage)
            + "data/5YRData/acsdt5y{y}-{t}.dat".format(y=vintage, t=table.lower()))


def geos_url(vintage):
    return BASE_URL.format(y=vintage) + "documentation/Geos{y}5YR.txt".format(y=vintage)


def default_cache_dir():
    return os.path.join(tempfile.gettempdir(), "da-voter-guide-acs")


def _inside_project(path):
    real = os.path.realpath(path)
    root = os.path.realpath(ROOT)
    return real == root or real.startswith(root + os.sep)


def download(url, dest, retries=3):
    """Download url to dest atomically. Returns dest."""
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return dest
    tmp = dest + ".part"
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
                while True:
                    chunk = resp.read(1 << 20)
                    if not chunk:
                        break
                    out.write(chunk)
            os.replace(tmp, dest)
            return dest
        except (urllib.error.URLError, OSError) as exc:  # pragma: no cover - network
            last = exc
            if os.path.exists(tmp):
                os.remove(tmp)
    raise RuntimeError("download failed: %s (%s)" % (url, last))


def url_exists(url):
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status == 200
    except urllib.error.HTTPError:
        return False


def resolve_vintage(arg, today=None):
    if arg != "auto":
        if not re.fullmatch(r"\d{4}", arg):
            raise SystemExit("--vintage must be YYYY or auto")
        return int(arg)
    today = today or datetime.date.today()
    for year in range(today.year, 2019, -1):
        if url_exists(table_url(year, "B01003")) and url_exists(geos_url(year)):
            return year
    raise SystemExit("no published ACS 5-year table-based Summary File found")


def ensure_files(vintage, cache_dir):
    vdir = os.path.join(cache_dir, str(vintage))
    os.makedirs(vdir, exist_ok=True)
    paths = {}
    for t in TABLES:
        url = table_url(vintage, t)
        paths[t] = download(url, os.path.join(vdir, url.rsplit("/", 1)[1]))
    url = geos_url(vintage)
    paths["geos"] = download(url, os.path.join(vdir, url.rsplit("/", 1)[1]))
    return paths


# --------------------------------------------------------------------------
# Parsing
# --------------------------------------------------------------------------

GEO_PREFIXES = ("0500000US", "1550000US", "1600000US")


def parse_estimate(text):
    """ACS estimate cell -> int, or None for empty and jam values (negative codes)."""
    text = text.strip()
    if text == "" or text.lower() in ("null", "n", "(x)"):
        return None
    try:
        val = int(text)
    except ValueError:
        val = int(round(float(text)))
    if val < 0:
        return None
    return val


def parse_moe(text):
    """ACS MOE cell -> int. -555555555 means the estimate is controlled (MOE 0).
    Other negative codes and empty cells -> None."""
    text = text.strip()
    if text == "" or text.lower() in ("null", "n", "(x)"):
        return None
    try:
        val = int(text)
    except ValueError:
        val = int(round(float(text)))
    if val == -555555555:
        return 0
    if val < 0:
        return None
    return val


def read_table(lines, columns, prefixes=GEO_PREFIXES):
    """Read a pipe-delimited .dat table.

    lines: iterable of text lines (header first). columns: column names to keep.
    Returns {GEO_ID: {column: value}} for rows whose GEO_ID starts with one of
    prefixes. Estimate columns (_E) use parse_estimate, MOE columns (_M) parse_moe.
    """
    it = iter(lines)
    header = next(it).rstrip("\r\n").split("|")
    if header[0] != "GEO_ID":
        raise ValueError("unexpected header: %r" % header[:3])
    idx = {}
    for col in columns:
        if col not in header:
            raise ValueError("column %s missing from table" % col)
        idx[col] = header.index(col)
    out = {}
    for line in it:
        if not line.startswith(prefixes):
            continue
        parts = line.rstrip("\r\n").split("|")
        row = {}
        for col, i in idx.items():
            cell = parts[i] if i < len(parts) else ""
            row[col] = parse_moe(cell) if "_M" in col else parse_estimate(cell)
        out[parts[0]] = row
    return out


def read_geos(lines):
    """Geos file -> {GEO_ID: {"sumlevel", "state", "county", "place", "name"}}
    for summary levels 050, 155, 160 (component 00)."""
    it = iter(lines)
    header = next(it).rstrip("\r\n").split("|")
    col = {name: header.index(name) for name in
           ("SUMLEVEL", "COMPONENT", "STATE", "COUNTY", "PLACE", "GEO_ID", "NAME")}
    out = {}
    for line in it:
        parts = line.rstrip("\r\n").split("|")
        if len(parts) <= col["NAME"]:
            continue
        if parts[col["SUMLEVEL"]] not in ("050", "155", "160") or parts[col["COMPONENT"]] != "00":
            continue
        out[parts[col["GEO_ID"]]] = {
            "sumlevel": parts[col["SUMLEVEL"]],
            "state": parts[col["STATE"]],
            "county": parts[col["COUNTY"]],
            "place": parts[col["PLACE"]],
            "name": parts[col["NAME"]],
        }
    return out


def _open_lines(path):
    return open(path, "r", encoding="utf-8", newline="")


PLACE_SUFFIXES = [
    " consolidated government (balance)", " metropolitan government (balance)",
    " unified government (balance)", " city and borough", " city (balance)",
    " (balance)", " city", " town", " village", " borough", " CDP",
    " municipality", " charter township", " township", " urban county",
    " metro township", " comunidad", " zona urbana", " plantation",
]


def clean_place_name(name):
    """'Kailua CDP (Honolulu County), Hawaii' -> 'Kailua';
    'Los Angeles County (part), Long Beach city, California' -> 'Long Beach'."""
    parts = [p.strip() for p in name.split(",")]
    if len(parts) >= 3 and parts[0].endswith("(part)"):
        parts = parts[1:]
    base = parts[0]
    base = re.sub(r"\s*\([^)]*County\)$", "", base)
    for suf in PLACE_SUFFIXES:
        if base.endswith(suf) and len(base) > len(suf):
            base = base[: -len(suf)]
            break
    return base


def clean_county_name(name):
    """'Santa Clara County, California' -> 'Santa Clara County'."""
    return name.rsplit(",", 1)[0].strip()


def slugify(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return re.sub(r"-{2,}", "-", text)


def load_acs(paths):
    """Return (counties, place_parts, place_totals) dictionaries."""
    cols = {
        "B01003": ["B01003_E001"],
        "B02001": ["B02001_E005"],
        "B02011": ["B02011_E001"],
        "B05003": ["B05003_E%s" % c for c in CVAP_CELLS],
        "B05003D": (["B05003D_E%s" % c for c in CVAP_CELLS]
                    + ["B05003D_M%s" % c for c in CVAP_CELLS]),
    }
    data = {}
    for t, c in cols.items():
        with _open_lines(paths[t]) as fh:
            data[t] = read_table(fh, c)
    with _open_lines(paths["geos"]) as fh:
        geos = read_geos(fh)
    return assemble(data, geos)


def census_fields(data, geo_id):
    """The counts behind a census block for one geography (a county or a
    whole place): totals, Asian alone, Asian alone or in combination, CVAP,
    Asian CVAP and the sum of the squared Asian CVAP cell MOEs."""
    acv = data["B05003D"].get(geo_id, {})
    moes = [acv.get("B05003D_M%s" % c) for c in CVAP_CELLS]
    return {
        "total_pop": data["B01003"][geo_id]["B01003_E001"],
        "asian_alone": data["B02001"].get(geo_id, {}).get("B02001_E005"),
        "asian_aoic": data["B02011"].get(geo_id, {}).get("B02011_E001"),
        "cvap_total": _sum_cells(data["B05003"].get(geo_id, {}), "B05003_E"),
        "asian_cvap": _sum_cells(acv, "B05003D_E"),
        "asian_cvap_moe_sq": (None if any(m is None for m in moes)
                              else sum(m * m for m in moes)),
    }


def assemble(data, geos):
    counties, parts, totals = {}, {}, {}
    pop = data["B01003"]
    for geo_id, g in geos.items():
        if g["state"] not in STATE_FIPS:
            continue
        if geo_id not in pop:
            continue
        total = pop[geo_id]["B01003_E001"]
        asian = data["B02001"].get(geo_id, {}).get("B02001_E005")
        if g["sumlevel"] == "050":
            fips = g["state"] + g["county"]
            rec = {"fips": fips, "state": STATE_FIPS[g["state"]],
                   "name_en": clean_county_name(g["name"])}
            rec.update(census_fields(data, geo_id))
            counties[fips] = rec
        elif g["sumlevel"] == "155":
            key = (g["state"] + g["place"], g["state"] + g["county"])
            parts[key] = {"pop": total, "asian": asian, "name_en": clean_place_name(g["name"])}
        elif g["sumlevel"] == "160":
            # "census" feeds city prosecutor records (whole place, level 160).
            totals[g["state"] + g["place"]] = {"pop": total, "name_en": clean_place_name(g["name"]),
                                               "census": census_fields(data, geo_id)}
    return counties, parts, totals


def _sum_cells(row, prefix):
    vals = [row.get(prefix + c) for c in CVAP_CELLS]
    if any(v is None for v in vals):
        return None
    return sum(vals)


# --------------------------------------------------------------------------
# Aggregation, inclusion and ranking
# --------------------------------------------------------------------------

def share_ok(asian, total):
    """Asian alone share >= 10%, exact integer arithmetic."""
    return asian is not None and total and asian * 10 >= total


def ratio(num, den, digits=4):
    if num is None or not den:
        return None
    return round(num / den, digits)


def combine_moe(moe_squares):
    """Square root of the sum of squared MOEs (squares supplied)."""
    if any(m is None for m in moe_squares):
        return None
    return int(round(math.sqrt(sum(moe_squares))))


def sum_or_none(values):
    values = list(values)
    if any(v is None for v in values):
        return None
    return sum(values)


def aggregate_census(members):
    """members: list of county records. Returns the census block plus the
    unrounded values used for ranking."""
    total = sum_or_none(m["total_pop"] for m in members)
    asian = sum_or_none(m["asian_alone"] for m in members)
    aoic = sum_or_none(m["asian_aoic"] for m in members)
    cvap = sum_or_none(m["cvap_total"] for m in members)
    acvap = sum_or_none(m["asian_cvap"] for m in members)
    moe = combine_moe([m["asian_cvap_moe_sq"] for m in members])
    return {
        "total_pop": total,
        "asian_alone": asian, "asian_alone_share": ratio(asian, total),
        "asian_aoic": aoic, "asian_aoic_share": ratio(aoic, total),
        "cvap_total": cvap,
        "asian_cvap": acvap, "asian_cvap_moe": moe,
        "asian_cvap_share": ratio(acvap, cvap),
    }


def check_member_sums(census, members):
    """Raise AssertionError unless the census block equals the sum of members."""
    for key in ("total_pop", "asian_alone", "asian_aoic", "cvap_total", "asian_cvap"):
        expect = sum_or_none(m[key] for m in members)
        if census[key] != expect:
            raise AssertionError("%s: %r != sum of members %r" % (key, census[key], expect))
    expect_moe = combine_moe([m["asian_cvap_moe_sq"] for m in members])
    if census["asian_cvap_moe"] != expect_moe:
        raise AssertionError("asian_cvap_moe mismatch")


def jurisdiction_places(fips_list, parts, totals):
    """Aggregate place parts across member counties.
    Returns list of dicts sorted by pop_in_jurisdiction desc, geoid asc."""
    fset = set(fips_list)
    agg = {}
    for (place, county), p in parts.items():
        if county not in fset or p["pop"] is None:
            continue
        a = agg.setdefault(place, {"pop": 0, "asian": 0, "asian_known": True})
        a["pop"] += p["pop"]
        if p["asian"] is None:
            a["asian_known"] = False
        else:
            a["asian"] += p["asian"]
    out = []
    for place, a in agg.items():
        t = totals.get(place, {})
        out.append({
            "geoid": place,
            "name_en": t.get("name_en") or place,
            "pop_total": t.get("pop"),
            "pop_in_jurisdiction": a["pop"],
            "asian_in_jurisdiction": a["asian"] if a["asian_known"] else None,
        })
    out.sort(key=lambda r: (-r["pop_in_jurisdiction"], r["geoid"]))
    return out


def is_qualifying_place(p):
    return (p["pop_in_jurisdiction"] >= PLACE_MIN_POP
            and share_ok(p["asian_in_jurisdiction"], p["pop_in_jurisdiction"]))


def is_big_city(p):
    return (p["pop_total"] is not None and p["pop_total"] >= BIG_CITY_TOTAL
            and p["pop_in_jurisdiction"] >= BIG_CITY_IN_JURISDICTION)


def classify(unit):
    """unit has census (with total_pop, asian_alone) and _places (aggregated).
    Sets unit['_rule'], unit['_tier'] and helper flags. Returns False when the
    unit does not qualify."""
    c = unit["census"]
    a = share_ok(c["asian_alone"], c["total_pop"])
    qualifying = [p for p in unit["_places"] if is_qualifying_place(p)]
    b = bool(qualifying)
    unit["_qualifying_places"] = qualifying
    big = [p for p in unit["_places"] if is_big_city(p)]
    unit["_big"] = big
    unit["_big_asian"] = any(share_ok(p["asian_in_jurisdiction"], p["pop_in_jurisdiction"])
                             for p in big)
    if a:
        unit["_rule"] = "jurisdiction_share"
        unit["_tier"] = 1 if big else 2
    elif b:
        unit["_rule"] = "place_share"
        unit["_tier"] = 3
    else:
        return False
    return True


def _share_value(unit):
    c = unit["census"]
    return c["asian_alone"] / c["total_pop"]


def _cvap(unit):
    v = unit["census"]["asian_cvap"]
    return v if v is not None else -1


def competition_rank(values, reverse=True):
    """Standard competition ranking (1224). values: list of (key, value)."""
    ordered = sorted(values, key=lambda kv: kv[1], reverse=reverse)
    ranks = {}
    prev, prev_rank = object(), 0
    for i, (k, v) in enumerate(ordered, start=1):
        if v != prev:
            prev_rank = i
            prev = v
        ranks[k] = prev_rank
    return ranks


def rank_units(units):
    """Order units by plan section 6.2 and assign tier-local helper fields.
    Returns the sorted list; unit['_rank'] is set (1-based, continuous)."""
    t1 = [u for u in units if u["_tier"] == 1]
    t2 = [u for u in units if u["_tier"] == 2]
    t3 = [u for u in units if u["_tier"] == 3]
    t1.sort(key=lambda u: (-_share_value(u), -_cvap(u), u["id"]))
    share_r = competition_rank([(u["id"], _share_value(u)) for u in t2])
    cvap_r = competition_rank([(u["id"], _cvap(u)) for u in t2])
    for u in t2:
        u["_score"] = share_r[u["id"]] + cvap_r[u["id"]]
    # Ties: the plan puts 2027/2028 elections first, but no election year is
    # verified in this package, so ties fall through to Asian CVAP.
    t2.sort(key=lambda u: (u["_score"], -_cvap(u), u["id"]))
    t3.sort(key=lambda u: (0 if u["_big_asian"] else 1, -_cvap(u), u["id"]))
    ordered = t1 + t2 + t3
    for i, u in enumerate(ordered, start=1):
        u["_rank"] = i
    return ordered


# --------------------------------------------------------------------------
# Crosswalk
# --------------------------------------------------------------------------

def load_crosswalk(path=CROSSWALK_PATH):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def county_base_name(name):
    for suf in (" County", " Parish", " Borough", " Census Area", " Municipality",
                " city and borough", " Planning Region"):
        if name.endswith(suf):
            return name[: -len(suf)], False
    if name.endswith(" city"):
        return name[: -len(" city")], True
    return name, False


def build_units(counties, crosswalk, excluded_states):
    """Group counties into jurisdiction units. Returns (units, problems)."""
    explicit = {}
    units = []
    problems = []
    # Counties of appointed offices and skipped counties never form a unit.
    for entry in crosswalk.get("appointed_offices", []):
        for f in entry["counties"]:
            if f in explicit:
                problems.append("county %s mapped twice" % f)
            explicit[f] = None
    for entry in crosswalk.get("skip_counties", []):
        if entry["fips"] in explicit:
            problems.append("county %s mapped twice" % entry["fips"])
        explicit[entry["fips"]] = None
    for entry in crosswalk["jurisdictions"]:
        for f in entry["counties"]:
            if f in explicit:
                problems.append("county %s mapped twice" % f)
            explicit[f] = entry["id"]
        units.append({"_entry": entry, "id": entry["id"], "_fips": sorted(entry["counties"])})
    # Default units: one per remaining county.
    base_counts = {}
    for f, c in counties.items():
        base, _ = county_base_name(c["name_en"])
        base_counts[(c["state"], slugify(base))] = base_counts.get((c["state"], slugify(base)), 0) + 1
    for f in sorted(counties):
        c = counties[f]
        if f in explicit or c["state"] in excluded_states:
            continue
        base, is_city = county_base_name(c["name_en"])
        slug = slugify(base)
        if is_city and base_counts[(c["state"], slug)] > 1:
            slug += "-city"
        units.append({"_entry": None, "id": "%s-%s" % (c["state"].lower(), slug), "_fips": [f]})
    seen = set()
    for u in units:
        if u["id"] in seen:
            problems.append("duplicate jurisdiction id %s" % u["id"])
        seen.add(u["id"])
        for f in u["_fips"]:
            if f not in counties:
                problems.append("%s: county %s not in ACS data" % (u["id"], f))
    return units, problems


def finish_unit(u, counties, crosswalk, sources_by_id):
    """Fill descriptive fields for a qualifying unit from the crosswalk."""
    members = [counties[f] for f in u["_fips"]]
    state = members[0]["state"]
    scfg = crosswalk["states"].get(state, {})
    e = u["_entry"]
    if e is not None:
        name = e["name_en"]
        display = e.get("display_name_en", name)
        office = e.get("office_title_code", scfg.get("office_title_code"))
        office_en = e.get("office_title_en")
        unit_type = e["unit_type"]
        district = e.get("district_name_en")
        status = e["structure_status"]
        src = list(e.get("src", []))
        structure_v = e.get("structure", unit_type if unit_type != "county" else "single_county")
        tz = e.get("tz")
    else:
        name = members[0]["name_en"]
        display = name
        office = scfg.get("office_title_code")
        office_en = scfg.get("office_title_en")
        unit_type = "county"
        district = None
        if scfg.get("default") == "single_county" and scfg.get("src"):
            status = scfg.get("status", "verified")
            src = list(scfg["src"])
        else:
            status = "unverified"
            src = []
        structure_v = "single_county"
        tz = None
    if tz is None:
        tzs = sorted({crosswalk.get("tz_by_county", {}).get(f, scfg.get("tz")) for f in u["_fips"]})
        tz = tzs[0] if len(tzs) == 1 else None
    if status == "unverified":
        structure = {"v": None, "src": [], "status": "unverified"}
    else:
        structure = {"v": structure_v, "src": src, "status": status}
    used = []
    for sid in structure["src"]:
        if sid not in sources_by_id:
            raise SystemExit("%s: unknown source id %s in crosswalk" % (u["id"], sid))
        used.append(sources_by_id[sid])
    c = u["census"]
    big = u["_big"]
    major = None
    if big:
        m = big[0]
        major = {"geoid": m["geoid"], "name_en": m["name_en"], "pop_total": m["pop_total"],
                 "pop_in_jurisdiction": m["pop_in_jurisdiction"]}
    places = [{"geoid": p["geoid"], "name_en": p["name_en"],
               "pop_in_jurisdiction": p["pop_in_jurisdiction"],
               "asian_alone_share": ratio(p["asian_in_jurisdiction"], p["pop_in_jurisdiction"])}
              for p in u["_qualifying_places"][:MAX_PLACES]]
    phase1 = crosswalk.get("phase1", {})
    out = {
        "id": u["id"],
        "state": state,
        "name_en": name,
        "display_name_en": display,
        "office_title_code": office,
    }
    if office == "other":
        out["office_title_en"] = office_en
    out.update({
        "unit_type": unit_type,
        "district_name_en": district,
        "counties": [{"fips": m["fips"], "name_en": m["name_en"]} for m in members],
        "structure": structure,
        "tz": tz,
        "inclusion": {"rule": u["_rule"], "qualifying_places": len(u["_qualifying_places"])},
        "priority": {"tier": u["_tier"], "rank": u["_rank"],
                     "phase1": u["id"] in phase1, "research_pkg": phase1.get(u["id"])},
        "census": c,
        "major_city": major,
        "places": places,
        "sources": used,
    })
    return out


CITY_OFFICE_TITLES = ("city_attorney", "city_prosecutor")


def compute_cities(records, counties, parts, totals, crosswalk, sources_by_id):
    """City prosecutor records (plan-round3 2.3 and 2.4).

    records: the county-level records in rank order. Each crosswalk
    city_offices entry becomes one record. Its census block is the whole
    place (summary level 160); its counties are every county holding part of
    the place (level 155); its time zone is the parent's. The city's part in
    the parent must pass the place test of plan 6.1 (b), and the parent must
    be the listed jurisdiction holding most of the city's residents. Cities
    are ranked after the last county rank by Asian CVAP, descending, then
    place GEOID. Returns (city records, problems)."""
    by_id = {r["id"]: r for r in records}
    taken = set(by_id) | {e["id"] for e in crosswalk.get("appointed_offices", [])}
    built, problems = [], []
    for e in crosswalk.get("city_offices", []):
        cid, geoid, parent_id = e["id"], e["place_geoid"], e["parent_id"]
        if cid in taken:
            problems.append("city %s: id is already used by another record" % cid)
            continue
        taken.add(cid)
        place = totals.get(geoid)
        if place is None or place.get("census") is None:
            problems.append("city %s: place GEOID %s is not in the ACS data" % (cid, geoid))
            continue
        if STATE_FIPS.get(geoid[:2]) != e["state"]:
            problems.append("city %s: place GEOID %s is not in %s" % (cid, geoid, e["state"]))
            continue
        if e["office_title_code"] not in CITY_OFFICE_TITLES:
            problems.append("city %s: office_title_code must be one of %s"
                            % (cid, ", ".join(CITY_OFFICE_TITLES)))
            continue
        parent = by_id.get(parent_id)
        if parent is None:
            problems.append("city %s: parent_id %s is not on the jurisdiction list" % (cid, parent_id))
            continue
        if parent["state"] != e["state"]:
            problems.append("city %s: parent_id %s is in another state" % (cid, parent_id))
            continue
        parent_fips = [c["fips"] for c in parent["counties"]]
        part = next((p for p in jurisdiction_places(parent_fips, parts, totals)
                     if p["geoid"] == geoid), None)
        if part is None or not is_qualifying_place(part):
            pop = part["pop_in_jurisdiction"] if part else 0
            share = ratio(part["asian_in_jurisdiction"], pop) if part else None
            problems.append("city %s: its part in %s (population %s, Asian alone share %s) fails "
                            "the test of at least 25,000 residents and 10%% Asian alone"
                            % (cid, parent_id, pop, share))
            continue
        in_unit = {}
        for r in records:
            n = sum((parts.get((geoid, c["fips"])) or {}).get("pop") or 0 for c in r["counties"])
            if n:
                in_unit[r["id"]] = n
        most = max(in_unit.values())
        if in_unit[parent_id] < most:
            other = min(k for k, v in in_unit.items() if v == most)
            problems.append("city %s: more of its residents live in %s (%d) than in parent_id %s (%d)"
                            % (cid, other, most, parent_id, in_unit[parent_id]))
            continue
        src = list(e.get("src", []))
        unknown = [s for s in src if s not in sources_by_id]
        if not src or unknown:
            problems.append("city %s: needs official sources; unknown source ids: %s"
                            % (cid, ", ".join(unknown) or "none listed"))
            continue
        fips = sorted(c for (pl, c), p in parts.items() if pl == geoid and p["pop"])
        if any(f not in counties for f in fips):
            problems.append("city %s: a county of place %s is not in the ACS data" % (cid, geoid))
            continue
        built.append({
            "id": cid,
            "state": e["state"],
            "name_en": e["name_en"],
            "display_name_en": e["display_name_en"],
            "office_title_code": e["office_title_code"],
            "unit_type": "city",
            "case_scope": "misdemeanor_only",
            "parent_id": parent_id,
            "place": {"geoid": geoid, "name_en": place["name_en"]},
            "district_name_en": None,
            "counties": [{"fips": f, "name_en": counties[f]["name_en"]} for f in fips],
            "structure": {"v": "city", "src": src, "status": "verified"},
            "tz": parent["tz"],
            "inclusion": {"rule": "city_prosecutor", "qualifying_places": 1},
            "priority": {"tier": None, "rank": None, "phase1": False, "research_pkg": None},
            "census": aggregate_census([place["census"]]),
            "major_city": None,
            "places": [],
            "sources": [sources_by_id[s] for s in src],
        })
    built.sort(key=lambda r: (-(r["census"]["asian_cvap"] if r["census"]["asian_cvap"] is not None
                                else -1), r["place"]["geoid"], r["id"]))
    for i, r in enumerate(built, start=len(records) + 1):
        r["priority"]["rank"] = i
    return built, problems


def list_places(counties, parts, totals, crosswalk):
    """Every qualifying place part of every listed jurisdiction, without the
    MAX_PLACES cut. Rows are (jurisdiction id, geoid, name, population in the
    jurisdiction, Asian alone share), ordered by state, jurisdiction rank and
    population. Returns (rows, number of jurisdictions, problems)."""
    ordered, problems = qualifying_units(counties, parts, totals, crosswalk)
    rows, units = [], 0
    for u in sorted(ordered, key=lambda u: (u["id"][:2], u["_rank"])):
        if u["_qualifying_places"]:
            units += 1
        for p in u["_qualifying_places"]:
            rows.append((u["id"], p["geoid"], p["name_en"], p["pop_in_jurisdiction"],
                         ratio(p["asian_in_jurisdiction"], p["pop_in_jurisdiction"])))
    return rows, units, problems


def compute_appointed(counties, crosswalk):
    """Appointed local offices -> (records for excluded.json, problems).

    Each record carries the census figures of its member counties so the
    not-covered page can show them. These offices are never ranked."""
    sources_by_id = {s["id"]: s for s in crosswalk["sources"]}
    out, problems = [], []
    for entry in crosswalk.get("appointed_offices", []):
        missing = [f for f in entry["counties"] if f not in counties]
        if missing:
            problems.append("%s: county %s not in ACS data" % (entry["id"], ", ".join(missing)))
            continue
        src = sources_by_id.get(entry.get("source_id"))
        if src is None:
            problems.append("%s: unknown source id %s" % (entry["id"], entry.get("source_id")))
            continue
        members = [counties[f] for f in sorted(entry["counties"])]
        if {m["state"] for m in members} != {entry["state"]}:
            problems.append("%s: counties are not all in %s" % (entry["id"], entry["state"]))
            continue
        c = aggregate_census(members)
        out.append({
            "id": entry["id"],
            "state": entry["state"],
            "name_en": entry["name_en"],
            "reason_code": entry["reason_code"],
            "source": src,
            "census": {"total_pop": c["total_pop"],
                       "asian_alone_share": c["asian_alone_share"],
                       "asian_cvap": c["asian_cvap"]},
        })
    out.sort(key=lambda r: (r["state"], r["id"]))
    return out, problems


def qualifying_units(counties, parts, totals, crosswalk):
    """Group counties into units, aggregate, apply plan 6.1 and rank by 6.2.
    Returns (ordered qualifying units, problems)."""
    excluded_states = {e["state"] for e in crosswalk["excluded_states"]}
    units, problems = build_units(counties, crosswalk, excluded_states)
    qualifying = []
    for u in units:
        if any(f not in counties for f in u["_fips"]):
            continue
        members = [counties[f] for f in u["_fips"]]
        states = {m["state"] for m in members}
        if len(states) != 1:
            problems.append("%s spans states %s" % (u["id"], sorted(states)))
            continue
        u["census"] = aggregate_census(members)
        check_member_sums(u["census"], members)
        u["_places"] = jurisdiction_places(u["_fips"], parts, totals)
        if u["census"]["total_pop"] and classify(u):
            qualifying.append(u)
    return rank_units(qualifying), problems


def compute(counties, parts, totals, crosswalk):
    """Return (jurisdiction records, excluded records, problems).

    County-level records come first in rank order; city prosecutor records
    from crosswalk city_offices follow them (plan-round3 2.3)."""
    excluded_cfg = {e["state"]: e for e in crosswalk["excluded_states"]}
    ordered, problems = qualifying_units(counties, parts, totals, crosswalk)
    sources_by_id = {s["id"]: s for s in crosswalk["sources"]}
    records = [finish_unit(u, counties, crosswalk, sources_by_id) for u in ordered]
    ids = {r["id"] for r in records}
    for e in crosswalk.get("appointed_offices", []):
        if e["id"] in ids:
            problems.append("appointed office %s is also a jurisdiction" % e["id"])
    for pid in sorted(crosswalk.get("phase1", {})):
        if pid not in ids:
            problems.append("phase1 id %s is not in the computed list" % pid)
    for r in records:
        if r["tz"] is None:
            problems.append("%s: no time zone" % r["id"])
        if r["office_title_code"] is None:
            problems.append("%s: no office title" % r["id"])
    cities, more = compute_cities(records, counties, parts, totals, crosswalk, sources_by_id)
    problems += more
    records = records + cities
    # Excluded states: county-level test.
    excluded = []
    for st in sorted(excluded_cfg):
        cfg = excluded_cfg[st]
        rows = []
        for f in sorted(counties):
            c = counties[f]
            if c["state"] != st:
                continue
            u = {"id": f, "census": aggregate_census([c]),
                 "_places": jurisdiction_places([f], parts, totals)}
            if not classify(u):
                continue
            rows.append({"fips": f, "name_en": c["name_en"],
                         "asian_alone_share": u["census"]["asian_alone_share"],
                         "rule": u["_rule"],
                         "_sort": -_share_value(u)})
        rows.sort(key=lambda r: (r["_sort"], r["fips"]))
        for r in rows:
            del r["_sort"]
        src = sources_by_id.get(cfg["source_id"])
        if src is None:
            raise SystemExit("excluded %s: unknown source id %s" % (st, cfg["source_id"]))
        excluded.append({"state": st, "reason_code": cfg["reason_code"],
                         "source": src, "qualifying_counties": rows})
    return records, excluded, problems


# --------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------

def dumps(obj):
    return json.dumps(obj, indent=2, ensure_ascii=False) + "\n"


def render(vintage, records, excluded, retrieved, excluded_jurisdictions=None):
    jur = {
        "schema_version": 1,
        "acs": {
            "dataset": "acs5", "vintage": vintage,
            "period": "%d-%d" % (vintage - 4, vintage),
            "retrieved": retrieved,
            "source_url": BASE_URL.format(y=vintage),
            "tables": list(TABLES),
        },
        "jurisdictions": records,
    }
    exc = {"schema_version": 1, "acs_vintage": vintage, "states": excluded,
           "jurisdictions": list(excluded_jurisdictions or [])}
    return dumps(jur), dumps(exc)


def read_text(path):
    if not os.path.exists(path):
        return None
    with open(path, "r", encoding="utf-8", newline="") as fh:
        return fh.read()


def previous_retrieved(old_text, vintage):
    """Keep the old retrieval date when the vintage is unchanged, so reruns are
    byte-for-byte reproducible."""
    if not old_text:
        return None
    try:
        old = json.loads(old_text)
        if old["acs"]["vintage"] == vintage:
            return old["acs"]["retrieved"]
    except (ValueError, KeyError, TypeError):
        return None
    return None


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--vintage", required=True, help="ACS 5-year vintage (YYYY) or auto")
    ap.add_argument("--cache-dir", default=None,
                    help="download cache (default: OS temp dir, never the project)")
    ap.add_argument("--check", action="store_true",
                    help="recompute and exit 1 if the data files would change; write nothing")
    ap.add_argument("--data", default=os.path.join(ROOT, "data"), help=argparse.SUPPRESS)
    ap.add_argument("--crosswalk", default=CROSSWALK_PATH, help=argparse.SUPPRESS)
    ap.add_argument("--report", action="store_true", help="print a summary table")
    ap.add_argument("--list-places", action="store_true",
                    help="print every qualifying place part as tab-separated rows; write nothing")
    args = ap.parse_args(argv)

    cache = args.cache_dir or default_cache_dir()
    if _inside_project(cache):
        print("refusing to cache downloads inside the project folder", file=sys.stderr)
        return 2
    vintage = resolve_vintage(args.vintage)
    paths = ensure_files(vintage, cache)
    counties, parts, totals = load_acs(paths)
    crosswalk = load_crosswalk(args.crosswalk)
    if args.list_places:
        rows, units, problems = list_places(counties, parts, totals, crosswalk)
        for p in problems:
            print("error: " + p, file=sys.stderr)
        print("jurisdiction_id\tgeoid\tname_en\tpop_in_jurisdiction\tasian_alone_share")
        for jid, geoid, name, pop, share in rows:
            print("%s\t%s\t%s\t%d\t%.4f" % (jid, geoid, name, pop, share))
        print("%d place parts in %d jurisdictions" % (len(rows), units), file=sys.stderr)
        return 1 if problems else 0
    records, excluded, problems = compute(counties, parts, totals, crosswalk)
    appointed, more = compute_appointed(counties, crosswalk)
    problems += more
    if problems:
        for p in problems:
            print("error: " + p, file=sys.stderr)
        return 1

    jpath = os.path.join(args.data, "jurisdictions.json")
    epath = os.path.join(args.data, "excluded.json")
    old_j = read_text(jpath)
    retrieved = previous_retrieved(old_j, vintage) or datetime.date.today().isoformat()
    jtext, etext = render(vintage, records, excluded, retrieved, appointed)
    cities = [r for r in records if r["unit_type"] == "city"]

    if args.report:
        for r in records:
            c = r["census"]
            tier = r["priority"]["tier"]
            print("%3d %-2s %-26s %-14s %9d %5.1f%% cvap %7s +- %5s %s" % (
                r["priority"]["rank"], "T%d" % tier if tier else "C", r["id"], r["inclusion"]["rule"],
                c["total_pop"], 100 * c["asian_alone_share"], c["asian_cvap"],
                c["asian_cvap_moe"], "P1" if r["priority"]["phase1"] else ""))

    if args.check:
        changed = [p for p, new in ((jpath, jtext), (epath, etext)) if read_text(p) != new]
        if changed:
            for p in changed:
                print("would change: %s" % os.path.relpath(p, ROOT), file=sys.stderr)
            return 1
        print("up to date: %d jurisdictions (%d city offices), %d excluded states, "
              "%d appointed offices" % (len(records), len(cities), len(excluded), len(appointed)))
        return 0
    write_text(jpath, jtext)
    write_text(epath, etext)
    tiers = {}
    for r in records:
        if r["priority"]["tier"] is not None:
            tiers[r["priority"]["tier"]] = tiers.get(r["priority"]["tier"], 0) + 1
    print("wrote %d jurisdictions (tiers %s, %d city offices), %d excluded states, "
          "%d appointed offices, ACS %d" % (len(records), dict(sorted(tiers.items())), len(cities),
                                            len(excluded), len(appointed), vintage))
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Validate the voter-guide data files against the schemas in docs/plan.md (section 5).

Usage:
  python scripts/validate_data.py [--only <kinds>] [--ids <id,...>] [--data <dir>] [--strict]
                                  [--today <YYYY-MM-DD>]

kinds: jurisdictions,states,excluded,elections,voting,candidates,evidence,scores,rubric
Exit code 0 on pass, 1 on failure. --strict turns warnings into failures and
adds the phase-1 file-existence check (only when "elections" is in scope).

Messages come in three levels: errors, warnings and notes. Notes never fail a
run, not even with --strict (plan-round3 3.3). --today sets the date notes are
judged against (default: today in UTC); tests use it.

Standard library only.
"""

import argparse
import datetime
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.join(os.path.dirname(HERE), "data")

KINDS = ["jurisdictions", "states", "excluded", "elections", "voting",
         "candidates", "evidence", "scores", "rubric"]
SINGLE_FILE_KINDS = {"jurisdictions": "jurisdictions.json", "states": "states.json",
                     "excluded": "excluded.json", "rubric": "rubric.json"}
DIR_KINDS = {"elections": "elections", "voting": "voting", "candidates": "candidates",
             "evidence": "evidence", "scores": "scores"}

# ---- identifiers and enums (plan section 5) --------------------------------

JID_RE = re.compile(r"^[a-z]{2}-[a-z0-9-]{1,40}$")
SOURCE_ID_RE = re.compile(r"^[a-z0-9_-]{1,40}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
URL_RE = re.compile(r"^https?://[^\s]+$")
TZ_RE = re.compile(r"^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$")
FIPS_RE = re.compile(r"^\d{5}$")
PLACE_RE = re.compile(r"^\d{7}$")
LANG_RE = re.compile(r"^[a-z]{2,3}(-[a-z0-9]{2,8})*$")
STATE_RE = re.compile(r"^[A-Z]{2}$")

SV_STATUS = {"verified", "secondary", "unverified"}
# Coverage level of an elections file (plan-round2 4.2); absent means "full".
COVERAGE = {"full", "basic"}
SOURCE_TIER = {"official", "secondary"}
# City prosecutor offices (plan-round3 2.3) use their own codes, unit type,
# structure and inclusion rule.
CITY_OFFICE_TITLE = {"city_attorney", "city_prosecutor"}
OFFICE_TITLE = {"district_attorney", "states_attorney", "commonwealths_attorney",
                "prosecuting_attorney", "county_attorney", "criminal_district_attorney",
                "state_attorney", "district_attorney_general", "other"} | CITY_OFFICE_TITLE
UNIT_TYPE = {"county", "county_plus_cities", "multi_county_district", "consolidated_city_county", "city"}
STRUCTURE = {"single_county", "county_plus_cities", "multi_county_district",
             "consolidated_city_county", "city"}
INCLUSION_RULE = {"jurisdiction_share", "place_share", "city_prosecutor"}
# Optional jurisdiction field; absent means "felony_and_misdemeanor".
CASE_SCOPE = {"felony_and_misdemeanor", "misdemeanor_only"}
RESEARCH_PKG = {"west", "east", None}
ELECTION_SYSTEM = {"partisan_primary_general", "top_two_primary", "nonpartisan_majority_primary",
                   "nonpartisan_general_only", "other"}
PRIMARY_ACCESS = {"closed", "semi_closed", "open", "top_two", "nonpartisan", "not_applicable"}
CYCLE_NOTE = {"presidential_years", "midterm_years", "odd_years", "mixed"}
REASON_CODE = {"appointed_by_governor", "appointed_by_attorney_general",
               "statewide_prosecution", "appointed_other"}
# Reason codes for a single local office left out of coverage (plan section 21.1).
JURISDICTION_REASON_CODE = REASON_CODE | {"appointed_by_mayor"}
CONTEST_TYPE = ["primary_runoff", "primary", "general_runoff", "general", "special", "recall"]
KEY_DATE_KIND = {"registration_deadline", "registration_deadline_online", "party_change_deadline",
                 "mail_ballot_request_deadline", "mail_ballots_sent", "mail_ballot_return_deadline",
                 "early_voting_start", "early_voting_end", "election_day",
                 "candidate_filing_deadline"}
NOTE_CODE = {"postmarked_by", "received_by", "in_person_only", "online_only",
             "same_day_registration_available", None}
HISTORY_KIND = {"regular", "special", "recall"}
VOTE_SYSTEM = {"plurality", "majority", "rcv"}
TERM_LIMIT = {"none", "two_terms", "other"}
MAIL_METHOD = {"all_mail", "no_excuse", "excuse_required", "none"}
ID_RULE = {"no_id_most_voters", "id_requested", "photo_id_requested", "photo_id_required",
           "signature_match"}
LIST_STATUS = {"none_yet", "preliminary", "official_filed", "official_certified"}
# Party codes for candidates (plan section 21.5). History keeps official party names.
PARTY_CODE = {"DEM", "REP", "LIB", "GRN", "IND", "NPP", "WFP", "CON", "OTH"}
CANDIDATE_STATUS = {"incumbent_undeclared", "declared", "filed", "qualified", "withdrawn",
                    "disqualified"}
DIMENSIONS = {"bail", "diversion", "low_level", "enhancements", "juvenile", "death_penalty",
              "police_accountability", "hate_crimes"}
EVIDENCE_TYPE = {"A", "B", "C", "D"}
QUOTE_CHECK = {"passed", "failed", "not_run"}
ADDED_BY = {"research", "pipeline"}
SCORE_STATUS = {"draft", "reviewed"}
CONFIDENCE = {"high", "medium", "low", None}
RUBRIC_GROUP = {"composite", "standalone"}
RUBRIC_APPLIES = {"all", "death_penalty_states"}
EXCLUDED_STATES = {"NJ", "CT", "DE", "AK", "RI"}
MAX_QUOTE_WORDS = 25

STATE_FIPS = {
    "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT",
    "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL",
    "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD",
    "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE",
    "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND",
    "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
    "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
    "55": "WI", "56": "WY",
}


class Report:
    def __init__(self, today=None):
        self.errors = []
        self.warnings = []
        # Notes point at upkeep that is due; they never fail a run (plan-round3 3.3).
        self.notes = []
        self.today = today or datetime.datetime.now(datetime.timezone.utc).date().isoformat()

    def error(self, where, msg):
        self.errors.append("%s: %s" % (where, msg))

    def warn(self, where, msg):
        self.warnings.append("%s: %s" % (where, msg))

    def note(self, where, msg):
        self.notes.append("%s: %s" % (where, msg))


class Ctx:
    """Per-file context: report, file label and the file's source ids."""

    def __init__(self, report, label, source_ids=None, sources_by_id=None):
        self.r = report
        self.label = label
        self.source_ids = source_ids if source_ids is not None else set()
        self.sources_by_id = sources_by_id or {}

    def error(self, path, msg):
        self.r.error("%s: %s" % (self.label, path) if path else self.label, msg)

    def warn(self, path, msg):
        self.r.warn("%s: %s" % (self.label, path) if path else self.label, msg)

    def note(self, path, msg):
        self.r.note("%s: %s" % (self.label, path) if path else self.label, msg)


# ---- primitive checks ------------------------------------------------------

def is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def is_num(v):
    return (isinstance(v, (int, float))) and not isinstance(v, bool)


def valid_date(s):
    if not isinstance(s, str) or not DATE_RE.match(s):
        return False
    try:
        datetime.date.fromisoformat(s)
    except ValueError:
        return False
    return True


def need(ctx, obj, path, key, kind=None, enum=None, nullable=False):
    """Check that obj[key] exists (and optionally its type or enum). Returns the value."""
    if not isinstance(obj, dict):
        ctx.error(path, "expected an object")
        return None
    if key not in obj:
        ctx.error(path, "missing required field '%s'" % key)
        return None
    v = obj[key]
    p = "%s.%s" % (path, key) if path else key
    if v is None:
        if not nullable and not (enum is not None and None in enum):
            ctx.error(p, "must not be null")
        return None
    if enum is not None and v not in enum:
        ctx.error(p, "value %r not in %s" % (v, sorted(x for x in enum if x is not None)))
        return v
    if kind == "str" and not isinstance(v, str):
        ctx.error(p, "expected a string")
    elif kind == "int" and not is_int(v):
        ctx.error(p, "expected an integer")
    elif kind == "num" and not is_num(v):
        ctx.error(p, "expected a number")
    elif kind == "bool" and not isinstance(v, bool):
        ctx.error(p, "expected true or false")
    elif kind == "list" and not isinstance(v, list):
        ctx.error(p, "expected an array")
    elif kind == "dict" and not isinstance(v, dict):
        ctx.error(p, "expected an object")
    elif kind == "date" and not valid_date(v):
        ctx.error(p, "expected a date YYYY-MM-DD, got %r" % (v,))
    elif kind == "url" and not (isinstance(v, str) and URL_RE.match(v)):
        ctx.error(p, "expected an http(s) URL")
    return v


def check_source(ctx, s, path):
    if not isinstance(s, dict):
        ctx.error(path, "source must be an object")
        return None
    sid = need(ctx, s, path, "id", "str")
    if isinstance(sid, str) and not SOURCE_ID_RE.match(sid):
        ctx.error(path + ".id", "malformed source id %r" % sid)
    need(ctx, s, path, "url", "url")
    need(ctx, s, path, "title", "str")
    need(ctx, s, path, "publisher", "str")
    need(ctx, s, path, "tier", enum=SOURCE_TIER)
    if "retrieved" not in s:
        ctx.error(path, "missing required field 'retrieved'")
    elif not valid_date(s["retrieved"]):
        ctx.error(path + ".retrieved", "retrieved must be a date YYYY-MM-DD, got %r" % (s["retrieved"],))
    if "archived_url" in s and s["archived_url"] is not None:
        if not (isinstance(s["archived_url"], str) and URL_RE.match(s["archived_url"])):
            ctx.error(path + ".archived_url", "expected null or an http(s) URL")
    return sid


def check_sources(ctx, arr, path):
    """Validate a sources array; sets ctx.source_ids and ctx.sources_by_id."""
    ids = set()
    by_id = {}
    if not isinstance(arr, list):
        ctx.error(path, "sources must be an array")
        return ids
    for i, s in enumerate(arr):
        sid = check_source(ctx, s, "%s[%d]" % (path, i))
        if isinstance(sid, str):
            if sid in ids:
                ctx.error("%s[%d].id" % (path, i), "duplicate source id %r" % sid)
            ids.add(sid)
            by_id[sid] = s
    ctx.source_ids = ids
    ctx.sources_by_id = by_id
    return ids


def check_sv(ctx, obj, path, value_check=None, allow_unverified_value=False, required=True):
    """Check a sourced value {"v", "src", "status"}.

    value_check(ctx, path, v) validates a non-null v.
    allow_unverified_value: True for any value (next_election.cycle, plan 5.4),
    or a set of the only non-null values allowed while unverified
    (candidates list_status, plan 21.2).
    """
    if obj is None:
        if required:
            ctx.error(path, "missing sourced value")
        return None
    if not isinstance(obj, dict):
        ctx.error(path, "sourced value must be an object {v, src, status}")
        return None
    for k in ("v", "src", "status"):
        if k not in obj:
            ctx.error(path, "sourced value missing '%s'" % k)
            return None
    v, src, status = obj["v"], obj["src"], obj["status"]
    if status not in SV_STATUS:
        ctx.error(path + ".status", "status %r not in %s" % (status, sorted(SV_STATUS)))
        return None
    if not isinstance(src, list) or not all(isinstance(x, str) for x in src):
        ctx.error(path + ".src", "src must be an array of source ids")
        return None
    for sid in src:
        if sid not in ctx.source_ids:
            ctx.error(path + ".src", "dangling source reference %r (not in sources)" % sid)
    if status in ("verified", "secondary"):
        if v is None:
            ctx.error(path, "%s value must not be null" % status)
        if not src:
            ctx.error(path, "%s value needs at least one source" % status)
        if status == "verified" and src and ctx.sources_by_id:
            tiers = {ctx.sources_by_id[s].get("tier") for s in src if s in ctx.sources_by_id}
            if tiers and "official" not in tiers:
                ctx.warn(path, "verified value cites no official source (use status 'secondary')")
    else:
        if v is not None:
            if allow_unverified_value is True:
                pass
            elif allow_unverified_value and v in allow_unverified_value:
                if src:
                    ctx.error(path, "unverified %r takes an empty src" % (v,))
            elif allow_unverified_value:
                ctx.error(path, "unverified value must be null or one of %s (got %r)" % (
                    sorted(allow_unverified_value), v))
            else:
                ctx.error(path, "unverified value must be null (got %r)" % (v,))
    if v is not None and value_check is not None:
        value_check(ctx, path + ".v", v)
    return v


# value checkers for sourced values
def vc_enum(enum):
    def f(ctx, path, v):
        if v not in enum:
            ctx.error(path, "value %r not in %s" % (v, sorted(enum)))
    return f


def vc_int(minimum=0, maximum=None):
    def f(ctx, path, v):
        if not is_int(v) or v < minimum or (maximum is not None and v > maximum):
            ctx.error(path, "expected an integer >= %d%s" % (
                minimum, "" if maximum is None else " and <= %d" % maximum))
    return f


def vc_bool(ctx, path, v):
    if not isinstance(v, bool):
        ctx.error(path, "expected true or false")


def vc_date(ctx, path, v):
    if not valid_date(v):
        ctx.error(path, "expected a date YYYY-MM-DD, got %r" % (v,))


def vc_url(ctx, path, v):
    if not (isinstance(v, str) and URL_RE.match(v)):
        ctx.error(path, "expected an http(s) URL")


def vc_str(ctx, path, v):
    if not isinstance(v, str) or not v.strip():
        ctx.error(path, "expected a non-empty string")


def vc_langs(ctx, path, v):
    if not isinstance(v, list) or not all(isinstance(x, str) and LANG_RE.match(x) for x in v):
        ctx.error(path, "expected an array of ISO 639 language codes")


def vc_phone(ctx, path, v):
    if not isinstance(v, str) or not re.match(r"^\+?[0-9][0-9 ()./-]{6,}$", v):
        ctx.error(path, "expected a phone number")


# ---- file loading ----------------------------------------------------------

def load_json(report, path, label):
    try:
        with open(path, "r", encoding="utf-8") as fh:
            text = fh.read()
    except OSError as exc:
        report.error(label, "cannot read file (%s)" % exc.strerror)
        return None
    if text.startswith("﻿"):
        report.error(label, "file starts with a byte-order mark")
        text = text[1:]
    try:
        return json.loads(text)
    except ValueError as exc:
        report.error(label, "invalid JSON (%s)" % exc)
        return None


def check_top(ctx, data, extra=()):
    if not isinstance(data, dict):
        ctx.error("", "top level must be an object")
        return False
    if data.get("schema_version") != 1:
        ctx.error("schema_version", "must be 1")
    return True


# ---- jurisdictions ---------------------------------------------------------

def validate_jurisdictions(report, data, label, ids_filter=None):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return {}
    acs = need(ctx, data, "", "acs", "dict")
    if isinstance(acs, dict):
        need(ctx, acs, "acs", "dataset", "str")
        need(ctx, acs, "acs", "vintage", "int")
        need(ctx, acs, "acs", "period", "str")
        need(ctx, acs, "acs", "retrieved", "date")
        need(ctx, acs, "acs", "source_url", "url")
        need(ctx, acs, "acs", "tables", "list")
    arr = need(ctx, data, "", "jurisdictions", "list")
    if not isinstance(arr, list):
        return {}
    out = {}
    ranks = []
    first_city = None
    for i, j in enumerate(arr):
        path = "jurisdictions[%d]" % i
        if not isinstance(j, dict):
            ctx.error(path, "expected an object")
            continue
        jid = j.get("id")
        if isinstance(jid, str):
            path = "jurisdictions[%s]" % jid
        if not isinstance(jid, str) or not JID_RE.match(jid):
            ctx.error(path + ".id", "malformed jurisdiction id %r" % (jid,))
            continue
        if jid in out:
            ctx.error(path, "duplicate jurisdiction id")
        out[jid] = j
        rank = (j.get("priority") or {}).get("rank") if isinstance(j.get("priority"), dict) else None
        ranks.append(rank)
        # plan-round3 2.3: city records come after every county-level record.
        if is_city(j):
            if first_city is None:
                first_city = jid
        elif first_city is not None:
            ctx.error(path, "city records must come after all county-level records (found after %s)" % first_city)
        if ids_filter and jid not in ids_filter:
            continue
        validate_jurisdiction(ctx, j, path, jid)
    # ranks continuous and sorted
    if all(is_int(r) for r in ranks):
        if ranks != sorted(ranks):
            ctx.error("jurisdictions", "array must be sorted by priority.rank")
        if sorted(ranks) != list(range(1, len(ranks) + 1)):
            ctx.error("jurisdictions", "priority.rank must run 1..%d without gaps" % len(ranks))
    # parent_id of a city points at a county-level record in the same state.
    for jid, j in out.items():
        if not is_city(j) or (ids_filter and jid not in ids_filter):
            continue
        parent = j.get("parent_id")
        if not isinstance(parent, str):
            continue
        path = "jurisdictions[%s].parent_id" % jid
        if parent not in out:
            ctx.error(path, "unknown jurisdiction %r (not in jurisdictions.json)" % parent)
        elif is_city(out[parent]):
            ctx.error(path, "%s is a city record; parent_id must name a county-level jurisdiction" % parent)
        elif out[parent].get("state") != j.get("state"):
            ctx.error(path, "%s is in another state" % parent)
    return out


def is_city(j):
    return isinstance(j, dict) and j.get("unit_type") == "city"


def validate_jurisdiction(ctx, j, path, jid):
    jctx = Ctx(ctx.r, ctx.label)
    check_sources(jctx, j.get("sources", []), path + ".sources")
    if "sources" not in j:
        ctx.error(path, "missing required field 'sources'")
    state = need(ctx, j, path, "state", "str")
    if isinstance(state, str):
        if not STATE_RE.match(state):
            ctx.error(path + ".state", "expected a two-letter upper-case state code")
        elif not jid.startswith(state.lower() + "-"):
            ctx.error(path + ".id", "id must start with '%s-'" % state.lower())
        if state in EXCLUDED_STATES:
            ctx.error(path + ".state", "%s does not elect local prosecutors (excluded state)" % state)
    need(ctx, j, path, "name_en", "str")
    need(ctx, j, path, "display_name_en", "str")
    office = need(ctx, j, path, "office_title_code", enum=OFFICE_TITLE)
    if office == "other":
        need(ctx, j, path, "office_title_en", "str")
    unit = need(ctx, j, path, "unit_type", enum=UNIT_TYPE)
    city = unit == "city"
    if city and office in OFFICE_TITLE and office not in CITY_OFFICE_TITLE:
        ctx.error(path + ".office_title_code", "a city record needs city_attorney or city_prosecutor")
    if not city and office in CITY_OFFICE_TITLE:
        ctx.error(path + ".office_title_code", "%s is only for records with unit_type city" % office)
    validate_city_fields(ctx, j, path, city)
    if "district_name_en" not in j:
        ctx.error(path, "missing required field 'district_name_en'")
    elif j["district_name_en"] is not None and not isinstance(j["district_name_en"], str):
        ctx.error(path + ".district_name_en", "expected a string or null")
    counties = need(ctx, j, path, "counties", "list")
    if isinstance(counties, list):
        if not counties:
            ctx.error(path + ".counties", "must list at least one county")
        seen = set()
        for k, c in enumerate(counties):
            cp = "%s.counties[%d]" % (path, k)
            f = need(ctx, c, cp, "fips", "str")
            need(ctx, c, cp, "name_en", "str")
            if isinstance(f, str):
                if not FIPS_RE.match(f):
                    ctx.error(cp + ".fips", "expected a 5-digit county FIPS code")
                elif (isinstance(state, str) and state in STATE_FIPS.values()
                      and STATE_FIPS.get(f[:2]) != state):
                    ctx.error(cp + ".fips", "FIPS %s is not in %s" % (f, state))
                if f in seen:
                    ctx.error(cp + ".fips", "duplicate county")
                seen.add(f)
        if unit in ("county", "consolidated_city_county") and len(counties) != 1:
            ctx.error(path + ".counties", "unit_type %s needs exactly one county" % unit)
        if unit in ("county_plus_cities", "multi_county_district") and len(counties) < 2:
            ctx.error(path + ".counties", "unit_type %s needs two or more member FIPS codes" % unit)
    structure = check_sv(jctx, j.get("structure"), path + ".structure", vc_enum(STRUCTURE))
    if city and structure is not None and structure != "city":
        ctx.error(path + ".structure.v", "a city record has structure 'city'")
    if not city and structure == "city":
        ctx.error(path + ".structure.v", "structure 'city' is only for records with unit_type city")
    tz = need(ctx, j, path, "tz", "str")
    if isinstance(tz, str) and not TZ_RE.match(tz):
        ctx.error(path + ".tz", "expected an IANA time zone such as America/New_York")
    inc = need(ctx, j, path, "inclusion", "dict")
    rule = None
    if isinstance(inc, dict):
        rule = need(ctx, inc, path + ".inclusion", "rule", enum=INCLUSION_RULE)
        q = need(ctx, inc, path + ".inclusion", "qualifying_places", "int")
        if is_int(q) and q < 0:
            ctx.error(path + ".inclusion.qualifying_places", "must be >= 0")
        if rule == "place_share" and is_int(q) and q < 1:
            ctx.error(path + ".inclusion", "place_share needs at least one qualifying place")
        if city and rule is not None and rule != "city_prosecutor":
            ctx.error(path + ".inclusion.rule", "a city record is included under rule city_prosecutor")
        if not city and rule == "city_prosecutor":
            ctx.error(path + ".inclusion.rule", "rule city_prosecutor is only for records with unit_type city")
    pr = need(ctx, j, path, "priority", "dict")
    if isinstance(pr, dict) and city:
        # plan-round3 2.3: tiers are defined for county-level rules only.
        if "tier" not in pr:
            ctx.error(path + ".priority", "missing required field 'tier'")
        elif pr["tier"] is not None:
            ctx.error(path + ".priority.tier", "must be null for a city record")
        tier = None
        if pr.get("phase1") is True:
            ctx.error(path + ".priority.phase1", "must be false for a city record")
        if pr.get("research_pkg") is not None:
            ctx.error(path + ".priority.research_pkg", "must be null for a city record")
    elif isinstance(pr, dict):
        tier = need(ctx, pr, path + ".priority", "tier", enum={1, 2, 3})
    if isinstance(pr, dict):
        r = need(ctx, pr, path + ".priority", "rank", "int")
        if is_int(r) and r < 1:
            ctx.error(path + ".priority.rank", "must be >= 1")
        need(ctx, pr, path + ".priority", "phase1", "bool")
        if "research_pkg" not in pr:
            ctx.error(path + ".priority", "missing required field 'research_pkg'")
        elif pr["research_pkg"] not in RESEARCH_PKG:
            ctx.error(path + ".priority.research_pkg", "must be west, east or null")
        if pr.get("phase1") is True and pr.get("research_pkg") is None:
            ctx.error(path + ".priority", "phase1 jurisdictions need a research_pkg")
        if tier in (1, 2) and rule == "place_share":
            ctx.error(path + ".priority.tier", "tier %s requires rule jurisdiction_share" % tier)
        if tier == 3 and rule == "jurisdiction_share":
            ctx.error(path + ".priority.tier", "tier 3 requires rule place_share")
    census = need(ctx, j, path, "census", "dict")
    if isinstance(census, dict):
        validate_census(ctx, census, path + ".census", rule)
    mc = j.get("major_city", None)
    if "major_city" not in j:
        ctx.error(path, "missing required field 'major_city'")
    elif mc is not None:
        mp = path + ".major_city"
        g = need(ctx, mc, mp, "geoid", "str")
        if isinstance(g, str) and not PLACE_RE.match(g):
            ctx.error(mp + ".geoid", "expected a 7-digit place GEOID")
        need(ctx, mc, mp, "name_en", "str")
        need(ctx, mc, mp, "pop_total", "int")
        need(ctx, mc, mp, "pop_in_jurisdiction", "int")
    places = need(ctx, j, path, "places", "list")
    if city and isinstance(places, list) and places:
        ctx.error(path + ".places", "must be empty for a city record")
    if isinstance(places, list):
        if len(places) > 12:
            ctx.error(path + ".places", "at most 12 places")
        prev = None
        for k, p in enumerate(places):
            pp = "%s.places[%d]" % (path, k)
            g = need(ctx, p, pp, "geoid", "str")
            if isinstance(g, str) and not PLACE_RE.match(g):
                ctx.error(pp + ".geoid", "expected a 7-digit place GEOID")
            need(ctx, p, pp, "name_en", "str")
            pop = need(ctx, p, pp, "pop_in_jurisdiction", "int")
            sh = need(ctx, p, pp, "asian_alone_share", "num")
            if is_int(pop):
                if pop < 25000:
                    ctx.error(pp, "listed places need >= 25,000 residents in the jurisdiction")
                if prev is not None and pop > prev:
                    ctx.error(path + ".places", "places must be sorted by population, descending")
                prev = pop
            if is_num(sh) and sh < 0.1 - 1e-4:
                ctx.error(pp, "listed places need an Asian alone share >= 10%")


def validate_city_fields(ctx, j, path, city):
    """case_scope, parent_id and place (plan-round3 2.3)."""
    if "case_scope" in j and j["case_scope"] not in CASE_SCOPE:
        ctx.error(path + ".case_scope", "value %r not in %s" % (j["case_scope"], sorted(CASE_SCOPE)))
    if not city:
        if "parent_id" in j:
            ctx.error(path + ".parent_id", "only city records have a parent_id")
        return
    if j.get("case_scope") != "misdemeanor_only":
        ctx.error(path + ".case_scope", "a city record needs case_scope 'misdemeanor_only'")
    parent = need(ctx, j, path, "parent_id", "str")
    if isinstance(parent, str) and not JID_RE.match(parent):
        ctx.error(path + ".parent_id", "malformed jurisdiction id %r" % parent)
    place = need(ctx, j, path, "place", "dict")
    if isinstance(place, dict):
        g = need(ctx, place, path + ".place", "geoid", "str")
        if isinstance(g, str) and not PLACE_RE.match(g):
            ctx.error(path + ".place.geoid", "expected a 7-digit place GEOID")
        need(ctx, place, path + ".place", "name_en", "str")


def validate_census(ctx, c, path, rule):
    ints = ["total_pop", "asian_alone", "asian_aoic", "cvap_total", "asian_cvap", "asian_cvap_moe"]
    shares = ["asian_alone_share", "asian_aoic_share", "asian_cvap_share"]
    for k in ints:
        if k not in c:
            ctx.error(path, "missing required field '%s'" % k)
        elif c[k] is not None and (not is_int(c[k]) or c[k] < 0):
            ctx.error("%s.%s" % (path, k), "expected a non-negative integer or null")
    for k in shares:
        if k not in c:
            ctx.error(path, "missing required field '%s'" % k)
        elif c[k] is not None and (not is_num(c[k]) or not 0 <= c[k] <= 1):
            ctx.error("%s.%s" % (path, k), "shares are decimals between 0 and 1")
    g = lambda k: c.get(k) if is_int(c.get(k)) else None
    t, a, ao, cv, acv = g("total_pop"), g("asian_alone"), g("asian_aoic"), g("cvap_total"), g("asian_cvap")
    if t is None or t <= 0:
        ctx.error(path + ".total_pop", "must be a positive integer")
        return
    for num, den, sk in ((a, t, "asian_alone_share"), (ao, t, "asian_aoic_share"),
                         (acv, cv, "asian_cvap_share")):
        if num is not None and den and is_num(c.get(sk)) and abs(c[sk] - num / den) > 0.00051:
            ctx.error("%s.%s" % (path, sk), "does not match the counts (%.4f)" % (num / den))
    if a is not None and a > t:
        ctx.error(path, "asian_alone exceeds total_pop")
    if a is not None and ao is not None and a > ao:
        ctx.error(path, "asian_alone exceeds asian_aoic")
    if cv is not None and cv > t:
        ctx.error(path, "cvap_total exceeds total_pop")
    if acv is not None and cv is not None and acv > cv:
        ctx.error(path, "asian_cvap exceeds cvap_total")
    if rule == "jurisdiction_share" and a is not None and a * 10 < t:
        ctx.error(path, "rule jurisdiction_share but Asian alone share is below 10%")


# ---- states and excluded ---------------------------------------------------

def validate_states(report, data, label, jur_states=None):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return {}
    states = need(ctx, data, "", "states", "dict")
    if not isinstance(states, dict):
        return {}
    for code, s in sorted(states.items()):
        path = "states.%s" % code
        if not STATE_RE.match(code):
            ctx.error(path, "state keys must be two-letter upper-case codes")
        if not isinstance(s, dict):
            ctx.error(path, "expected an object")
            continue
        sctx = Ctx(report, label)
        if "sources" not in s:
            ctx.error(path, "missing required field 'sources'")
        check_sources(sctx, s.get("sources", []), path + ".sources")
        need(ctx, s, path, "name_en", "str")
        elects = need(ctx, s, path, "elects_local_prosecutor", "bool")
        if code in EXCLUDED_STATES and elects is True:
            ctx.error(path, "%s is an excluded state" % code)
        office = need(ctx, s, path, "office_title_code", enum=OFFICE_TITLE)
        if office == "other" and elects is True:
            need(ctx, s, path, "office_title_en", "str")
        check_sv(sctx, s.get("term_years"), path + ".term_years", vc_int(1, 12))
        check_sv(sctx, s.get("partisan"), path + ".partisan", vc_bool)
        check_sv(sctx, s.get("election_system"), path + ".election_system", vc_enum(ELECTION_SYSTEM))
        check_sv(sctx, s.get("primary_access"), path + ".primary_access", vc_enum(PRIMARY_ACCESS))
        if "cycle_note_code" not in s:
            ctx.error(path, "missing required field 'cycle_note_code'")
        elif s["cycle_note_code"] not in CYCLE_NOTE | {None}:
            ctx.error(path + ".cycle_note_code", "value %r not in %s" % (s["cycle_note_code"], sorted(CYCLE_NOTE)))
        seo = need(ctx, s, path, "state_election_office", "dict")
        if isinstance(seo, dict):
            need(ctx, seo, path + ".state_election_office", "name_en", "str")
            check_sv(sctx, seo.get("url"), path + ".state_election_office.url", vc_url)
        links = need(ctx, s, path, "links", "dict")
        if isinstance(links, dict):
            for k in ("register", "check_registration", "polling_place_lookup"):
                check_sv(sctx, links.get(k), "%s.links.%s" % (path, k), vc_url)
            for k, v in links.items():
                if k not in ("register", "check_registration", "polling_place_lookup"):
                    check_sv(sctx, v, "%s.links.%s" % (path, k), vc_url)
    if jur_states is not None:
        for st in sorted(jur_states - set(states)):
            ctx.error("states", "state %s has jurisdictions but no entry" % st)
    return states


def validate_excluded(report, data, label, jur_states=None, jurisdictions=None):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return set()
    if "jurisdictions" in data:
        validate_excluded_jurisdictions(ctx, data["jurisdictions"], jurisdictions)
    arr = need(ctx, data, "", "states", "list")
    found = set()
    if not isinstance(arr, list):
        return found
    for i, s in enumerate(arr):
        path = "states[%d]" % i
        code = need(ctx, s, path, "state", "str")
        if isinstance(code, str):
            path = "states[%s]" % code
            if not STATE_RE.match(code):
                ctx.error(path + ".state", "expected a two-letter code")
            if code in found:
                ctx.error(path, "duplicate state")
            found.add(code)
        need(ctx, s, path, "reason_code", enum=REASON_CODE)
        src = need(ctx, s, path, "source", "dict")
        if isinstance(src, dict):
            check_source(ctx, src, path + ".source")
            if src.get("tier") != "official":
                ctx.error(path + ".source", "the exclusion reason needs an official source")
        qc = need(ctx, s, path, "qualifying_counties", "list")
        if isinstance(qc, list):
            for k, c in enumerate(qc):
                cp = "%s.qualifying_counties[%d]" % (path, k)
                f = need(ctx, c, cp, "fips", "str")
                if isinstance(f, str) and (not FIPS_RE.match(f) or (
                        code in STATE_FIPS.values() and STATE_FIPS.get(f[:2]) != code)):
                    ctx.error(cp + ".fips", "expected a 5-digit FIPS code in %s" % code)
                need(ctx, c, cp, "name_en", "str")
                sh = need(ctx, c, cp, "asian_alone_share", "num")
                if is_num(sh) and not 0 <= sh <= 1:
                    ctx.error(cp + ".asian_alone_share", "shares are decimals between 0 and 1")
    if jur_states is not None:
        for st in sorted(found & jur_states):
            ctx.error("states", "%s is excluded but has jurisdictions" % st)
    return found


def validate_excluded_jurisdictions(ctx, arr, jurisdictions=None):
    """Top-level "jurisdictions" array of excluded.json (plan section 21.1):
    single local offices that are not elected, kept for the not-covered page."""
    if not isinstance(arr, list):
        ctx.error("jurisdictions", "expected an array")
        return set()
    seen = set()
    for i, e in enumerate(arr):
        path = "jurisdictions[%d]" % i
        if not isinstance(e, dict):
            ctx.error(path, "expected an object")
            continue
        jid = e.get("id")
        if isinstance(jid, str):
            path = "jurisdictions[%s]" % jid
        if not isinstance(jid, str) or not JID_RE.match(jid):
            ctx.error(path + ".id", "malformed jurisdiction id %r" % (jid,))
        else:
            if jid in seen:
                ctx.error(path, "duplicate id")
            seen.add(jid)
            if jurisdictions is not None and jid in jurisdictions:
                ctx.error(path + ".id", "%s is in both jurisdictions.json and excluded.json" % jid)
        state = need(ctx, e, path, "state", "str")
        if isinstance(state, str):
            if not STATE_RE.match(state):
                ctx.error(path + ".state", "expected a two-letter upper-case state code")
            elif isinstance(jid, str) and not jid.startswith(state.lower() + "-"):
                ctx.error(path + ".id", "id must start with '%s-'" % state.lower())
        need(ctx, e, path, "name_en", "str")
        need(ctx, e, path, "reason_code", enum=JURISDICTION_REASON_CODE)
        src = need(ctx, e, path, "source", "dict")
        if isinstance(src, dict):
            check_source(ctx, src, path + ".source")
            if src.get("tier") != "official":
                ctx.error(path + ".source", "the exclusion reason needs an official source")
        census = need(ctx, e, path, "census", "dict")
        if isinstance(census, dict):
            for k in ("total_pop", "asian_cvap"):
                if k not in census:
                    ctx.error(path + ".census", "missing required field '%s'" % k)
                elif census[k] is not None and (not is_int(census[k]) or census[k] < 0):
                    ctx.error("%s.census.%s" % (path, k), "expected a non-negative integer or null")
            if "asian_alone_share" not in census:
                ctx.error(path + ".census", "missing required field 'asian_alone_share'")
            elif census["asian_alone_share"] is not None and (
                    not is_num(census["asian_alone_share"]) or not 0 <= census["asian_alone_share"] <= 1):
                ctx.error(path + ".census.asian_alone_share", "shares are decimals between 0 and 1")
    return seen


# ---- elections -------------------------------------------------------------

def contest_id_re(jid):
    return re.compile(r"^%s-(\d{4})-(%s)(?:-([a-z0-9]+))?$" % (
        re.escape(jid), "|".join(CONTEST_TYPE)))


def check_contest_id(ctx, path, cid, jid, ctype, cycle=None):
    if not isinstance(cid, str):
        ctx.error(path, "contest_id must be a string")
        return
    m = contest_id_re(jid).match(cid)
    if not m:
        ctx.error(path, "malformed contest_id %r (expected %s-<cycle>-<type>[-<party>])" % (cid, jid))
        return
    if ctype is not None and m.group(2) != ctype:
        ctx.error(path, "contest_id type %r does not match type %r" % (m.group(2), ctype))
    if is_int(cycle) and int(m.group(1)) != cycle:
        ctx.warn(path, "contest_id year %s differs from cycle %s" % (m.group(1), cycle))


def validate_elections(report, data, label, jid_expected, jurisdictions):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return None
    check_sources(ctx, data.get("sources", []), "sources")
    if "sources" not in data:
        ctx.error("", "missing required field 'sources'")
    jid = need(ctx, data, "", "jurisdiction_id", "str")
    if isinstance(jid, str):
        if not JID_RE.match(jid):
            ctx.error("jurisdiction_id", "malformed jurisdiction id %r" % jid)
            return None
        if jid != jid_expected:
            ctx.error("jurisdiction_id", "does not match the file name (%s)" % jid_expected)
        if jurisdictions is not None and jid not in jurisdictions:
            ctx.error("jurisdiction_id", "unknown jurisdiction %r (not in jurisdictions.json)" % jid)
    else:
        return None
    coverage = data.get("coverage", "full")
    if coverage not in COVERAGE:
        ctx.error("coverage", "value %r not in %s (omit the field for a full guide)" % (coverage, sorted(COVERAGE)))
    elif coverage == "basic" and jurisdictions is not None:
        pr = (jurisdictions.get(jid) or {}).get("priority") if isinstance(jurisdictions.get(jid), dict) else None
        if isinstance(pr, dict) and pr.get("phase1") is True:
            ctx.error("coverage", "phase1 jurisdictions must be full guides; remove \"coverage\": \"basic\"")
    office = need(ctx, data, "", "office", "dict")
    if isinstance(office, dict):
        check_sv(ctx, office.get("term_years"), "office.term_years", vc_int(1, 12))
        check_sv(ctx, office.get("partisan"), "office.partisan", vc_bool)
        check_sv(ctx, office.get("election_system"), "office.election_system", vc_enum(ELECTION_SYSTEM))
        check_sv(ctx, office.get("primary_access"), "office.primary_access", vc_enum(PRIMARY_ACCESS))
        check_sv(ctx, office.get("term_limit_code"), "office.term_limit_code", vc_enum(TERM_LIMIT))
    inc = need(ctx, data, "", "incumbent", "dict")
    if isinstance(inc, dict):
        check_sv(ctx, inc.get("name"), "incumbent.name", vc_str)
        check_sv(ctx, inc.get("since"), "incumbent.since", vc_date)
        check_sv(ctx, inc.get("how"), "incumbent.how", vc_str)
    contest_ids = set()
    cycle_v = None
    ne = need(ctx, data, "", "next_election", "dict")
    if isinstance(ne, dict):
        if isinstance(ne.get("cycle"), dict):
            cycle_v = ne["cycle"].get("v")
        cycle = check_sv(ctx, ne.get("cycle"), "next_election.cycle", vc_int(1900, 2200),
                         allow_unverified_value=True)
        contests = need(ctx, ne, "next_election", "contests", "list") or []
        for i, c in enumerate(contests):
            p = "next_election.contests[%d]" % i
            if not isinstance(c, dict):
                ctx.error(p, "expected an object")
                continue
            ctype = need(ctx, c, p, "type", enum=set(CONTEST_TYPE))
            cid = need(ctx, c, p, "contest_id", "str")
            check_contest_id(ctx, p + ".contest_id", cid, jid, ctype, cycle)
            if isinstance(cid, str):
                if cid in contest_ids:
                    ctx.error(p + ".contest_id", "duplicate contest_id %r" % cid)
                contest_ids.add(cid)
            if "party" not in c:
                ctx.error(p, "missing required field 'party'")
            check_sv(ctx, c.get("date"), p + ".date", vc_date)
            if "conditional" in c and not isinstance(c["conditional"], bool):
                ctx.error(p + ".conditional", "expected true or false")
        kd_ids = set()
        for i, k in enumerate(need(ctx, ne, "next_election", "key_dates", "list") or []):
            p = "next_election.key_dates[%d]" % i
            if not isinstance(k, dict):
                ctx.error(p, "expected an object")
                continue
            kid = need(ctx, k, p, "id", "str")
            kcid = need(ctx, k, p, "contest_id", "str")
            kind = need(ctx, k, p, "kind", enum=KEY_DATE_KIND)
            if isinstance(kcid, str) and kcid not in contest_ids:
                ctx.error(p + ".contest_id", "unknown contest_id %r (not in next_election.contests)" % kcid)
            if isinstance(kid, str) and isinstance(kcid, str) and isinstance(kind, str):
                if kid != "%s-%s" % (kcid, kind):
                    ctx.error(p + ".id", "must equal <contest_id>-<kind> (%s-%s)" % (kcid, kind))
            if isinstance(kid, str):
                if kid in kd_ids:
                    ctx.error(p + ".id", "duplicate key date id")
                kd_ids.add(kid)
            check_sv(ctx, k.get("date"), p + ".date", vc_date)
            if "time_local" not in k:
                ctx.error(p, "missing required field 'time_local'")
            elif k["time_local"] is not None and not (isinstance(k["time_local"], str) and TIME_RE.match(k["time_local"])):
                ctx.error(p + ".time_local", "expected HH:MM or null")
            if "note_code" not in k:
                ctx.error(p, "missing required field 'note_code'")
            elif k["note_code"] not in NOTE_CODE:
                ctx.error(p + ".note_code", "value %r not allowed" % (k["note_code"],))
            rev = need(ctx, k, p, "rev", "int")
            if is_int(rev) and rev < 0:
                ctx.error(p + ".rev", "must be >= 0")
    hist_ids = set()
    hist_contests = {}
    for hi, h in enumerate(need(ctx, data, "", "history", "list") or []):
        hp = "history[%d]" % hi
        if not isinstance(h, dict):
            ctx.error(hp, "expected an object")
            continue
        hcycle = need(ctx, h, hp, "cycle", "int")
        need(ctx, h, hp, "kind", enum=HISTORY_KIND)
        for ci, c in enumerate(need(ctx, h, hp, "contests", "list") or []):
            p = "%s.contests[%d]" % (hp, ci)
            if not isinstance(c, dict):
                ctx.error(p, "expected an object")
                continue
            validate_history_contest(ctx, c, p, jid, hcycle, hist_ids)
            if isinstance(c.get("contest_id"), str):
                hist_contests.setdefault(c["contest_id"], c)
    if "incumbent_elect" in data:
        validate_incumbent_elect(ctx, data, hist_contests)
    if "last_reviewed" in data:
        if not valid_date(data["last_reviewed"]):
            ctx.error("last_reviewed", "expected a date YYYY-MM-DD")
    else:
        ctx.error("", "missing required field 'last_reviewed'")
    return {"contest_ids": contest_ids | hist_ids, "cycle": cycle_v, "coverage": coverage}


def validate_incumbent_elect(ctx, data, hist_contests):
    """plan-round3 3.1: a winner of a decided contest who has not yet taken office."""
    ie = data["incumbent_elect"]
    p = "incumbent_elect"
    if not isinstance(ie, dict):
        ctx.error(p, "expected an object {name, takes_office, contest_id}")
        return
    for k in ie:
        if k not in ("name", "takes_office", "contest_id"):
            ctx.error(p, "unknown field %r" % k)
    name = check_sv(ctx, ie.get("name"), p + ".name", vc_str)
    if isinstance(ie.get("name"), dict) and ie["name"].get("status") != "verified":
        ctx.error(p + ".name", "must be verified from the certified result (leave out incumbent_elect until then)")
    start = check_sv(ctx, ie.get("takes_office"), p + ".takes_office", vc_date)
    to = ie.get("takes_office")
    if isinstance(to, dict) and to.get("status") == "secondary":
        ctx.error(p + ".takes_office", "must be verified from an official source, or null and unverified")
    cid = need(ctx, ie, p, "contest_id", "str")
    election_date = None
    if isinstance(cid, str):
        c = hist_contests.get(cid)
        if c is None:
            ctx.error(p + ".contest_id", "unknown contest_id %r (not in history)" % cid)
        else:
            if c.get("decided_office") is not True:
                ctx.error(p + ".contest_id", "%s did not decide the office (decided_office is not true)" % cid)
            winners = [x.get("name") for x in c.get("candidates") or [] if isinstance(x, dict) and x.get("winner") is True]
            if isinstance(name, str) and winners and name not in winners:
                ctx.error(p + ".name", "%r is not the winner of %s (%s)" % (name, cid, ", ".join(map(str, winners))))
            d = c.get("date")
            if isinstance(d, dict) and d.get("status") == "verified" and valid_date(d.get("v")):
                election_date = d["v"]
            else:
                ctx.error(p + ".contest_id", "the date of %s must be verified; the page shows it" % cid)
    inc_name = sv_value((data.get("incumbent") or {}).get("name")) if isinstance(data.get("incumbent"), dict) else None
    if isinstance(name, str) and inc_name == name:
        ctx.error(p, "%r is already the incumbent; incumbent_elect is only for a new officeholder" % name)
    if isinstance(start, str) and valid_date(start):
        if election_date and start <= election_date:
            ctx.error(p + ".takes_office", "the term starts on %s, not after the election on %s" % (start, election_date))
        if isinstance(to, dict) and to.get("status") == "verified" and start <= ctx.r.today:
            ctx.note(p, "the new term started on %s. Run the monthly pipeline's promote step "
                        "(python scripts/update/run.py --only promote) or move the winner into incumbent by hand "
                        "(docs/operations.md)" % start)


def sv_value(obj):
    """Usable value of a sourced value (verified or secondary), else None."""
    if isinstance(obj, dict) and obj.get("status") in ("verified", "secondary"):
        return obj.get("v")
    return None


def validate_history_contest(ctx, c, p, jid, hcycle, hist_ids):
    ctype = need(ctx, c, p, "type", enum=set(CONTEST_TYPE))
    cid = need(ctx, c, p, "contest_id", "str")
    check_contest_id(ctx, p + ".contest_id", cid, jid, ctype, hcycle)
    if isinstance(cid, str):
        if cid in hist_ids:
            ctx.error(p + ".contest_id", "duplicate contest_id %r" % cid)
        hist_ids.add(cid)
    if "party" not in c:
        ctx.error(p, "missing required field 'party'")
    check_sv(ctx, c.get("date"), p + ".date", vc_date)
    need(ctx, c, p, "system", enum=VOTE_SYSTEM)
    cands = need(ctx, c, p, "candidates", "list") or []
    winners = 0
    vote_sum, all_known = 0, True
    for k, cand in enumerate(cands):
        cp = "%s.candidates[%d]" % (p, k)
        if not isinstance(cand, dict):
            ctx.error(cp, "expected an object")
            continue
        need(ctx, cand, cp, "name", "str")
        if "party" not in cand:
            ctx.error(cp, "missing required field 'party'")
        need(ctx, cand, cp, "incumbent", "bool")
        w = need(ctx, cand, cp, "winner", "bool")
        if w is True:
            winners += 1
        check_sv(ctx, cand.get("votes"), cp + ".votes", vc_int(0))
        v = sv_value(cand.get("votes"))
        if is_int(v):
            vote_sum += v
        else:
            all_known = False
    total = check_sv(ctx, c.get("total_votes"), p + ".total_votes", vc_int(0))
    # ballots_cast (B) may be absent (plan section 7.1); registered_voters likewise.
    ballots = check_sv(ctx, c.get("ballots_cast"), p + ".ballots_cast", vc_int(0),
                       required=False)
    check_sv(ctx, c.get("registered_voters"), p + ".registered_voters", vc_int(0),
             required=False)
    total_v = sv_value(c.get("total_votes"))
    ballots_v = sv_value(c.get("ballots_cast"))
    if is_int(total_v) and vote_sum > total_v:
        ctx.error(p, "candidate votes (%d) exceed total_votes (%d)" % (vote_sum, total_v))
    if is_int(total_v) and is_int(ballots_v) and total_v > ballots_v:
        ctx.error(p, "total_votes (%d) exceed ballots_cast (%d)" % (total_v, ballots_v))
    if cands and winners != 1:
        ctx.error(p, "exactly one candidate must have winner: true (found %d)" % winners)
    uncontested = need(ctx, c, p, "uncontested", "bool")
    if uncontested is True and len(cands) > 1:
        ctx.warn(p, "uncontested contest lists %d candidates (write-ins under 5%% allowed)" % len(cands))
    rcv = need(ctx, c, p, "rcv_final_round", "bool")
    if rcv is True and c.get("system") != "rcv":
        ctx.error(p, "rcv_final_round requires system rcv")
    need(ctx, c, p, "decided_office", "bool")
    del total, ballots, all_known


# ---- voting ----------------------------------------------------------------

VOTING_LINKS = ["register", "check_registration", "polling_place_lookup", "mail_ballot",
                "early_voting", "language_assistance", "results"]


def validate_voting(report, data, label, jid_expected, jurisdictions):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return
    check_sources(ctx, data.get("sources", []), "sources")
    if "sources" not in data:
        ctx.error("", "missing required field 'sources'")
    check_jid(ctx, data, jid_expected, jurisdictions)
    eo = need(ctx, data, "", "election_office", "dict")
    if isinstance(eo, dict):
        need(ctx, eo, "election_office", "name_en", "str")
        check_sv(ctx, eo.get("url"), "election_office.url", vc_url)
        check_sv(ctx, eo.get("phone"), "election_office.phone", vc_phone)
    links = need(ctx, data, "", "links", "dict")
    if isinstance(links, dict):
        for k in VOTING_LINKS:
            check_sv(ctx, links.get(k), "links." + k, vc_url)
        for k in links:
            if k not in VOTING_LINKS:
                check_sv(ctx, links[k], "links." + k, vc_url)
    m = need(ctx, data, "", "methods", "dict")
    if isinstance(m, dict):
        check_sv(ctx, m.get("mail"), "methods.mail", vc_enum(MAIL_METHOD))
        for k in ("early_in_person", "election_day_in_person", "drop_boxes",
                  "online_registration", "same_day_registration"):
            check_sv(ctx, m.get(k), "methods." + k, vc_bool)
        check_sv(ctx, m.get("id_rule_code"), "methods.id_rule_code", vc_enum(ID_RULE))
    check_sv(ctx, data.get("official_languages"), "official_languages", vc_langs)
    check_last_reviewed(ctx, data)


def check_jid(ctx, data, jid_expected, jurisdictions):
    jid = need(ctx, data, "", "jurisdiction_id", "str")
    if isinstance(jid, str):
        if not JID_RE.match(jid):
            ctx.error("jurisdiction_id", "malformed jurisdiction id %r" % jid)
        elif jid != jid_expected:
            ctx.error("jurisdiction_id", "does not match the file name (%s)" % jid_expected)
        elif jurisdictions is not None and jid not in jurisdictions:
            ctx.error("jurisdiction_id", "unknown jurisdiction %r (not in jurisdictions.json)" % jid)
    return jid


def check_last_reviewed(ctx, data):
    if "last_reviewed" not in data:
        ctx.error("", "missing required field 'last_reviewed'")
    elif not valid_date(data["last_reviewed"]):
        ctx.error("last_reviewed", "expected a date YYYY-MM-DD")


# ---- candidates ------------------------------------------------------------

def validate_candidates(report, data, label, jid_expected, jurisdictions, elections_info):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return set()
    check_sources(ctx, data.get("sources", []), "sources")
    if "sources" not in data:
        ctx.error("", "missing required field 'sources'")
    jid = check_jid(ctx, data, jid_expected, jurisdictions)
    # plan-round2 4.2: cycle may be null only while the elections file has no known cycle.
    if "cycle" not in data:
        ctx.error("", "missing required field 'cycle'")
        cycle = None
    elif data["cycle"] is None:
        cycle = None
        if elections_info is None:
            ctx.error("cycle", "cycle is null but there is no elections file to show the cycle is unknown")
        elif elections_info.get("cycle") is not None:
            ctx.error("cycle", "cycle is null but elections next_election.cycle.v is %r" % (elections_info.get("cycle"),))
    elif not is_int(data["cycle"]):
        ctx.error("cycle", "expected an integer year, or null when the election cycle is unknown")
        cycle = None
    else:
        cycle = data["cycle"]
    # plan 21.2: with no official list, "none_yet" may stand unverified with an empty src.
    ls = check_sv(ctx, data.get("list_status"), "list_status", vc_enum(LIST_STATUS),
                  allow_unverified_value={"none_yet"})
    ls_obj = data.get("list_status")
    if isinstance(ls_obj, dict) and "v" in ls_obj and ls_obj["v"] is None:
        ctx.error("list_status", "list_status.v must not be null (use {\"v\": \"none_yet\", \"src\": [], "
                                 "\"status\": \"unverified\"} when no list is known)")
    ids = set()
    cands = need(ctx, data, "", "candidates", "list") or []
    if not cands and ls not in (None, "none_yet"):
        ctx.warn("list_status", "no candidates listed but list_status is %r" % ls)
    known_contests = elections_info.get("contest_ids") if elections_info else None
    for i, c in enumerate(cands):
        p = "candidates[%d]" % i
        if not isinstance(c, dict):
            ctx.error(p, "expected an object")
            continue
        cid = need(ctx, c, p, "id", "str")
        if isinstance(cid, str):
            p = "candidates[%s]" % cid
            pat = r"^%s-%s-[a-z0-9]+(-[a-z0-9]+)+$" % (re.escape(str(jid)), cycle if is_int(cycle) else r"\d{4}")
            if not re.match(pat, cid):
                ctx.error(p + ".id", "malformed candidate id %r (expected %s-%s-<surname>-<given>)" % (cid, jid, cycle))
            if cid in ids:
                ctx.error(p + ".id", "duplicate candidate id")
            ids.add(cid)
        need(ctx, c, p, "name", "str")
        if "ballot_order" not in c:
            ctx.error(p, "missing required field 'ballot_order'")
        elif c["ballot_order"] is not None and (not is_int(c["ballot_order"]) or c["ballot_order"] < 1):
            ctx.error(p + ".ballot_order", "expected a positive integer or null")
        check_sv(ctx, c.get("party"), p + ".party", vc_enum(PARTY_CODE))
        need(ctx, c, p, "incumbent", "bool")
        check_sv(ctx, c.get("status"), p + ".status", vc_enum(CANDIDATE_STATUS))
        cids = need(ctx, c, p, "contest_ids", "list") or []
        for k, x in enumerate(cids):
            if not isinstance(x, str):
                ctx.error("%s.contest_ids[%d]" % (p, k), "expected a string")
                continue
            if not contest_id_re(str(jid)).match(x):
                ctx.error("%s.contest_ids[%d]" % (p, k), "malformed contest_id %r" % x)
            elif known_contests is not None and x not in known_contests:
                ctx.error("%s.contest_ids[%d]" % (p, k), "unknown contest_id %r (not in elections file)" % x)
        check_sv(ctx, c.get("campaign_url"), p + ".campaign_url", vc_url)
        check_sv(ctx, c.get("official_url"), p + ".official_url", vc_url)
    check_last_reviewed(ctx, data)
    return ids


# ---- evidence and scores ---------------------------------------------------

def word_count(text):
    return len(text.split())


def validate_evidence(report, data, label, cid_expected, candidate_ids):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return set()
    cid = need(ctx, data, "", "candidate_id", "str")
    if isinstance(cid, str):
        if cid != cid_expected:
            ctx.error("candidate_id", "does not match the file name (%s)" % cid_expected)
        if candidate_ids is not None and cid not in candidate_ids:
            ctx.error("candidate_id", "unknown candidate %r (not in any candidates file)" % cid)
    ids = set()
    for i, it in enumerate(need(ctx, data, "", "items", "list") or []):
        p = "items[%d]" % i
        if not isinstance(it, dict):
            ctx.error(p, "expected an object")
            continue
        eid = need(ctx, it, p, "id", "str")
        if isinstance(eid, str):
            if not SOURCE_ID_RE.match(eid):
                ctx.error(p + ".id", "malformed evidence id %r" % eid)
            if eid in ids:
                ctx.error(p + ".id", "duplicate evidence id")
            ids.add(eid)
        need(ctx, it, p, "dimension", enum=DIMENSIONS)
        need(ctx, it, p, "type", enum=EVIDENCE_TYPE)
        if "summary_en" not in it and "summary" not in it:
            ctx.error(p, "missing required field 'summary_en'")
        if "summary_en" in it and not isinstance(it["summary_en"], str):
            ctx.error(p + ".summary_en", "expected a string")
        if "summary" in it and not isinstance(it["summary"], dict):
            ctx.error(p + ".summary", "expected an object {lang: text}")
        if "quote" not in it:
            ctx.error(p, "missing required field 'quote'")
        elif it["quote"] is not None:
            if not isinstance(it["quote"], str):
                ctx.error(p + ".quote", "expected a string or null")
            elif word_count(it["quote"]) > MAX_QUOTE_WORDS:
                ctx.error(p + ".quote", "quote has %d words (max %d)" % (word_count(it["quote"]), MAX_QUOTE_WORDS))
        need(ctx, it, p, "url", "url")
        need(ctx, it, p, "publisher", "str")
        if "published" not in it:
            ctx.error(p, "missing required field 'published'")
        elif it["published"] is not None and not valid_date(it["published"]):
            ctx.error(p + ".published", "expected a date YYYY-MM-DD or null")
        if "retrieved" not in it:
            ctx.error(p, "missing required field 'retrieved'")
        elif not valid_date(it["retrieved"]):
            ctx.error(p + ".retrieved", "retrieved must be a date YYYY-MM-DD, got %r" % (it["retrieved"],))
        need(ctx, it, p, "quote_check", enum=QUOTE_CHECK)
        need(ctx, it, p, "added_by", enum=ADDED_BY)
    return ids


def validate_scores(report, data, label, cid_expected, candidate_ids, evidence_ids):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return
    cid = need(ctx, data, "", "candidate_id", "str")
    if isinstance(cid, str):
        if cid != cid_expected:
            ctx.error("candidate_id", "does not match the file name (%s)" % cid_expected)
        if candidate_ids is not None and cid not in candidate_ids:
            ctx.error("candidate_id", "unknown candidate %r" % cid)
    need(ctx, data, "", "rubric_version", "int")
    status = need(ctx, data, "", "status", enum=SCORE_STATUS)
    drafted = need(ctx, data, "", "drafted", "dict")
    if isinstance(drafted, dict):
        need(ctx, drafted, "drafted", "date", "date")
        need(ctx, drafted, "drafted", "model", "str")
        need(ctx, drafted, "drafted", "run_id", "str")
    if "reviewed" not in data:
        ctx.error("", "missing required field 'reviewed'")
    elif status == "reviewed":
        rv = data["reviewed"]
        if not isinstance(rv, dict):
            ctx.error("reviewed", "reviewed scores need {by, date}")
        else:
            need(ctx, rv, "reviewed", "by", "str")
            need(ctx, rv, "reviewed", "date", "date")
    elif data["reviewed"] is not None:
        ctx.error("reviewed", "must be null while status is draft")
    dims = need(ctx, data, "", "dimensions", "dict") or {}
    for code, d in sorted(dims.items()):
        p = "dimensions.%s" % code
        if code not in DIMENSIONS:
            ctx.error(p, "unknown dimension")
        if not isinstance(d, dict):
            ctx.error(p, "expected an object")
            continue
        if "score" not in d:
            ctx.error(p, "missing required field 'score'")
        elif d["score"] is not None and (not is_int(d["score"]) or not 1 <= d["score"] <= 5):
            ctx.error(p + ".score", "expected an integer 1-5 or null")
        if "confidence" in d and d["confidence"] not in CONFIDENCE:
            ctx.error(p + ".confidence", "value %r not allowed" % (d["confidence"],))
        for e in d.get("evidence_ids", []):
            if evidence_ids is not None and e not in evidence_ids:
                ctx.error(p + ".evidence_ids", "unknown evidence id %r" % e)
        if d.get("score") is not None and not d.get("evidence_ids"):
            ctx.error(p, "a score needs evidence_ids")
    comp = need(ctx, data, "", "composite", "dict")
    if isinstance(comp, dict):
        v = comp.get("value")
        if v is not None:
            if not is_num(v) or not 1 <= v <= 5:
                ctx.error("composite.value", "expected a number 1-5 or null")
            n = comp.get("n_dims")
            if not is_int(n) or n < 3:
                ctx.error("composite.n_dims", "a composite needs at least 3 scored dimensions")
        if comp.get("confidence") not in CONFIDENCE:
            ctx.error("composite.confidence", "value not allowed")
    if data.get("summary") is not None and not isinstance(data["summary"], dict):
        ctx.error("summary", "expected an object {lang: text}")
    need(ctx, data, "", "history", "list")


# ---- rubric ----------------------------------------------------------------

def validate_rubric(report, data, label):
    ctx = Ctx(report, label)
    if not check_top(ctx, data):
        return
    need(ctx, data, "", "rubric_version", "int")
    sc = need(ctx, data, "", "scale", "dict")
    if isinstance(sc, dict):
        need(ctx, sc, "scale", "min", "int")
        need(ctx, sc, "scale", "max", "int")
        need(ctx, sc, "scale", "label_min_en", "str")
        need(ctx, sc, "scale", "label_max_en", "str")
    codes = set()
    for i, d in enumerate(need(ctx, data, "", "dimensions", "list") or []):
        p = "dimensions[%d]" % i
        code = need(ctx, d, p, "code", enum=DIMENSIONS)
        if code in codes:
            ctx.error(p + ".code", "duplicate dimension")
        codes.add(code)
        need(ctx, d, p, "group", enum=RUBRIC_GROUP)
        need(ctx, d, p, "applies", enum=RUBRIC_APPLIES)
        need(ctx, d, p, "name_en", "str")
        need(ctx, d, p, "question_en", "str")
        a = need(ctx, d, p, "anchors_en", "dict")
        if isinstance(a, dict):
            for k in ("1", "2", "3", "4", "5"):
                if k not in a:
                    ctx.error(p + ".anchors_en", "missing anchor %s" % k)
    need(ctx, data, "", "evidence_rules_en", "list")
    cr = need(ctx, data, "", "confidence_rules_en", "dict")
    if isinstance(cr, dict):
        for k in ("high", "medium", "low"):
            if k not in cr:
                ctx.error("confidence_rules_en", "missing '%s'" % k)


# ---- driver ----------------------------------------------------------------

def per_id_files(data_dir, sub, ids_filter):
    d = os.path.join(data_dir, sub)
    if not os.path.isdir(d):
        return []
    out = []
    for path in sorted(glob.glob(os.path.join(d, "*.json"))):
        stem = os.path.splitext(os.path.basename(path))[0]
        if ids_filter and not any(stem == i or stem.startswith(i + "-") for i in ids_filter):
            continue
        out.append((stem, path))
    return out


def run(data_dir, kinds, ids_filter=None, strict=False, out=None, today=None):
    out = out if out is not None else sys.stdout
    report = Report(today)
    lab = lambda *parts: "/".join(("data",) + parts)

    def load_single(kind, required):
        path = os.path.join(data_dir, SINGLE_FILE_KINDS[kind])
        if not os.path.exists(path):
            if required:
                report.error(lab(SINGLE_FILE_KINDS[kind]), "file not found")
            return None
        return load_json(report, path, lab(SINGLE_FILE_KINDS[kind]))

    explicit = set(kinds)
    jurisdictions = None
    jdata = load_single("jurisdictions", "jurisdictions" in explicit)
    if jdata is not None:
        if "jurisdictions" in explicit:
            jurisdictions = validate_jurisdictions(report, jdata, lab("jurisdictions.json"), ids_filter)
        elif isinstance(jdata, dict) and isinstance(jdata.get("jurisdictions"), list):
            jurisdictions = {j.get("id"): j for j in jdata["jurisdictions"] if isinstance(j, dict)}
    jur_states = None
    if jurisdictions is not None:
        jur_states = {j.get("state") for j in jurisdictions.values() if isinstance(j, dict)}
    if "states" in explicit:
        d = load_single("states", True)
        if d is not None:
            validate_states(report, d, lab("states.json"), jur_states)
    if "excluded" in explicit:
        d = load_single("excluded", True)
        if d is not None:
            validate_excluded(report, d, lab("excluded.json"), jur_states, jurisdictions)
    if "rubric" in explicit:
        d = load_single("rubric", True)
        if d is not None:
            validate_rubric(report, d, lab("rubric.json"))

    elections_info = {}
    need_elections = explicit & {"elections", "candidates"}
    if need_elections:
        for stem, path in per_id_files(data_dir, "elections", ids_filter):
            d = load_json(report, path, lab("elections", stem + ".json"))
            if d is None:
                continue
            if "elections" in explicit:
                info = validate_elections(report, d, lab("elections", stem + ".json"), stem, jurisdictions)
            else:
                info = validate_elections(Report(), d, "", stem, None)
            if info:
                elections_info[stem] = info
    if "voting" in explicit:
        for stem, path in per_id_files(data_dir, "voting", ids_filter):
            d = load_json(report, path, lab("voting", stem + ".json"))
            if d is not None:
                validate_voting(report, d, lab("voting", stem + ".json"), stem, jurisdictions)

    candidate_ids = None
    if explicit & {"candidates", "evidence", "scores"}:
        cand_files = per_id_files(data_dir, "candidates", None)
        if cand_files:
            candidate_ids = set()
        for stem, path in cand_files:
            in_scope = "candidates" in explicit and (
                not ids_filter or any(stem == i or stem.startswith(i + "-") for i in ids_filter))
            rep = report if in_scope else Report()
            d = load_json(rep, path, lab("candidates", stem + ".json"))
            if d is None:
                continue
            einfo = elections_info.get(stem)
            if einfo is None and in_scope:
                epath = os.path.join(data_dir, "elections", stem + ".json")
                if os.path.exists(epath):
                    ed = load_json(Report(), epath, "")
                    if ed is not None:
                        einfo = validate_elections(Report(), ed, "", stem, None)
            ids = validate_candidates(rep, d, lab("candidates", stem + ".json"), stem,
                                      jurisdictions, einfo)
            candidate_ids |= ids

    evidence_ids = {}
    if explicit & {"evidence", "scores"}:
        for stem, path in per_id_files(data_dir, "evidence", ids_filter):
            rep = report if "evidence" in explicit else Report()
            d = load_json(rep, path, lab("evidence", stem + ".json"))
            if d is not None:
                evidence_ids[stem] = validate_evidence(rep, d, lab("evidence", stem + ".json"),
                                                       stem, candidate_ids)
    if "scores" in explicit:
        for stem, path in per_id_files(data_dir, "scores", ids_filter):
            d = load_json(report, path, lab("scores", stem + ".json"))
            if d is not None:
                validate_scores(report, d, lab("scores", stem + ".json"), stem, candidate_ids,
                                evidence_ids.get(stem, set()) if stem in evidence_ids else None)

    # plan-round2 4.2: elections, voting and candidates files come as a set.
    if explicit & {"elections", "voting", "candidates"}:
        stems = {}
        for sub in ("elections", "voting", "candidates"):
            for stem, _ in per_id_files(data_dir, sub, ids_filter):
                if JID_RE.match(stem):
                    stems.setdefault(stem, set()).add(sub)
        for jid, have in sorted(stems.items()):
            lacking = [x for x in ("elections", "voting", "candidates") if x not in have]
            if not lacking:
                continue
            msg = "has %s but not %s (the three files are added together)" % (
                " and ".join(sorted(have)), " or ".join(lacking))
            for sub in lacking:
                if strict:
                    report.error(lab(sub, jid + ".json"), "missing: " + jid + " " + msg)
                else:
                    report.warn(lab(sub, jid + ".json"), "missing: " + jid + " " + msg)
    if strict and "elections" in explicit and jurisdictions is not None:
        for jid, j in sorted(jurisdictions.items()):
            if ids_filter and jid not in ids_filter:
                continue
            pr = j.get("priority") if isinstance(j, dict) else None
            if isinstance(pr, dict) and pr.get("phase1") is True:
                for sub in ("elections", "voting", "candidates"):
                    if not os.path.exists(os.path.join(data_dir, sub, jid + ".json")):
                        report.error(lab(sub, jid + ".json"), "phase1 jurisdiction file missing")

    for e in report.errors:
        print("ERROR " + e, file=out)
    for w in report.warnings:
        print(("ERROR (strict) " if strict else "WARNING ") + w, file=out)
    for n in report.notes:
        print("NOTE " + n, file=out)
    failed = bool(report.errors) or (strict and bool(report.warnings))
    print("%s: %d error(s), %d warning(s)%s [%s]" % (
        "FAIL" if failed else "OK", len(report.errors), len(report.warnings),
        ", %d note(s)" % len(report.notes) if report.notes else "", ",".join(kinds)), file=out)
    return 1 if failed else 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="Validate data files (docs/plan.md section 5).")
    ap.add_argument("--only", default=None, help="comma-separated kinds: " + ",".join(KINDS))
    ap.add_argument("--ids", default=None, help="comma-separated jurisdiction or candidate ids")
    ap.add_argument("--data", default=DEFAULT_DATA, help="data directory (default: data)")
    ap.add_argument("--strict", action="store_true", help="treat warnings as failures (notes never fail)")
    ap.add_argument("--today", default=None, help="date YYYY-MM-DD that notes are judged against (default: today, UTC)")
    args = ap.parse_args(argv)
    if args.today is not None and not valid_date(args.today):
        print("--today must be a date YYYY-MM-DD", file=sys.stderr)
        return 1
    kinds = KINDS if not args.only else [k.strip() for k in args.only.split(",") if k.strip()]
    bad = [k for k in kinds if k not in KINDS]
    if bad:
        print("unknown kind(s): %s (allowed: %s)" % (",".join(bad), ",".join(KINDS)), file=sys.stderr)
        return 1
    ids = set(i.strip() for i in args.ids.split(",") if i.strip()) if args.ids else None
    if not os.path.isdir(args.data):
        print("data directory not found: %s" % args.data, file=sys.stderr)
        return 1
    return run(args.data, kinds, ids, args.strict, today=args.today)


if __name__ == "__main__":
    sys.exit(main())

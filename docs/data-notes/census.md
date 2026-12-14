# Census data, jurisdiction list and state tables (wp1-census)

Research date: 2026-12-13. This note covers `data/jurisdictions.json`, `data/excluded.json`, `data/states.json`, `scripts/census/` and `scripts/validate_data.py`.

## Method

- Source: ACS 5-year table-based Summary File, vintage 2024 (2020-2024), downloaded without an API key from `https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/`. Tables B01003, B02001 (E005), B02011 (E001), B05003 and B05003D. Geography names come from `Geos20245YR.txt`. `--vintage auto` probes the Summary File for the newest year; on 2026-12-13 it finds 2024 (2025 and 2026 return 404).
- Citizen voting-age population (CVAP) = cells 009 + 011 + 020 + 022 of B05003 (all races) and B05003D (Asian alone). The MOE of the Asian CVAP is the square root of the sum of the squared cell MOEs, summed again across member counties. A controlled-estimate code (-555555555) is read as MOE 0; other negative codes are read as missing.
- Counties (summary level 050) are grouped into prosecutor jurisdictions with `scripts/census/crosswalk.json`. In states where a cited law gives each county its own elected prosecutor, counties not listed there become single-county units with that law as the structure source. In district or circuit states (AR, FL, GA, HI, MA, NC, OK, TN, TX, UT) every qualifying county is listed explicitly.
- Place parts (summary level 155) are summed by place across the member counties of a jurisdiction. Place totals (160) supply the 250,000 threshold for a big city.
- Inclusion (plan 6.1) and tiers and ranks (plan 6.2) are applied after aggregation. Tier 2 ties are broken by Asian CVAP only; no election year is used anywhere. Tier 3 places jurisdictions with a big city whose part in the jurisdiction is at least 10% Asian alone first; each group is then sorted by Asian CVAP.
- DC and Puerto Rico are not processed. DC's Asian alone share is about 4%, so it would not qualify anyway.
- The script asserts that each jurisdiction's census block equals the sum of its member counties. A rerun keeps the earlier `acs.retrieved` date when the vintage is unchanged, so `--check` is reproducible byte for byte.

## Result

102 jurisdictions in 26 states: Tier 1 = 18, Tier 2 = 25, Tier 3 = 59, ranks 1-102 with no gaps. 32 ids have `phase1 = true` and the research package from plan 6.3. `data/excluded.json` lists five excluded states and, in a new `jurisdictions` array, one appointed office (`hi-maui`).

Structure status: 98 verified, 4 secondary (the Georgia circuits, sourced to an unofficial copy of O.C.G.A. 15-6-1 because the official Georgia code site could not be read).

## Differences from the provisional table (plan 6.3)

- Total population, Asian CVAP and MOE match the provisional table exactly for all 32 phase-1 ids, including `ca-santa-clara` (1,902,047; 419,975 ± 3,797).
- Removing `hi-maui` (formerly rank 26) moves every later id up by one: `hi-hawaii` 26, `md-howard` 27, `hi-kauai` 28, `ga-gwinnett` 29, `ca-solano` 30.
- Some one-decimal percentages in the table are rounded differently from the stored four-decimal shares: `ca-contra-costa` 0.1885, `ma-middlesex` 0.1365, `md-howard` 0.1925. The underlying counts are identical.
- `va-arlington` ranks 41 (Tier 2) and `va-prince-william` 63 (Tier 3, share 0.0968 after merging Manassas and Manassas Park), as the plan expected.

## Findings the lead should know about

1. **Maui does not elect its prosecuting attorney, so `hi-maui` was removed.** Section 8-3.2 of the Charter of the County of Maui (January 2023 edition, mauicounty.us) says the prosecuting attorney "shall be appointed by the mayor with the approval of the council"; a 2023 amendment adds a list of nominees from a nomination board but keeps the mayor's appointment. The Hawaii Office of Elections 2024 proclamation lists elected prosecuting attorneys for Honolulu, Hawaii County and Kauai only, and its 2026 Candidate's Manual lists the same three for 2028. The crosswalk now has an `appointed_offices` list. `build_jurisdictions.py` writes each such office to `excluded.json` under `jurisdictions` with `reason_code = appointed_by_mayor`, the charter as an official source, and census figures for Maui County alone (total population 164,522, Asian alone share 0.2817, Asian CVAP 32,153). The three `hi-maui` research files were deleted.
2. **Kalawao is skipped.** HRS 326-34 says Kalawao "shall not be or form a portion of the county of Maui", and no source found says who prosecutes there. The crosswalk lists county 15005 under `skip_counties`, so the pipeline drops it instead of merging it into Maui or making it a 67-person jurisdiction of its own. The statute page (capitol.hawaii.gov) refused automated access on 2026-12-13; the quotation comes from the earlier research pass.
3. **Bronx County does not qualify** (total population 1,404,779, Asian alone 4.16%, Asian CVAP 33,574, no qualifying place part). It belongs on the not-covered page with the other four New York City counties as context.
4. **Massachusetts Northwestern District** includes the town of Athol (Worcester County) by M.G.L. c. 12, section 13. The figures for `ma-northwestern` cover Franklin and Hampshire counties only, because the pipeline works at county level. Worcester County itself (Middle District) does not qualify.
5. **Prosecutorial districts that merged counties:** `fl-sixth-circuit` (Pasco and Pinellas, Fla. Stat. 26.021) and `nc-district-18` (Chatham and Orange, G.S. 7A-60). Both qualify only through place parts (Pinellas Park; Chapel Hill). Oklahoma District 14 is Tulsa County alone (Oklahoma District Attorneys Council). Pawnee County belongs to District 10, not 14.
6. **Texas office titles:** Collin, Dallas, Denton, Tarrant and Brazoria elect criminal district attorneys (Gov. Code 44.001). Fort Bend (268th Judicial District) and Williamson (26th Judicial District) elect district attorneys (Gov. Code 43.181, 43.113, 24.445, 24.128).
7. **Utah:** Salt Lake County is the only county with a district attorney (Office of the Legislative Auditor General report, 2025). Other Utah counties have county attorneys.
8. **Excluded states:** NJ (appointed by the governor, NJ Const. art. VII, sec. II, para. 1), CT (state's attorneys appointed by the Criminal Justice Commission), DE, AK and RI (statewide prosecution by the attorney general or the Department of Law). Qualifying counties at county level: NJ 7 (Middlesex, Somerset, Hudson, Bergen, Mercer, Morris; Atlantic through a place), AK 6, CT 0 (ACS now uses Connecticut planning regions as county equivalents), DE 0, RI 0.

## Unverified or weakly sourced items

- Georgia circuits (`ga-gwinnett`, `ga-forsyth`, `ga-fulton`, `ga-dekalb`): secondary source only.
- Several official sites refused automated access (bot checks or HTTP 403): Arizona, Florida, Georgia (main pages), Michigan, Missouri, New York, Ohio, Wisconsin, Minnesota's main elections page, and parts of the Texas and Tennessee sites. These checks were not bypassed. Links that could not be read and were not confirmed through an official search result are stored as unverified. California's legislative site also refused direct access; the California constitutional and Elections Code text was confirmed through search results that quote the official leginfo pages.
- `data/states.json`, fields still unverified (null):
  - term_years: AR, CA, FL, GA, IN, OK, TN, TX, UT
  - partisan and election_system: AR, AZ, FL, IL, IN, MI, MO, NC, OH, OK, OR, PA, TN, TX, UT, WI
  - primary_access: the same states plus GA, MA and NV
  - state election office URL: AZ, FL, MI, MO, OH, TN, WI
  - register link: AR, AZ, FL, IN, MI, MO, NV, OH, OK, PA, WI
  - check_registration link: AZ, FL, GA, HI, MI, MO, NV, OH, OK, UT, WI
  - polling_place_lookup link: AR, AZ, FL, GA, IL, IN, MI, MO, NC, NV, OH, OK, OR, TN, VA, WA, WI
- `cycle_note_code` is set only where a cited source fixes the cycle: presidential years for CA (AB 759, plan section 20), HI, IL and WI; midterm years for MO; odd years for PA and VA. It is null elsewhere.
- The Fairfax County entry relies on the lead's verification (plan section 20) that the office also serves the City of Fairfax; the office's home page did not show that text to an automated reader.

## Update for the fix-B package (2026-12-13)

### What changed

- `hi-maui` left the jurisdiction list (findings 1 and 2). The list now has 102 entries and 32 phase-1 ids, and `excluded.json` gained the `jurisdictions` array described above.
- `scripts/validate_data.py` checks the new array: id pattern and state prefix, no overlap with `jurisdictions.json`, `reason_code` from the exclusion enum plus `appointed_by_mayor`, an official source, and census fields of the right type. The array is optional.
- The validator now enforces plan 21.2 and 21.5 for candidates. `list_status` may not be null; the only non-null unverified value is `{"v": "none_yet", "src": [], "status": "unverified"}`. Candidate `party` must be one of DEM, REP, LIB, GRN, IND, NPP, WFP, CON or OTH, while contest history keeps the official party names. `scripts/update/steps.py` maps party labels to these codes (DFL becomes DEM; an unknown label becomes OTH).
- All 32 candidates files now carry the `none_yet` placeholder. None of the sources previously cited for `none_yet` was an official candidate list, so none keeps `verified`. Candidate parties in the eight Virginia and New York files use the codes.
- `states.json`, in the priority order of the task (sources retrieved 2026-12-13):
  - NY: partisan and partisan primary from the NYC Board of Elections certified 2023 Queens primary recap.
  - HI: majority-primary system from the 2024 Candidate's Manual; polling-place link to the Office of Elections voter service centers page.
  - WA: four-year term from RCW 36.16.020; registration link to VoteWA.
  - TX: registration check and polling-place lookup from the links on VoteTexas.gov.
  - NV: partisan primary and general from Clark County's 2026 contests and candidates list.
  - VA: partisan, `other` and open primary from Va. Code 24.2-509 and 24.2-530; registration link from the Department of Elections portal.
  - MA: four-year term from M.G.L. c. 12, section 12; partisan primary and general from the 2026 PD43+ contests.
  - MD: partisan closed primary from the State Board's primary elections page; polling-place search linked from its look-up page.
  - GA: partisan primary and general from Gwinnett County's official 2024 summary reports.

### Where the data work stopped

Task 4 was worked in the order given and stopped inside step (d), after Georgia. The states from Illinois onward were not reached. Still open from earlier steps:

- (a) New York and Virginia have not published 2027 calendars or deadlines, so those dates stay null. The 2023 Arlington general appears in the state CSV only as precinct rows with no printed total, so it stays null rather than a hand-made sum.
- (b) The California term length is not stated in Government Code 24200, 24201 or 24009, Elections Code 1300 or Constitution article XI (Elections Code 1300(d) gives six years only for district attorneys elected in 2022), so `term_years` stays unverified in the state table and the California files. `term_limit_code` was not researched. `incumbent.since` was filled for Los Angeles only; the official pages tried for the other Tier 1 offices either gave no date or refused access.
- (c) The Kauai 2021-2022 special election was run by the county, is not on the state results page, and kauai.gov refused automated access, so its votes stay unverified.
- (d) Texas term, partisan and primary fields stay unverified because the Texas statutes site renders only through JavaScript. The official Georgia code site (advance.lexis.com) also returns no readable text, so the four Georgia circuits keep their secondary source.

### Five new values re-fetched

Drawn at random (seed 20261213) from the 18 values added in this package, then fetched again on 2026-12-13.

| Value | Source | Result |
|---|---|---|
| San Mateo 2018 primary registered voters, 388,456 | SoS 2018 primary Statement of Vote, participation by county | pass |
| Washington county officer term, 4 years | RCW 36.16.020 | pass |
| Maui prosecuting attorney appointed by the mayor | Maui County Charter, section 8-3.2 | pass |
| Texas registration check link | VoteTexas.gov "Am I Registered?" link | pass |
| Fort Bend 2026 Republican primary DA total, 42,837 | Fort Bend Clarity results, contest total | pass |

## Open questions for the lead

1. The site needs to read the new `excluded.json` `jurisdictions` array if the not-covered page should mention Maui.
2. `structure.v` has no enum in the plan. The validator accepts `single_county`, `county_plus_cities`, `multi_county_district` and `consolidated_city_county`.
3. Extra fields written beyond the plan's schema: `excluded.json` has a top-level `acs_vintage` and a `rule` per qualifying county. Nothing in the plan forbids them.
4. Minnesota county attorney races are nonpartisan with a primary that nominates the top two; this is stored as `election_system = top_two_primary`, `primary_access = nonpartisan`. If WP4 renders `top_two_primary` as a Washington-style party-preference primary, MN may need `other`.

## City prosecutor records (r3-census, 2026-12-14)

The input is the `city_offices` array in `scripts/census/crosswalk.json`. It was copied from the final JSON block of `docs/data-notes/round3-city-screen.md`, together with that block's 11 source objects and their retrieval dates. Each place GEOID was checked against the 2024 Geos file. This package did no new research and made no fetches.

Each entry becomes a record with `unit_type = city`, placed after every county-level record (plan-round3 2.3):

- The census block covers the whole place (summary level 160) and uses the same five tables as a county. Asian CVAP and its MOE are computed exactly as for a county.
- `counties` lists every county that holds part of the place (summary level 155). `tz` is taken from the `parent_id` record.
- `case_scope` is `misdemeanor_only`. `structure` is `city`, verified, with the sources from the screen. `inclusion` is `city_prosecutor` with one qualifying place.
- `priority.tier` is null, `phase1` is false and `research_pkg` is null. Ranks continue after the last county rank (102), ordered by Asian CVAP, descending, then by place GEOID.
- `major_city` is null and `places` is empty.

The build stops with an error if any of the following holds: the GEOID is not in the ACS data or lies in another state; `parent_id` is not a county-level record on the list; the city's part in the parent jurisdiction has fewer than 25,000 residents or an Asian alone share below 10%; another listed jurisdiction holds more of the city's residents than the parent; or the id is already used by a county record, an appointed office or another city. The 102 county-level records and `data/excluded.json` are unchanged. With an empty `city_offices` the output is byte-identical to the earlier files.

`--list-places` prints every qualifying place part, not only the 12 per jurisdiction kept in `places`, as tab-separated rows (jurisdiction id, GEOID, name, population in the jurisdiction, Asian alone share). For the 2024 vintage it lists 399 place parts in 100 jurisdictions, matching Appendix A of `docs/plan-round3.md`. It writes nothing.

| Rank | id | `parent_id` | Total population | Asian alone share | Asian CVAP ± MOE |
|---|---|---|---|---|---|
| 103 | `ca-los-angeles-city` | `ca-los-angeles` | 3,857,263 | 0.1214 | 313,467 ± 4,199 |
| 104 | `ca-san-diego-city` | `ca-san-diego` | 1,389,526 | 0.1761 | 157,923 ± 2,997 |
| 105 | `wa-seattle-city` | `wa-king` | 754,195 | 0.1765 | 77,219 ± 2,208 |
| 106 | `ca-long-beach-city` | `ca-los-angeles` | 455,548 | 0.1311 | 42,346 ± 1,601 |
| 107 | `ca-redondo-beach-city` | `ca-los-angeles` | 69,291 | 0.1774 | 7,733 ± 695 |

All five cities lie within a single county. Their pages show as pending until `r3-city-data` writes their `elections`, `voting` and `candidates` files.

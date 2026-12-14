# Election data notes: east package (WP3)

Retrieved and reviewed 2026-12-13. Covers 15 jurisdictions: ny-queens, ny-richmond, ny-new-york, ny-kings,
tx-collin, tx-fort-bend, mn-ramsey, va-fairfax, va-loudoun, va-arlington, va-prince-william, ma-middlesex,
md-montgomery, md-howard, ga-gwinnett.

Files written: `data/elections/<id>.json`, `data/voting/<id>.json` and `data/candidates/<id>.json` for all 15,
plus 8 evidence files in `data/evidence/`. Following the owner's instruction to prioritize large jurisdictions
with a high Asian share, the research went deepest on the six races on the ballot in 2027 (Fairfax, Loudoun,
Arlington, Prince William, Queens, Staten Island). The other nine jurisdictions have their next regular
election in 2028–2030, so their files carry verified history and office rules but many voting fields stay
unverified.

Validation: `python scripts/validate_data.py --only elections,voting,candidates,evidence --ids <15 ids>`
passes with 0 errors and 0 warnings, also under `--strict`.

## 1. What is verified and what is not

### Which races are on the 2027 ballot

| Jurisdiction | Next cycle | Status | Basis |
|---|---|---|---|
| Fairfax, Loudoun, Arlington, Prince William | 2027 | verified | VA ELECT five-year calendar lists Commonwealth's Attorney in the 2027 general |
| Queens, Richmond (Staten Island) | 2027 | unverified (derived) | County Law § 926 four-year term; last elected 2023 |
| New York County, Kings | 2029 | unverified (derived) | Same; last elected 2025 |
| Gwinnett | 2028 | unverified (derived) | Last elected 2024 |
| Collin, Fort Bend, Ramsey, Middlesex, Montgomery, Howard | 2030 | unverified (derived) | Last elected 2026 |

No specific date was derived from a rule. Virginia's 2027 dates come straight from the state calendar:
general election 2027-11-02, and "Primary if held: June 15". Virginia's 2027 deadlines (registration, early
voting, mail ballots) are not yet published; the Calendars page offers only a 2026 deadlines file. Those
key dates are therefore present but null. New York has not published a 2027 political calendar
(`elections.ny.gov/2027-political-calendar` returns 404), so every 2027 New York date is null.

### Virginia modelling choices

- A Commonwealth's Attorney's party label does not appear on the ballot (Va. Code § 24.2-613), but parties
  nominate candidates and each party chooses its own method (§ 24.2-509). For that reason
  `election_system` is set to `other` (verified) and `partisan` to true.
- Each Virginia 2027 contest list contains one primary with `party: null` and `conditional: true` (date
  2027-06-15, verified), plus the general. Primary key dates were deliberately left out, so no calendar
  event is generated for a primary that may never take place. Under § 24.2-509 B, a party whose last
  nominee won after a primary must use a primary unless the incumbent consents to another method. That
  probably applies to the Democrats in Fairfax and Arlington, but it has not been confirmed.
- `primary_access` is `open` (verified, § 24.2-530: any qualified voter may vote, but in only one party's
  primary).
- `incumbent.since` is January 1 after election (§ 24.2-217), cross-checked against each office's own page.

### New York modelling choices

- Results come from the NYC Board of Elections certified recap CSVs. A candidate's votes are summed across
  every party line, and the lines are listed in the `party` field (for example "Democratic / Working
  Families"). `ballots_cast` is the recap's Total Votes plus Unrecorded.
- DA races are not ranked-choice (vote.nyc's RCV page names only the mayor, public advocate, comptroller,
  borough presidents and the City Council), so `system` is `plurality`.
- `official_languages` for Queens is verified as es, zh, ko, bn from the BOE 2025 annual report, which
  calls English, Spanish, Chinese, Korean and Bengali "all covered languages". Because that list is
  citywide, the per-county lists for the other three boroughs stay unverified.

### Other states

- **Texas.** Collin and Fort Bend results come from official county reports. Term length, primary type,
  early voting and online registration stay unverified, because the Texas SOS and constitution sites
  either moved or did not render. Mail voting (`excuse_required`) and photo ID come from VoteTexas.gov.
  `photo_id_required` was chosen because the page says ID "must" be presented; the page also allows a
  Reasonable Impediment Declaration with other documents.
- **Minnesota.** Term (4 years, § 382.01) and the top-two nonpartisan primary (chapter 204D) are verified
  from the Revisor. Results come from the SOS county-races files. The SOS website blocks automated
  fetches, which is why most voting methods remain unverified.
- **Massachusetts.** 2026 results come from PD43+ (electionstats.state.ma.us). The four-year term is now
  verified from M.G.L. c. 12, section 12 on malegislature.gov. The Secretary's pages returned redirect
  loops, so primary access and voting methods remain unverified.
- **Maryland.** The term, closed primary, mail voting, early voting, same-day registration and drop boxes are
  all verified. The official results pages list write-ins as a separate row but give no total, so the
  totals in the files are sums of the official rows. The 2026 primary date stays null: the SBE calendar
  PDF gives only "4th Tuesday in June", and the date itself could not be read reliably from the layout.
- **Georgia.** Results come from Gwinnett's official 2024 summary reports. The SOS site returned 403, so
  most voting fields stay unverified.

### Incumbents with incomplete fields

- `since` and `how` are unverified for Kings (Gonzalez served as acting DA before his 2017 election),
  Collin, Fort Bend, Ramsey, Middlesex (Ryan was appointed in 2013 according to news reports only) and
  Gwinnett.
- The Prince William elections office could not be reached (403), so its URL and phone are unverified.
  The Ramsey, Montgomery, Fort Bend, Gwinnett and Massachusetts office phones also stay unverified: the
  pages found showed only general county numbers or none at all.

### 2027 candidates (preliminary, secondary sources)

| Race | Candidate | Status | Source |
|---|---|---|---|
| Fairfax | Steve Descano (incumbent) | incumbent_undeclared | Office page; Patch 2026-11-10 (spokesperson did not confirm a bid) |
| Fairfax | Brittany Dunn-Pirio | declared, Democratic primary | FFXnow 2026-09-23 |
| Loudoun | Bob Anderson (incumbent) | incumbent_undeclared | Office page; VPAP lists him (R) for 2027-11-02 |
| Loudoun | Ryan Ruzic | declared, Democratic nomination | Loudoun Now 2026-05-06; Blue Ridge Leader |
| Arlington | Parisa Dehghani-Tafti (incumbent) | incumbent_undeclared | Office page |
| Prince William | Amy Ashworth (incumbent) | incumbent_undeclared | Office page |
| Queens | Melinda Katz (incumbent) | incumbent_undeclared | Office page; USA TODAY 2026-12-12 quotes a spokesperson: "She fully plans to run for re-election." |
| Richmond | Michael E. McMahon (incumbent) | incumbent_undeclared | Office page |

No Republican or other challenger has been confirmed for any of these races. The Fairfax Republican
committee is reported to be seeking a candidate.

## 2. Source conflicts and anomalies

- **VA calendar URL.** The plan (§ 20) gives `Five_year_election_day_calendar_2026_2030.pdf` (underscore),
  which returns a 404 page. The working file is `Five_year_election_day_calendar-2026_2030.pdf` (hyphen).
- **Write-ins over 5% on a one-candidate ballot.** In Fairfax's 2023 general, Descano was the only
  candidate on the ballot, yet write-ins took 66,519 of 296,254 votes (22.5%). In Staten Island's 2023
  general, write-ins were 6.5%. The plan treats only write-ins under 5% as uncontested, so both contests are
  coded `uncontested: false`. The 2023 Arlington general was uncontested, but the state CSV has no vote
  rows, so its votes are null.
- **Fort Bend.** The county results page labels both 2026 elections "Official Results", but the Clarity
  data still reports 197 of 201 precincts for the general and 196 of 201 for the primaries. The contest
  totals are now filled from Clarity's contest total field (`T`): general 320,634, Republican primary
  42,837, Democratic primary 61,771. The 2026 general's ballots cast (336,301) and registered voters
  (588,503) come from the county's typed "Election Reconciliation - Official Totals" (Texas SOS form
  12-2). The primary reconciliation is a handwritten scan that combines both parties, so primary ballots
  and registered voters stay null.
- **Collin 2022 general.** Willis appears only on the county's "Unopposed Candidates Declared Elected"
  list; no votes were counted for the office, so his votes are null.
- **Collin 2018 primary.** The report's ballots-counted figure (68,720) may cover both parties' primaries,
  so it was not used as ballots_cast for the Republican contest.
- **Gwinnett 2024 general.** The official report shows Total Votes of 321,795, with 15,674 unresolved
  write-ins listed separately. The file uses the official total.
- **Ruzic.** Patch spells the name "Ruzik" in one URL. Every other source, including his campaign site,
  uses "Ruzic".
- **FFXnow correction.** FFXnow corrected its headline: Dunn-Pirio's earlier prosecution work was for the
  Frederick County office, not Fairfax.

## 3. Evidence search log

For every candidate in each 2027 race, the same source types were searched on 2026-12-13: campaign site,
current office site, local newspaper questionnaires, Ballotpedia candidate surveys, and debate or forum
coverage. In all six races, no 2027 questionnaire, Ballotpedia survey or debate was found, because the
races are only beginning. Older debate coverage turned up for 2019 and 2023.

| Candidate | Campaign site | Office site | Questionnaire / Ballotpedia survey | Debate / interview | Items |
|---|---|---|---|---|---|
| Descano | stevedescano.com (vision page used) | fairfaxcounty.gov/commonwealthattorney (about-us, taking-root, common-misconceptions) | none for 2027 | none for 2027 | 6 (5 A, 1 B) |
| Dunn-Pirio | brittanyforfairfax.com | n/a (not an officeholder) | none | none; FFXnow launch article read | 3 B |
| Anderson | votebobanderson.com/about | loudoun.gov/4256 (no policy text) | none for 2027 | WJLA 2023 interview | 2 B, 1 C |
| Ruzic | ruzic4loudoun.com | n/a | none | Loudoun Now, Blue Ridge Leader, Patch launch coverage | 0 |
| Dehghani-Tafti | none found for 2027 | arlingtonva.us Meet-Parisa | none for 2027 (2023 GGWash and Connection Q&As exist) | none for 2027 | 4 A |
| Ashworth | voteashworth.com | pwcva.gov bio (no policy text) | none for 2027 | Prince William Times, 2023 | 1 B, 2 C |
| Katz | katzforny.com (no dimension-specific text) | queensda.org (criminal-practice-policy, major-crimes-division) | none for 2027 | none for 2027 | 3 A |
| McMahon | mcmahonforda.com | statenislandda.org (our-efforts, about-michael-mcmahon, home) | none for 2027 | none for 2027 | 2 A, 1 C |

Ruzic's file has no items. His public statements so far concern the rule of law and equal protection
and do not address any rubric dimension. Every item is type A, B or C; none is type D. No item carries a
score.

**Quote check.** Every quote was re-fetched with curl, HTML-unescaped, whitespace-collapsed and matched
verbatim (21 of 21 passed). arlingtonva.us blocks curl (403), so the four Arlington quotes were instead
confirmed character for character through a separate web-fetch tool. The method differs, and the lead
may wish to re-check these four by hand.

## 4. Re-fetch of 5 random sources

Five sources were drawn with a fixed seed from the 128 distinct source URLs in the 45 files, then
re-fetched on 2026-12-13.

| Source | HTTP | Check |
|---|---|---|
| voterlookup.elections.ny.gov | 200 | NYS BOE voter search page loads |
| elections.virginia.gov/citizen-portal/ | 200 | Citizen Portal registration page loads |
| voterservices.elections.maryland.gov/PollingPlaceSearch | 200 | Polling place search loads |
| ruzic4loudoun.com | 200 | Campaign page names Ryan Ruzic |
| revisor.mn.gov/statutes/cite/204D/full | 200 | Contains the top-two nominee rule used for `election_system` |

## 5. For the lead to double-check

1. Correct the Virginia calendar URL in plan § 20 (hyphen, not underscore).
2. Decide whether a single-candidate ballot with write-ins of 5% or more should count as contested
   (Fairfax 2023: 22.5%; Staten Island 2023: 6.5%). Both are currently coded as contested.
3. Virginia `election_system` is `other`, because the party chooses its nomination method. Confirm that
   this is preferred to `partisan_primary_general`.
4. Virginia conditional primaries have no key dates. Confirm that the ICS builder skips contests marked
   `conditional: true` or contests without key dates.
5. Agree on what `incumbent.since` and `how` mean for someone first appointed or acting (Gonzalez, Ryan).
6. Fort Bend 2026 results show 197 of 201 precincts on a page labelled official, although the
   reconciliation form gives official totals. Confirm that the Clarity contest totals are final.
7. Anderson: VPAP lists him for 2027 with campaign finance activity, but no announcement was found. He is
   coded `incumbent_undeclared`.
8. Texas `photo_id_required` against `photo_id_requested`, given the reasonable-impediment option.
9. The four Arlington evidence quotes were confirmed through a web-fetch tool rather than curl.
10. Sources to watch for 2027 dates: the VA ELECT 2027 deadlines calendar, the NYS BOE 2027 political
    calendar, and the NYC BOE 2027 notices.

## 6. Update for the fix-B package (2026-12-13)

- Every candidates file uses `{"v": "none_yet", "src": [], "status": "unverified"}` for `list_status`; none of the earlier `none_yet` sources was an official candidate list. Queens, Richmond, Arlington and Prince William list an incumbent as `incumbent_undeclared` while the list itself is `none_yet`.
- Candidate `party` values are now plan codes (DEM, REP). Contest history keeps the official party names, including the multi-line New York labels.
- Fort Bend's 2026 totals, ballots cast and registered voters were filled as described in section 2. Massachusetts term length is verified from M.G.L. c. 12, section 12.
- Not found: the New York 2027 political calendar, Virginia's 2027 registration, early voting and mail deadlines, and a printed 2023 Arlington general total.
- The data work stopped inside the state-table step; `census.md` records where, together with the five re-fetched values.

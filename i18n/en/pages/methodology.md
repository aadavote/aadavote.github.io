# Methodology

This page explains which places the guide covers, where its numbers come from, how the "votes needed" comparison is calculated, and how the candidate positions index works.

## Which places are covered

The guide is organized by prosecutor jurisdiction, the area that elects one District Attorney or equivalent officer. In most states this is a county. In Virginia, one Commonwealth's Attorney can serve a county together with independent cities. In some states, such as Massachusetts, Georgia and Florida, one prosecutor serves a district of several counties. Most cities are shown only as background, because prosecutors are usually not elected by city. The exception is described under "City prosecutors" below.

A jurisdiction is included if it meets either rule:

1. At least 10% of its residents are Asian alone.
2. It contains a city, town or other Census place with at least 25,000 residents inside the jurisdiction, at least 10% of whom are Asian alone.

The population figures come from the American Community Survey (ACS) 5-year estimates for {{acs_period}}, published by the U.S. Census Bureau. The guide currently lists {{jurisdiction_count}} jurisdictions.

New Jersey, Connecticut, Delaware, Alaska and Rhode Island do not elect local prosecutors, so they are not covered. The [areas not covered](../not-covered/) page explains why.

Detailed election research starts with the largest jurisdictions and those with the highest Asian American share, and with places where an election is near. Other jurisdictions show Census figures, the office title and state election links, with election details marked as data pending until they have been checked.

### City prosecutors

In a few cities, voters elect a City Attorney or City Prosecutor who prosecutes misdemeanors committed in that city. Felonies there are still prosecuted by the county's District Attorney. The guide has a separate page for such a city when two things are confirmed from official sources: the office is filled by election, and it prosecutes misdemeanors. The city must also be on the list of places described above, with at least 25,000 residents, at least 10% of whom are Asian alone. Elected city attorneys who handle only civil matters are not included.

A city page shows the city election and a summary of the county election, because voters in that city vote in both. Its population and eligible-voter figures are for the city. Its calendar feed carries the dates of both elections.

### Full guide and basic information

The Election data column of the [list of places](../places/) shows how complete each jurisdiction page is.

- **Full guide**: election dates, voting rules, past results, the votes-needed comparison and, once they have been researched, candidates and the candidate positions index.
- **Basic information**: the most recent contested election for the office and the votes-needed comparison based on it, the current officeholder and official voting links. Candidates and their positions have not been researched yet, and the page says so.
- **Pending**: Census figures, the office title, state election links and the calendar feed. Election details have not been checked yet.

A page with basic information becomes a full guide once its dates, voting rules and candidates have been researched.

## Why the guide uses "Asian alone"

The Census asks people to report one or more races. "Asian alone" counts people who reported only Asian. "Asian alone or in combination" also counts people who reported Asian together with another race.

The guide uses Asian alone as its main measure because the Census table of citizens aged 18 and over by race (table B05003D) is published only for the "alone" groups. Citizens aged 18 and over are the people eligible to vote, and the votes-needed comparison depends on that number. Using the same definition for the inclusion threshold and for eligible voters keeps the two consistent.

The Asian alone measure undercounts multiracial Asian Americans. The gap is largest in Hawaii. Each jurisdiction page therefore also shows the alone-or-in-combination share (table B02011).

Census race data do not count people of Arab or Iranian origin as Asian. The federal standards in place when these data were collected classified people with origins in the Middle East and North Africa as White; the standards revised in 2024 create a separate Middle Eastern or North African category. The guide is available in Arabic and Persian, but these communities are not included in its Asian American figures.

## Election information and sources

Dates, rules, candidate lists and results come from official sources wherever possible: state and county election offices, statutes and certified results. Every value on a jurisdiction page links to its source and the date it was retrieved.

- **Verified** values come from an official source.
- Values from a **secondary source**, such as a news report or a reference website, carry a visible "secondary source" mark.
- Values that could not be checked are shown as **not yet verified**, with a link to the official election office.

The guide never estimates a date. When the next election year follows from the length of the term but has not been confirmed, the page says "expected in" that year and marks it as not yet verified. Calendar feeds include only verified dates.

## How much could votes matter

This section compares the margin of a recent election with the number of Asian American eligible voters in the jurisdiction. It describes sizes. It does not predict how anyone votes.

### Choosing the reference contest

The rules are fixed and applied the same way everywhere:

1. Take the most recent complete election cycle with verified results (a regular election, or a more recent special election). Recall elections are not used.
2. Within that cycle, consider every contest in which the eventual winner faced at least one opponent: primaries, runoffs and general elections. Two kinds of contest are left out. The first is a primary without a party that did not decide the office, such as a nonpartisan or top-two primary that only advances candidates to the general election; the gap between first and second place in such a primary decided nothing. The second is any contest that the eventual winner did not win. Among the remaining contests, choose the one with the smallest margin as a share of all votes cast in it. This captures party primaries that decide the outcome in places dominated by one party, and primaries in which a candidate wins the office outright with a majority.
3. If no contest in that cycle remains after step 2, because every contest was uncontested or the only contested ones were left out, the cycle is treated as uncontested. The page says so and also looks back up to three earlier cycles for the most recent one with a contest that remains after step 2. Both are shown.
4. If no such contest is found, or a remaining contest lacks the verified vote counts the calculation needs, nothing is calculated and the page gives the reason.

In ranked-choice contests, the figures use the final round of counting.

### Formulas

W and R are the votes of the winner and the runner-up, T is all votes cast in the contest, B is all ballots cast (when known), A is the number of Asian American eligible voters with margin of error e, and CV is the number of all eligible voters.

Some official reports print the votes for each candidate but no total for the contest. In that case T is the sum of the votes for the listed candidates, and the page notes this. The sum is used for every figure that depends on T: the margin share used to choose the reference contest, the votes needed to force a runoff, turnout, roll-off, the shares in the results table and the votes cast in an uncontested election. No total is derived when any candidate's votes are missing, and B is never derived.

| Measure | Formula | Meaning |
|---|---|---|
| Margin | M = W − R | Votes between first and second place |
| New votes needed | M + 1 | Additional voters who, all voting for the runner-up, would have put the runner-up ahead |
| Changed votes needed | floor(M / 2) + 1 | Voters who would have needed to vote for the runner-up instead of the winner |
| Votes needed to force a runoff | max(0, 2W − T) | In a primary where a majority wins outright: additional votes for other candidates that would have kept the winner below a majority |
| Share of Asian American eligible voters | N / A, range N / (A + e) to N / (A − e) | N is one of the vote counts above; the range reflects the survey margin of error |
| Turnout among eligible voters | T / CV | Votes in the contest as a share of all eligible voters |
| Roll-off | 1 − T / B | Voters who cast a ballot but skipped this contest |

When the most recent cycle was uncontested, the page shows the votes cast in it (T) and how many times that number the Asian American eligible voters represent (A / T).

The places table groups jurisdictions by the share of Asian American eligible voters that the new votes needed represent: 5% or less, more than 5% to 25%, more than 25% to 100%, and more than 100%.

### Labeled assumptions

Turnout by race is not published at the county level, so any turnout figure for Asian American voters is an assumption. Each page shows three illustrative scenarios in which Asian American eligible voters take part at 60%, 80% or 100% of the overall rate (T / CV). For each scenario, the estimated number who did not vote is A × (1 − min(1, ρ × T / CV)), where ρ is 0.6, 0.8 or 1.0, and the page shows the new votes needed as a share of that number. The three values of ρ are chosen for illustration; they are not estimates of actual turnout.

### Limits

- Eligible-voter counts are five-year averages from a sample survey ({{acs_period}}) and do not match any single election year.
- In a closed party primary only voters registered with that party can take part, so the number of Asian American eligible voters overstates who could vote. Pages note this when the reference contest is a closed primary.
- The Asian alone measure undercounts multiracial Asian Americans.
- The figures compare sizes and do not predict how any group votes.

## Candidate positions index

The index places candidates on a scale from 1 (more lenient approach) to 5 (stricter approach) on criminal justice policy. It describes documented positions. A higher or lower value is not better or worse, and the guide does not recommend any candidate.

- Six dimensions form the composite index. Two more, accountability for police misconduct and prosecution of hate crimes, are shown separately because they do not sit on the lenient-to-strict scale.
- The composite index is the average of the scored composite dimensions, rounded to one decimal place, shown with the lowest and highest dimension scores and the number of dimensions scored.
- A dimension is scored only with at least one record in office, written policy, campaign platform or signed questionnaire, or two direct quotes from different sources. Descriptions by third parties are used only as background.
- The composite index needs at least three scored dimensions. Otherwise the page shows "insufficient information".
- No evidence means no score. It never stands for a middle value.
- The same kinds of sources are searched for every candidate in a race.
- Draft assessments are prepared with the help of an automated process and are never shown as numbers. They appear as "assessment pending review" until a maintainer has checked every piece of evidence.
- Candidates and readers can report errors and send sources through the link on each candidate card.
- City prosecutors handle misdemeanors only. For those offices the index leaves out two topics that arise only in felony cases: the death penalty and the transfer of minors to adult court.

{{rubric}}

## Translations

The English text is the source. Other language versions are produced by machine translation and may contain errors; the English version and official election offices take precedence. Candidate names, official office names and web addresses are not translated.

# Asian American DA Vote Guide

A static, multilingual voter guide for District Attorney (DA) elections, and elections for similar prosecutor offices, in U.S. jurisdictions where Asian Americans make up a large share of residents. For each covered jurisdiction it shows when and how to vote, how close the last election was compared with the number of Asian American eligible voters, documented positions of the candidates, and a calendar feed for official election dates.

The site is at <https://aadavote.github.io/> and is published with GitHub Pages from the repository `aadavote/aadavote.github.io`. Data files live in `data/` and record a source and a retrieval date for every fact. A value that cannot be verified is stored as `null` and shown as not yet verified. The design and the file formats are described in `docs/plan.md` and `docs/plan-round2.md`.

## Audience

The guide is written mainly for Asian American voters, and its analysis uses the number of Asian American eligible voters (citizens aged 18 and over). Anyone who votes in a covered jurisdiction can use it, and the nonpartisan rules below apply in full.

## Languages

The content is written in English and translated into 21 other languages: Spanish, Simplified Chinese, Traditional Chinese, Korean, Japanese, Vietnamese, Filipino, Ilocano, Hmong (White Hmong, RPA spelling), Khmer, Thai, Hindi, Bengali, Punjabi, Gujarati, Telugu, Tamil, Urdu, Arabic, Persian and Brazilian Portuguese. The list of languages is kept in `config/languages.json`.

All translations are machine-generated, and every translated page says so. Native speakers should review Hmong, Khmer and Ilocano first, then Telugu, Tamil and Thai; `docs/operations.md` describes how. Dates are shown in the Gregorian calendar in every language.

## Coverage

Each jurisdiction page has one of three levels, shown in the Election data column of the list of places:

- **Full guide**: election dates, voting rules, past results, the votes-needed comparison and, once researched, candidates and the candidate positions index.
- **Basic information**: the most recent contested election and the votes-needed comparison based on it, the current officeholder and official voting links. Candidates have not been researched, and the page says so. These pages have `"coverage": "basic"` in `data/elections/<id>.json`; the monthly pipeline only checks their dates.
- **Pending**: Census figures, the office title, state election links and the calendar feed only.

A few cities elect their own City Attorney or City Prosecutor, who prosecutes misdemeanors committed in the city while the county-level DA prosecutes felonies. Where at least 10% of a city's residents are Asian American, the city has its own page (id `<state>-<city>-city`), listed right after its county. The city page summarizes the county DA race and links to it, and the city's calendar feed also carries the county's dates. Two rubric dimensions, the death penalty and the transfer of minors to adult court, do not apply to these offices; the rule is kept in `src/case-scope.json`.

## Nonpartisan statement

This guide does not recommend, endorse or rank candidates and does not tell anyone how to vote. Candidates are listed in ballot order, or alphabetically by surname when there is no official order. The candidate position index describes documented positions on a scale from "more lenient approach" to "stricter approach"; a higher or lower value is not better or worse. A score appears only after a maintainer has reviewed the evidence behind it. Official election offices are the authority on all dates and rules, and every page links to them.

## Requirements

- Node.js 22 or later (the build and tests use no npm packages; do not run `npm install`)
- Python 3.10 or later (standard library only)

## Build and test

```sh
python scripts/validate_data.py --strict         # check every data file
node build/build.mjs --strict --out <temp dir>/dist   # build the site
node build/tools/i18n-check.mjs --strict         # check translations
node --test tests/                               # site tests
node --test worker/test/                         # analytics Worker tests
python -m unittest discover -s scripts -p "test_*.py"
python scripts/update/run.py --dry-run --fixtures scripts/update/fixtures --out-dir <temp dir>/update
```

`validate_data.py` and `build.mjs` both take `--today YYYY-MM-DD` to fix the date they treat as today. The build uses it to decide whether a winner recorded in `incumbent_elect` has taken office. The monthly pipeline's first step, `promote`, moves such winners into `incumbent` once the new term has started (`python scripts/update/run.py --only promote`); `docs/operations.md` explains the review.

Write build output to a temporary directory when the working copy sits in a synced folder. The build uses the site address in `config/site.json`; set `SITE_BASE_URL` (and `GITHUB_REPOSITORY` for the correction links) to build for another address.

## Layout

| Path | Contents |
|---|---|
| `data/` | Jurisdictions, election dates, voting information, candidates, evidence, score files and the rubric |
| `i18n/` | English source text and translations |
| `build/`, `src/` | Static site generator, templates, styles and browser scripts |
| `scripts/validate_data.py`, `scripts/census/` | Data validator and the ACS Census pipeline |
| `scripts/update/` | Monthly update pipeline (drafts changes and opens a Pull Request) |
| `worker/` | Optional first-party analytics collector for Cloudflare Workers and D1 (off by default) |
| `.github/` | Workflows and issue forms |
| `docs/` | Design plan and the operations guide |

## Privacy

The site sets no cookies and loads no third-party scripts, fonts or trackers. An optional first-party, anonymous statistics collector exists in `worker/` and is off unless the maintainer deploys it. It never stores IP addresses or free text. See the privacy page on the site for details.

## Corrections

Use the issue forms ("Report a data or candidate information error" and "Report a translation error"). Please include a link to a source.

## License

Copyright Asian American DA Vote Guide contributors. Code is released under the MIT License (`LICENSE`). Text, translations, compiled data and documents are released under CC BY 4.0 (`LICENSE-CONTENT.md`). Facts taken from official sources belong to no one, and every data file names its sources.

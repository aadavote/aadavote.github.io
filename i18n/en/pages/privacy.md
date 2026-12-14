# Privacy

{{stats_status}}

This page describes the optional, anonymous statistics that this site can collect, and everything the site stores in your browser. The site sets no cookies, loads nothing from other websites and uses no third-party analytics.

## Turn statistics off

{{stats_toggle}}

Your browser's Global Privacy Control and Do Not Track signals are respected automatically: when either is on, nothing is sent. Current setting for notices: {{consent_mode}}.

## What is collected

When statistics are turned on, each page view or click on a listed element sends one small record to the project's own collector. A record contains only these fields:

| Field | Content |
|---|---|
| v | Version number of the record format |
| n | Event name: page view, language selection, calendar button, click on an official or source link, section viewed |
| sid | A random session number created in this browser tab and deleted when the tab is closed |
| seq | The position of the event within that session (0, 1, 2 and so on) |
| lang | The language of the page |
| bl | The main language set in your browser, such as "zh" or "es" |
| dc | Screen size group: small, medium or large |
| ref | The domain of the website that linked here, without the page address, or "internal" |
| p | The page type, the jurisdiction code, the section code, the calendar button or the kind of link that was selected; for a link to a cited source, the code of that source on the page (such as "el-s4"); for a language change, the previous language, the new language and how it was chosen (the language menu, the browser's language setting or a choice saved earlier) |

The collector also records the country, state and city that its network provider associates with the request, and the time rounded down to the hour.

## What is not collected

- IP addresses, postal codes or precise location
- Names, email addresses or anything you type, including text in the filter box on the places page
- The addresses of the pages you go to
- Any identifier that lasts beyond one browser tab or links one visit to another
- Cookies of any kind

## Why

The statistics help keep the site running and show which information readers use, so that it can be improved. Aggregated, de-identified results may also be used for academic research.

## How long data are kept

Records are deleted after {{retention_months}} months.

## Who can see the data

The site's maintainers and researchers whose work has been approved by an institutional review board can see the record table. Cloudflare processes the requests as the infrastructure provider. Any published table leaves empty every cell with fewer than {{min_cell}} sessions, and session numbers are removed or replaced before data are shared with collaborators.

## What this site stores in your browser

- **lang_pref** (local storage): the language you chose in the language menu
- **stats_optout** (local storage): set when you turn statistics off
- **stats_optin** (local storage): set when you allow statistics, if the site asks first
- **stats_notice_seen** (local storage): set when you close the statistics notice
- **sid** and **seq** (session storage): the session number and event counter described above, removed when the tab closes

## Hosting

The site is hosted on GitHub Pages. GitHub processes server logs for its own purposes under the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The maintainers of this site do not have access to those logs.

Calendar subscriptions fetch a file from the same host. The feed address is the same for everyone and contains no personal information. Links to other websites are opened without sending the address of the page you came from.

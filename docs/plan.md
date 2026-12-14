# 亚裔社区地方检察官选举选民指南：总体方案（plan.md）

版本：2026-12-13。本文件是全部执行者（executor）的唯一共同依据。正文用简体中文，标识符、字段名、文件路径和命令用英文。路径一律相对项目根目录。任何项目文件都不得出现所有者的姓名、邮箱、学校或雇主，也不得出现本机绝对路径。

## 1. 目标与非目标

### 1.1 目标

建一个公开、无党派的静态网站，托管在 GitHub Pages，面向亚裔居民占比较高的美国地方检察官（District Attorney 及同类职位）选区，回答四个问题：

1. 我所在的选区什么时候、在哪里、用什么方式投票。
2. 这个职位上一次选举的差距有多小，亚裔合资格选民（CVAP）的票数相对这个差距有多大。
3. 候选人在刑事司法政策上的取向（一个从“较宽松”到“较严格”的描述性指数，附证据）。
4. 如何订阅所选选区的日历提醒。

基础内容用英文，主要内容提供 15 种译文（见 §9）。读者在下拉切换器里选一种语言，页面只显示这一种语言。

### 1.2 非目标

- 不推荐、不背书、不给候选人排优劣，不告诉任何人投给谁。候选人按选票顺序排列，没有官方顺序时按姓氏字母顺序。
- 不收集邮箱，不设账号，不用 cookie，不用第三方统计、字体、脚本或 CDN。
- 不做城市一级的“选区”。检察官按县或司法区选举，城市只是选区内的背景信息。
- 第一阶段不发布任何未经人工审核的候选人分数，不做问卷调查，不部署统计收集端（代码就绪但关闭）。
- 不提供法律意见。所有日期以官方选举机构为准，页面给出官方链接。

## 2. 已定决策

| 主题 | 决定 |
|---|---|
| 分析单位 | 检察官选区（jurisdiction）：县、县加独立市，或多县司法区 |
| 纳入标准 | 选区 Asian alone 占比 ≥ 10%，或选区内有一个在本选区人口 ≥ 25,000 且 Asian alone 占比 ≥ 10% 的 place（见 §6） |
| 不选举地方检察官的州 | NJ、CT、DE、AK、RI 排除，在 “not covered” 页面说明原因 |
| 人口数据 | ACS 5-year，当前 vintage 2024（2020–2024）。主口径 Asian alone，同时展示 alone-or-in-combination |
| 提醒 | 每个选区一个 .ics 订阅源，无个人标识 |
| 统计 | 自建 Cloudflare Worker + D1，第一方、匿名、默认关闭，待所有者部署 |
| 同意模式 | 默认 `none`，保留 `notice` 和 `opt-in`，由一个配置值切换 |
| 月度更新 | GitHub Actions 定时任务调用 Anthropic API 起草变更并开 Pull Request，所有者合并后才上线 |
| 分数 | 只有人工审核过的分数显示为分数；草稿入库但页面标为“待审核” |
| 托管 | GitHub Pages，新的匿名专用账号，提交用 noreply 地址。git 操作由 lead 在发布时处理 |
| 构建 | 零依赖 Node 脚本生成静态 HTML。数据脚本用 Python 标准库。项目内不出现 `node_modules` |
| 葡萄牙语 | 巴西葡萄牙语（pt-BR），在美国最常见 |
| 印度语言 | 第一阶段：Hindi、Bengali、Punjabi（Gurmukhi）、Gujarati、Urdu。理由见 §9.2 |

## 3. 架构

```
            data/*.json (人工与流水线维护，带来源)
                    │
 i18n/<lang>/*  ──► build/build.mjs (Node, 零依赖) ──► dist/ 静态站点 ──► GitHub Pages
 src/templates, assets          │                        ├─ /<lang>/...  HTML
 config/*.json                  │                        ├─ /cal/<lang>/<id>.ics
                                └─ 构建时计算“所需票数”   └─ /assets/*.css, *.js

 浏览器 ──(可选, 默认关闭)──► worker/ (Cloudflare Worker) ──► D1 (events)

 GitHub Actions:
   deploy-pages      push main 时构建并发布
   validate          PR 上校验数据、构建、测试
   monthly-update    每月调用 Anthropic API 起草日期、候选人、证据、分数草稿，开 PR
   census-refresh    每年重算 ACS 数据，开 PR
   deploy-worker     手动触发，部署 Worker 与 D1
   approve-scores    手动触发，把指定候选人的分数草稿标为已审核
```

三条原则贯穿全部组件：

1. 数据与展示分离。`data/` 里的文件不含需要翻译的散文，用枚举代码表达，文字在 `i18n/` 里。例外只有候选人证据摘要，它以 `{lang: text}` 形式存放，缺译时回退英文。
2. 每个事实带来源。无法核实的值为 `null`，状态 `unverified`，页面显示 “not yet verified”。
3. 自动化只起草。任何模型输出都经过确定性校验和所有者审核才上线。

## 4. 目录结构与归属

```
config/
  site.json            WP4   站点名、analytics 配置、survey 预留位
  languages.json       WP4   语言清单
  update.json          WP5   月度更新参数（模型、上限）
data/
  jurisdictions.json   WP1   完整选区名单 + Census 数字 + 优先级
  states.json          WP1   各州职位名称、选举制度、州级官方链接
  excluded.json        WP1   不选举检察官的州及其达标县
  rubric.json          WP5   指数量表（英文为准）
  elections/<id>.json  WP2/WP3  每个已核实选区一份
  voting/<id>.json     WP2/WP3
  candidates/<id>.json WP2/WP3
  evidence/<candidate_id>.json  WP2/WP3 起种子，之后由流水线维护
  scores/<candidate_id>.json    流水线生成（第一阶段为空，目录归 WP5）
scripts/
  validate_data.py     WP1   数据校验器（Python 标准库）
  census/              WP1   ACS 流水线
  update/              WP5   月度更新流水线
build/                 WP4   构建脚本与工具
src/                   WP4   模板、CSS、浏览器端 JS
i18n/
  en/                  WP4   英文源文本
  <lang>/              WP6   15 种译文
  glossary.json        WP6   术语表
worker/                WP5   Cloudflare Worker、D1 schema、测试
tests/                 WP4   站点测试与 fixtures
.github/               WP5   workflows 与 issue forms
docs/
  plan.md              lead
  operations.md        WP5   所有者操作手册（中文）
  data-notes/          WP1–WP3 各自的研究记录
.gitignore .gitattributes README.md   WP5
package.json           WP4   只有 scripts，没有依赖
dist/                  构建输出，不入库
```

并行的工作包不得写入对方的路径。需要对方产物时按 §5 的文件契约自建 fixture。

## 5. 数据模型

### 5.1 通用约定

**标识符**

- `jurisdiction_id`：`<州小写两字母>-<slug>`，正则 `^[a-z]{2}-[a-z0-9-]{1,40}$`。选区恰为一个县（或一个县加弗吉尼亚独立市）时用主县名，去掉 “County”，例如 `ca-santa-clara`、`ny-queens`、`va-fairfax`。多县司法区用官方区名的 slug，例如 `ma-northwestern`。
- `candidate_id`：`<jurisdiction_id>-<cycle>-<surname>-<given>`，全小写 ASCII，例如 `xx-example-2027-doe-jane`。
- `contest_id`：`<jurisdiction_id>-<cycle>-<type>[-<party>]`，例如 `xx-example-2027-primary-dem`。
- 日期一律 `YYYY-MM-DD`。时间用当地时间 `HH:MM`，另给 IANA 时区。

**带来源的值（SV）**

凡是可能出错、需要出处的事实都写成：

```json
{"v": "2027-11-02", "src": ["s3"], "status": "verified"}
```

- `status` 取值：`verified`（官方来源：州或县选举机构、法规、官方认证结果）、`secondary`（非官方来源，例如 Ballotpedia 或新闻，页面加标记）、`unverified`（未证实，`v` 必须为 `null`，唯一例外见 §5.4 的 `cycle`）。
- `verified` 和 `secondary` 要求 `v` 非空且 `src` 非空。
- 每个数据文件带自己的 `sources` 数组，`src` 引用其中的 `id`：

```json
{"id": "s3", "url": "https://example.gov/calendar", "title": "2027 Election Calendar",
 "publisher": "Example County Elections", "tier": "official", "retrieved": "2026-12-14",
 "archived_url": null}
```

`tier` 取 `official` 或 `secondary`。`retrieved` 必填。

**不许编造。** 数字、日期、人名、引语都必须能在来源页面上找到。找不到就写 `null` 加 `unverified`。

### 5.2 `data/jurisdictions.json`（WP1）

下面的示例选区是虚构的，只用于说明字段。

```json
{
  "schema_version": 1,
  "acs": {"dataset": "acs5", "vintage": 2024, "period": "2020-2024",
          "retrieved": "2026-12-14",
          "source_url": "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/",
          "tables": ["B01003", "B02001", "B02011", "B05003", "B05003D"]},
  "jurisdictions": [
    {
      "id": "xx-example",
      "state": "XX",
      "name_en": "Example County",
      "display_name_en": "Example County",
      "office_title_code": "district_attorney",
      "unit_type": "county",
      "district_name_en": null,
      "counties": [{"fips": "99001", "name_en": "Example County"}],
      "structure": {"v": "single_county", "src": ["s1"], "status": "verified"},
      "tz": "America/Los_Angeles",
      "inclusion": {"rule": "jurisdiction_share", "qualifying_places": 3},
      "priority": {"tier": 1, "rank": 4, "phase1": true, "research_pkg": "west"},
      "census": {
        "total_pop": 1000000,
        "asian_alone": 250000, "asian_alone_share": 0.25,
        "asian_aoic": 280000, "asian_aoic_share": 0.28,
        "cvap_total": 650000,
        "asian_cvap": 140000, "asian_cvap_moe": 2500, "asian_cvap_share": 0.2154
      },
      "major_city": {"geoid": "9912345", "name_en": "Example City", "pop_total": 400000, "pop_in_jurisdiction": 400000},
      "places": [
        {"geoid": "9912345", "name_en": "Example City", "pop_in_jurisdiction": 400000, "asian_alone_share": 0.31}
      ],
      "sources": [{"id": "s1", "url": "https://example.gov/da", "title": "About the office",
                   "publisher": "Example County", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}]
    }
  ]
}
```

字段说明：

- `office_title_code`：`district_attorney`、`states_attorney`、`commonwealths_attorney`、`prosecuting_attorney`、`county_attorney`、`criminal_district_attorney`、`state_attorney`、`district_attorney_general`、`other`（此时加 `office_title_en`）。
- `unit_type`：`county`、`county_plus_cities`、`multi_county_district`、`consolidated_city_county`。
- `inclusion.rule`：`jurisdiction_share` 或 `place_share`。
- `priority.tier`：1、2、3（见 §6）。`rank` 是全名单内的连续名次。`phase1` 表示第一阶段做深度选举研究。`research_pkg`：`west`、`east` 或 `null`。
- `places`：本选区内人口 ≥ 25,000 且 Asian alone 占比 ≥ 10% 的 place 部分，按人口降序，最多 12 个。
- `census` 里的份额是 0–1 的小数。多县选区的估计值逐县相加，MOE 取平方和的平方根。
- 数组按 `priority.rank` 升序。

### 5.3 `data/states.json` 与 `data/excluded.json`（WP1）

```json
{
  "schema_version": 1,
  "states": {
    "XX": {
      "name_en": "Example State",
      "elects_local_prosecutor": true,
      "office_title_code": "district_attorney",
      "term_years": {"v": 4, "src": ["s1"], "status": "verified"},
      "partisan": {"v": true, "src": ["s1"], "status": "verified"},
      "election_system": {"v": "partisan_primary_general", "src": ["s1"], "status": "verified"},
      "primary_access": {"v": "closed", "src": ["s2"], "status": "verified"},
      "cycle_note_code": "presidential_years",
      "state_election_office": {"name_en": "Example Secretary of State",
                                "url": {"v": "https://sos.example.gov/elections", "src": ["s2"], "status": "verified"}},
      "links": {
        "register": {"v": "https://...", "src": ["s2"], "status": "verified"},
        "check_registration": {"v": null, "src": [], "status": "unverified"},
        "polling_place_lookup": {"v": null, "src": [], "status": "unverified"}
      },
      "sources": []
    }
  }
}
```

- `election_system`：`partisan_primary_general`、`top_two_primary`、`nonpartisan_majority_primary`（初选过半即当选，否则前两名进大选）、`nonpartisan_general_only`、`other`。
- `primary_access`：`closed`、`semi_closed`、`open`、`top_two`、`nonpartisan`、`not_applicable`。
- `cycle_note_code`：`presidential_years`、`midterm_years`、`odd_years`、`mixed`。
- 州内各县不一致时（例如同一州既有 District Attorney 又有 Criminal District Attorney），州级写最常见的值，选区级在 `jurisdictions.json` 覆盖 `office_title_code`。

`data/excluded.json`：

```json
{
  "schema_version": 1,
  "states": [
    {"state": "NJ", "reason_code": "appointed_by_governor",
     "source": {"id": "s1", "url": "https://...", "title": "...", "publisher": "...", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
     "qualifying_counties": [{"fips": "34023", "name_en": "Middlesex County", "asian_alone_share": 0.255}]}
  ]
}
```

`reason_code`：`appointed_by_governor`、`appointed_by_attorney_general`、`statewide_prosecution`、`appointed_other`。

### 5.4 `data/elections/<jurisdiction_id>.json`（WP2、WP3）

```json
{
  "schema_version": 1,
  "jurisdiction_id": "xx-example",
  "office": {
    "term_years": {"v": 4, "src": ["s1"], "status": "verified"},
    "partisan": {"v": false, "src": ["s1"], "status": "verified"},
    "election_system": {"v": "nonpartisan_majority_primary", "src": ["s1"], "status": "verified"},
    "primary_access": {"v": "nonpartisan", "src": ["s1"], "status": "verified"},
    "term_limit_code": {"v": "none", "src": ["s1"], "status": "verified"}
  },
  "incumbent": {"name": {"v": "Jane Doe", "src": ["s2"], "status": "verified"},
                "since": {"v": "2023-01-02", "src": ["s2"], "status": "verified"},
                "how": {"v": "elected", "src": ["s2"], "status": "verified"}},
  "next_election": {
    "cycle": {"v": 2028, "src": ["s1"], "status": "verified"},
    "contests": [
      {"contest_id": "xx-example-2028-primary", "type": "primary", "party": null,
       "date": {"v": null, "src": [], "status": "unverified"}},
      {"contest_id": "xx-example-2028-general", "type": "general", "party": null,
       "date": {"v": null, "src": [], "status": "unverified"}, "conditional": true}
    ],
    "key_dates": [
      {"id": "xx-example-2028-primary-registration_deadline",
       "contest_id": "xx-example-2028-primary",
       "kind": "registration_deadline",
       "date": {"v": null, "src": [], "status": "unverified"},
       "time_local": null, "note_code": null, "rev": 0}
    ]
  },
  "history": [
    {"cycle": 2024, "kind": "regular",
     "contests": [
       {"contest_id": "xx-example-2024-primary", "type": "primary", "party": null,
        "date": {"v": "2024-03-05", "src": ["s4"], "status": "verified"},
        "system": "majority",
        "candidates": [
          {"name": "Jane Doe", "party": null, "incumbent": true, "winner": true,
           "votes": {"v": 81234, "src": ["s4"], "status": "verified"}},
          {"name": "John Roe", "party": null, "incumbent": false, "winner": false,
           "votes": {"v": 70111, "src": ["s4"], "status": "verified"}}
        ],
        "total_votes": {"v": 151345, "src": ["s4"], "status": "verified"},
        "ballots_cast": {"v": 180002, "src": ["s4"], "status": "verified"},
        "registered_voters": {"v": 520000, "src": ["s4"], "status": "verified"},
        "uncontested": false, "rcv_final_round": false, "decided_office": true}
     ]}
  ],
  "sources": [],
  "last_reviewed": "2026-12-14"
}
```

字段说明：

- `next_election.cycle`：年份可以来自任期法规推算。推算出的年份 `status` 写 `unverified`，`v` 可以是年份，这是 `unverified` 允许非空的唯一位置。页面显示 “expected in 2028, not yet verified”。具体日期绝不推算。
- `contests[].type`：`primary`、`primary_runoff`、`general`、`general_runoff`、`special`、`recall`。
- `key_dates[].kind`：`registration_deadline`、`registration_deadline_online`、`party_change_deadline`、`mail_ballot_request_deadline`、`mail_ballots_sent`、`mail_ballot_return_deadline`、`early_voting_start`、`early_voting_end`、`election_day`、`candidate_filing_deadline`。
- `key_dates[].id` 固定为 `<contest_id>-<kind>`，它也是 ICS 的 UID 前缀。日期一旦变更，`rev` 加 1。
- `note_code`：`postmarked_by`、`received_by`、`in_person_only`、`online_only`、`same_day_registration_available`、`null`。
- `history[].kind`：`regular`、`special`、`recall`。
- `system`：`plurality`、`majority`、`rcv`。RCV 的票数填最后一轮，并置 `rcv_final_round: true`。
- `uncontested`：选票上只有一名候选人。写入票（write-in）合计低于 5% 时仍算无竞争。
- `decided_office`：该场是否产生了最终当选人（例如过半初选、大选、决选）。
- `term_limit_code`：`none`、`two_terms`、`other`。
- 历史至少覆盖最近一个完整周期的全部场次。最近周期无竞争时，继续回溯到最近一个有竞争的周期（最多回溯三个周期）。

### 5.5 `data/voting/<jurisdiction_id>.json`（WP2、WP3）

```json
{
  "schema_version": 1,
  "jurisdiction_id": "xx-example",
  "election_office": {"name_en": "Example County Registrar of Voters",
                      "url": {"v": "https://vote.example.gov", "src": ["s1"], "status": "verified"},
                      "phone": {"v": "+1-555-555-0100", "src": ["s1"], "status": "verified"}},
  "links": {
    "register": {"v": "https://...", "src": ["s1"], "status": "verified"},
    "check_registration": {"v": "https://...", "src": ["s1"], "status": "verified"},
    "polling_place_lookup": {"v": "https://...", "src": ["s1"], "status": "verified"},
    "mail_ballot": {"v": "https://...", "src": ["s1"], "status": "verified"},
    "early_voting": {"v": null, "src": [], "status": "unverified"},
    "language_assistance": {"v": null, "src": [], "status": "unverified"},
    "results": {"v": "https://...", "src": ["s1"], "status": "verified"}
  },
  "methods": {
    "mail": {"v": "all_mail", "src": ["s2"], "status": "verified"},
    "early_in_person": {"v": true, "src": ["s2"], "status": "verified"},
    "election_day_in_person": {"v": true, "src": ["s2"], "status": "verified"},
    "drop_boxes": {"v": true, "src": ["s2"], "status": "verified"},
    "online_registration": {"v": true, "src": ["s2"], "status": "verified"},
    "same_day_registration": {"v": true, "src": ["s2"], "status": "verified"},
    "id_rule_code": {"v": "no_id_most_voters", "src": ["s2"], "status": "verified"}
  },
  "official_languages": {"v": ["es", "zh", "vi", "ko", "tl"], "src": ["s3"], "status": "verified"},
  "sources": [],
  "last_reviewed": "2026-12-14"
}
```

- `methods.mail`：`all_mail`、`no_excuse`、`excuse_required`、`none`。
- `id_rule_code`：`no_id_most_voters`、`id_requested`、`photo_id_requested`、`photo_id_required`、`signature_match`。含义以官方页面为准，页面同时给链接。
- `official_languages`：选举机构官方提供选票或材料的语言（ISO 639 代码），用于在页面上指引读者去官方译文。

### 5.6 `data/candidates/<jurisdiction_id>.json`（WP2、WP3）

```json
{
  "schema_version": 1,
  "jurisdiction_id": "xx-example",
  "cycle": 2027,
  "list_status": {"v": "preliminary", "src": ["s1"], "status": "secondary"},
  "candidates": [
    {"id": "xx-example-2027-doe-jane",
     "name": "Jane Doe", "ballot_order": null,
     "party": {"v": "DEM", "src": ["s1"], "status": "verified"},
     "incumbent": true,
     "status": {"v": "declared", "src": ["s2"], "status": "secondary"},
     "contest_ids": ["xx-example-2027-primary-dem"],
     "campaign_url": {"v": "https://...", "src": ["s2"], "status": "secondary"},
     "official_url": {"v": "https://...", "src": ["s1"], "status": "verified"}}
  ],
  "sources": [],
  "last_reviewed": "2026-12-14"
}
```

- `list_status.v`：`none_yet`、`preliminary`、`official_filed`、`official_certified`。
- `status.v`：`incumbent_undeclared`、`declared`、`filed`、`qualified`、`withdrawn`、`disqualified`。
- 候选人姓名用官方或竞选网站上的拉丁字母写法，各语言页面都不音译。
- 没有任何已知候选人时文件仍然存在，`candidates` 为空，`list_status.v` 为 `none_yet`。

### 5.7 `data/evidence/<candidate_id>.json`

```json
{
  "schema_version": 1,
  "candidate_id": "xx-example-2027-doe-jane",
  "items": [
    {"id": "e1", "dimension": "bail", "type": "A",
     "summary_en": "Office policy memo directs prosecutors not to request cash bail for most misdemeanors.",
     "quote": "prosecutors shall not request monetary bail for misdemeanor offenses",
     "url": "https://...", "publisher": "Example County DA", "published": "2025-03-01",
     "retrieved": "2026-12-14", "quote_check": "passed", "added_by": "research"}
  ]
}
```

- `dimension`：§8 的 8 个维度代码。
- `type`：`A` 在任记录与书面政策，`B` 竞选纲领与候选人本人签署的问卷，`C` 辩论、采访中的直接引语，`D` 第三方描述（不用于评分，只作背景）。
- `quote` 不超过 25 个英文词，必须是来源页面上的原文。`quote_check`：`passed`、`failed`、`not_run`。只有 `passed` 的条目可用于评分。
- `added_by`：`research`（执行者人工研究）或 `pipeline`。

### 5.8 `data/scores/<candidate_id>.json`

```json
{
  "schema_version": 1,
  "candidate_id": "xx-example-2027-doe-jane",
  "rubric_version": 1,
  "status": "draft",
  "drafted": {"date": "2027-01-03", "model": "claude-opus-5-5", "run_id": "2027-01"},
  "reviewed": null,
  "dimensions": {
    "bail": {"score": 2, "confidence": "medium", "evidence_ids": ["e1", "e4"],
             "rationale_en": "Written office policy (e1) plus campaign statement (e4)."},
    "death_penalty": {"score": null, "na": true, "confidence": null, "evidence_ids": [], "rationale_en": "State has no death penalty."}
  },
  "composite": {"value": 2.3, "min": 2, "max": 3, "n_dims": 4, "confidence": "medium"},
  "summary": {"en": "Short neutral description of the documented positions.", "zh-hans": "…"},
  "history": []
}
```

- `status`：`draft` 或 `reviewed`。`reviewed` 时 `reviewed` 字段为 `{"by": "maintainer", "date": "YYYY-MM-DD"}`。
- 页面只在 `status == "reviewed"` 时显示数值。`draft` 显示 “assessment pending review”，不显示任何数值或位置。
- `composite.value` 为 `null` 表示证据不足，页面显示 “insufficient information”。
- `history` 保存以前的已审核版本（日期、composite、rubric_version）。

### 5.9 `data/rubric.json`（WP5，内容照 §8 录入）

```json
{
  "schema_version": 1, "rubric_version": 1,
  "scale": {"min": 1, "max": 5,
            "label_min_en": "More lenient approach", "label_max_en": "Stricter approach"},
  "dimensions": [
    {"code": "bail", "group": "composite", "applies": "all",
     "name_en": "Pretrial release and cash bail",
     "question_en": "…",
     "anchors_en": {"1": "…", "2": "…", "3": "…", "4": "…", "5": "…"}}
  ],
  "evidence_rules_en": ["…"],
  "confidence_rules_en": {"high": "…", "medium": "…", "low": "…"}
}
```

`group`：`composite` 或 `standalone`。`applies`：`all` 或 `death_penalty_states`。译文在 `i18n/<lang>/rubric.json`，结构与 `data/rubric.json` 相同，只是把 `_en` 后缀字段换成同名无后缀字段。

### 5.10 配置

`config/site.json`（WP4）：

```json
{
  "site_name_key": "site.name",
  "base_url": "",
  "repo_url": "",
  "uid_suffix": "da-voter-guide",
  "default_lang": "en",
  "upcoming_window_months": 18,
  "analytics": {"collector_url": "", "consent_mode": "none", "retention_months": 24, "min_cell": 10},
  "survey": {"url": ""}
}
```

环境变量覆盖配置：`SITE_BASE_URL`、`GITHUB_REPOSITORY`（生成 `repo_url`）、`ANALYTICS_COLLECTOR_URL`、`ANALYTICS_CONSENT_MODE`。这样账号名不必写进任何文件。`repo_url` 为空时不渲染纠错链接，构建给出警告。

`config/languages.json`（WP4）：

```json
{"languages": [
  {"code": "en", "bcp47": "en", "endonym": "English", "dir": "ltr"},
  {"code": "es", "bcp47": "es", "endonym": "Español", "dir": "ltr"},
  {"code": "zh-hans", "bcp47": "zh-Hans", "endonym": "简体中文", "dir": "ltr"},
  {"code": "zh-hant", "bcp47": "zh-Hant", "endonym": "繁體中文", "dir": "ltr"},
  {"code": "ko", "bcp47": "ko", "endonym": "한국어", "dir": "ltr"},
  {"code": "ja", "bcp47": "ja", "endonym": "日本語", "dir": "ltr"},
  {"code": "vi", "bcp47": "vi", "endonym": "Tiếng Việt", "dir": "ltr"},
  {"code": "fil", "bcp47": "fil", "endonym": "Filipino", "dir": "ltr"},
  {"code": "hi", "bcp47": "hi", "endonym": "हिन्दी", "dir": "ltr"},
  {"code": "bn", "bcp47": "bn", "endonym": "বাংলা", "dir": "ltr"},
  {"code": "pa", "bcp47": "pa", "endonym": "ਪੰਜਾਬੀ", "dir": "ltr"},
  {"code": "gu", "bcp47": "gu", "endonym": "ગુજરાતી", "dir": "ltr"},
  {"code": "ur", "bcp47": "ur", "endonym": "اردو", "dir": "rtl"},
  {"code": "ar", "bcp47": "ar", "endonym": "العربية", "dir": "rtl"},
  {"code": "fa", "bcp47": "fa", "endonym": "فارسی", "dir": "rtl"},
  {"code": "pt-br", "bcp47": "pt-BR", "endonym": "Português (Brasil)", "dir": "ltr"}
]}
```

`config/update.json`（WP5）：`model`（默认 `claude-opus-5-5`）、`translation_model`（默认同上）、`effort`、`lookahead_months`（默认 18）、`max_jurisdictions_per_run`、`max_searches_per_jurisdiction`、`max_candidates_per_run`。

### 5.11 i18n 文件

```
i18n/en/ui.json            扁平 key → 字符串，占位符 {name}
i18n/en/pages/<slug>.md    长文页面：methodology, privacy, about, not-covered
i18n/<lang>/ui.json        同 key
i18n/<lang>/pages/<slug>.md
i18n/<lang>/rubric.json    见 §5.9
i18n/<lang>/state.json     {"ui": {"<key>": "<英文原文 sha1 前 8 位>"}, "pages": {"<slug>": "<sha1 前 8 位>"}, "rubric": "<sha1 前 8 位>"}
i18n/glossary.json         {"<term_en>": {"note": "...", "<lang>": "..."}}
```

- key 命名：`<区域>.<名称>`，例如 `nav.home`、`jur.dates.heading`、`kind.registration_deadline`、`method.mail.all_mail`、`status.unverified`、`office.district_attorney`。数据里的每个枚举代码都有对应 key，前缀见 WP4 的 `i18n/en/ui.json`。
- 复数用后缀 `.one`、`.other` 等，构建时用 `Intl.PluralRules` 选择。
- Markdown 只允许子集：标题、段落、无序和有序列表、链接、粗体、表格、`{{占位符}}`。不允许原始 HTML。
- `state.json` 记录译文所依据的英文版本。英文改了而译文没跟上时，该条视为过期，构建回退到英文并在报告里列出。

### 5.12 日历事件

不单独存文件。构建时从 `elections/<id>.json` 的 `next_election.key_dates` 生成，只取 `date.status == "verified"` 的条目。规则见 §11。

## 6. 选区名单与优先级

### 6.1 纳入规则（WP1 实现）

1. 取 ACS 5-year vintage 2024 的县级数据（summary level 050）和 place 在县内的部分（summary level 155）。
2. 把县映射到检察官选区。多数州一县一区。需要处理的情形包括：弗吉尼亚的县加独立市共用一位 Commonwealth's Attorney；麻省的 district；佐治亚的 judicial circuit；北卡的 prosecutorial district；佛罗里达的 judicial circuit；田纳西的 judicial district；俄克拉何马的 district；夏威夷 Kalawao County 并入 Maui。每个映射要有官方来源。
3. 选区纳入条件（满足其一）：
   - (a) 选区 Asian alone 占比 ≥ 10%（`jurisdiction_share`）；
   - (b) 选区内存在一个 place 部分，在本选区的人口 ≥ 25,000 且 Asian alone 占比 ≥ 10%（`place_share`）。
4. 排除不选举地方检察官的州（NJ、CT、DE、AK、RI），其达标县写入 `excluded.json`。

为什么主口径用 Asian alone：公民身份按年龄分列的种族表（B05003D）只有 “alone” 口径，“所需票数”必须用 CVAP，所以门槛和 CVAP 用同一口径才自洽。Alone 口径会低估多族裔亚裔，夏威夷最明显（Honolulu 的 alone 占比约 42%，alone-or-in-combination 约 61%），所以页面同时展示 B02011 的 alone-or-in-combination 占比，并在方法页说明。

阿拉伯裔和伊朗裔在 Census 里不计入 Asian（2024 年 OMB 标准归入 MENA）。网站提供阿拉伯语和波斯语版本，但这些人群不进入亚裔统计，方法页要写明。

### 6.2 优先级规则（所有者的规则）

- **Tier 1**：满足 (a)，并且选区内有一个总人口 ≥ 250,000 的 place，其中至少 100,000 人住在本选区。Tier 1 内按 Asian alone 占比降序。
- **Tier 2**：其余满足 (a) 的选区。按“占比名次 + Asian CVAP 名次”之和升序。同分时，2027 或 2028 年有检察官选举的在前，再按 Asian CVAP 降序。
- **Tier 3**：只满足 (b) 的选区。有大城市（同 Tier 1 的定义）且该城市在本选区的部分 Asian alone 占比 ≥ 10% 的在前，其余按 Asian CVAP 降序。

### 6.3 第一阶段核实范围

lead 在 2026-12-13 用 ACS 2020–2024 Summary File 做了一次临时计算：满足 (a) 的县级单位 45 个（已合并弗吉尼亚独立市，已排除 NJ 和 AK），只满足 (b) 的 59 个，合计约 104 个，分布在 26 个州。多县司法区合并后数目会略有变化，以 WP1 的结果为准。

**第一阶段对 33 个选区做深度选举研究**：Tier 1 全部 18 个，Tier 2 前 13 个（第 12、13 名同分，一并纳入），另加 2 个例外。例外是 `va-arlington` 和 `va-prince-william`：按规则它们排在后面，但 2027 年 11 月有选举，距今不到一年，而提醒是本站的首要功能。其余约 70 个选区在网站上显示 Census 数字、职位名称和州级官方链接，选举数据标为 “data pending”。

下表数字是临时计算值，WP1 必须复算，差异以 WP1 为准。“预计周期”来自任期推算和 lead 的记忆，**未经核实，不得写入数据文件**，只用于排序同分项和分配工作量。

| 名次 | id | 选区 | 大城市 | 总人口 | Asian alone | Asian CVAP ± MOE | 预计周期 | 研究包 |
|---|---|---|---|---|---|---|---|---|
| 1 | `hi-honolulu` | City and County of Honolulu | Urban Honolulu | 1,001,146 | 42.2% | 322,634 ± 3,501 | 2028 | west |
| 2 | `ca-santa-clara` | Santa Clara County | San Jose | 1,902,047 | 40.5% | 419,975 ± 3,797 | 2028 | west |
| 3 | `ca-san-francisco` | City and County of San Francisco | San Francisco | 830,235 | 35.2% | 211,567 ± 2,917 | 2028 | west |
| 4 | `ca-alameda` | Alameda County | Oakland | 1,649,473 | 32.9% | 320,265 ± 3,360 | 2028 | west |
| 5 | `ny-queens` | Queens County | New York City | 2,323,052 | 26.0% | 333,413 ± 4,090 | 2027 | east |
| 6 | `ca-orange` | Orange County | Anaheim, Irvine, Santa Ana | 3,165,820 | 22.4% | 467,622 ± 4,015 | 2028 | west |
| 7 | `wa-king` | King County | Seattle | 2,287,171 | 20.7% | 244,636 ± 3,373 | 2030 | west |
| 8 | `tx-collin` | Collin County | Plano | 1,163,337 | 18.8% | 97,722 ± 2,251 | 2030 | east |
| 9 | `ca-san-joaquin` | San Joaquin County | Stockton | 797,334 | 18.6% | 88,202 ± 1,968 | 2028 | west |
| 10 | `ca-sacramento` | Sacramento County | Sacramento | 1,594,006 | 17.8% | 179,171 ± 2,719 | 2028 | west |
| 11 | `ca-los-angeles` | Los Angeles County | Los Angeles, Long Beach | 9,808,667 | 15.2% | 986,233 ± 5,940 | 2028 | west |
| 12 | `mn-ramsey` | Ramsey County | St. Paul | 542,945 | 15.1% | 46,879 ± 1,188 | 2030 | east |
| 13 | `ny-richmond` | Richmond County (Staten Island) | New York City | 494,956 | 12.8% | 37,324 ± 1,208 | 2027 | east |
| 14 | `ny-new-york` | New York County (Manhattan) | New York City | 1,629,477 | 12.4% | 124,689 ± 3,428 | 2029 | east |
| 15 | `ca-san-diego` | San Diego County | San Diego, Chula Vista | 3,288,774 | 12.4% | 270,047 ± 3,428 | 2028 | west |
| 16 | `ny-kings` | Kings County (Brooklyn) | New York City | 2,631,580 | 12.2% | 176,733 ± 2,810 | 2029 | east |
| 17 | `ca-fresno` | Fresno County | Fresno | 1,016,725 | 11.2% | 67,883 ± 1,685 | 2028 | west |
| 18 | `nv-clark` | Clark County | Las Vegas, Henderson | 2,329,548 | 10.7% | 172,685 ± 2,876 | 2030 | west |
| 19 | `ca-san-mateo` | San Mateo County | | 742,340 | 31.4% | 151,197 ± 2,381 | 2028 | west |
| 20 | `va-fairfax` | Fairfax County and City of Fairfax | | 1,172,863 | 19.9% | 144,798 ± 2,006 | 2027 | east |
| 21 | `tx-fort-bend` | Fort Bend County | | 893,767 | 22.1% | 110,754 ± 2,544 | 2030 | east |
| 22 | `ca-contra-costa` | Contra Costa County | | 1,165,012 | 18.8% | 141,053 ± 2,393 | 2028 | west |
| 23 | `va-loudoun` | Loudoun County | | 432,998 | 21.8% | 51,821 ± 1,296 | 2027 | east |
| 24 | `ma-middlesex` | Middlesex County (Northern District) | | 1,638,365 | 13.6% | 114,646 ± 2,263 | 2030 | east |
| 25 | `md-montgomery` | Montgomery County | | 1,065,949 | 15.4% | 99,469 ± 1,731 | 2030 | east |
| 26 | `hi-maui` | Maui County（含 Kalawao） | | 164,522 | 28.2% | 32,153 ± 1,336 | 待查 | west |
| 27 | `hi-hawaii` | Hawaii County | | 205,769 | 20.8% | 32,939 ± 1,298 | 2028 | west |
| 28 | `md-howard` | Howard County | | 336,328 | 19.3% | 37,395 ± 1,056 | 2030 | east |
| 29 | `hi-kauai` | Kauai County | | 73,731 | 30.6% | 16,399 ± 896 | 待查 | west |
| 30 | `ga-gwinnett` | Gwinnett County (Gwinnett Judicial Circuit) | | 979,864 | 13.2% | 72,035 ± 1,864 | 2028 | east |
| 31 | `ca-solano` | Solano County | | 451,918 | 16.3% | 51,396 ± 1,409 | 2028 | west |
| 例外 | `va-arlington` | Arlington County and City of Falls Church | | 250,964 | 10.5% | 15,322 ± 775 | 2027 | east |
| 例外 | `va-prince-william` | Prince William County, Manassas, Manassas Park | | 548,654 | 9.7% | 32,176 ± 1,095 | 2027 | east |

说明：

- `hi-maui` 的数字未含 Kalawao（67 人），WP1 合并。
- `va-prince-william` 合并两个独立市后占比 9.7%，按规则属于 Tier 3（通过 Dale City 等 place 纳入）。
- west 包 18 个选区（CA 12、HI 4、NV 1、WA 1），east 包 15 个，其中 6 个有 2027 年选举，需要更细的日期、候选人和证据。
- 这 33 个 id 是固定契约。WP1 在 `jurisdictions.json` 里必须使用相同的 id，并把它们的 `priority.phase1` 设为 `true`。

## 7. “改变结果所需票数”方法

### 7.1 输入

对选区 j 和参考场次 c：

| 符号 | 含义 | 来源 |
|---|---|---|
| W, R | 当选人和第二名的得票（RCV 取最后一轮） | `history` |
| T | 该场次有效票总数 | `total_votes` |
| B | 投出的选票总数（可缺） | `ballots_cast` |
| A, e | Asian alone CVAP 及其 90% MOE | `census.asian_cvap`, `asian_cvap_moe` |
| CV | 全部 CVAP | `census.cvap_total` |

A = B05003D 的 009 + 011 + 020 + 022 四个单元（18 岁以上男女，本土出生加入籍公民）。CV 同理取 B05003。

### 7.2 参考场次的选取（确定性规则）

1. 取结果已核实的最近一个完整周期（`regular` 或更近的 `special`）。`recall` 只在历史表里展示，不作参考场次。
2. 在该周期里最终当选人面对至少一名对手的场次中，取差距百分比 (W − R) / T 最小的一场，作为“决定性场次”。初选、决选、大选都可以入选。这样处理一党独大地区的决定性初选，以及加州、华盛顿州的 top-two 初选。
3. 该周期所有场次都无竞争时，标记 `uncontested`，再回溯到最近一个有竞争的周期（最多三个周期），两者都展示。
4. 回溯后仍无竞争场次，或缺少已核实的票数，则不计算，页面显示原因。

### 7.3 公式

- 差距：M = W − R。
- 新增选民翻转所需票数：N_add = M + 1（全部投给第二名时超过当选人所需的新增票数）。
- 改投翻转所需票数：N_switch = floor(M / 2) + 1。
- 过半规则的初选（`system == "majority"` 且当选人在该场直接胜出）：进入决选所需的新增反对票 N_runoff = max(0, 2W − T)。这个数回答“再多多少人投给其他候选人，当选人就拿不到过半”。
- 占亚裔合资格选民的比例：s = N_add / A，区间 [N_add / (A + e), N_add / (A − e)]。N_switch 和 N_runoff 同样处理。
- 合资格选民参与率：τ = T / CV。
- 漏选率（有 B 时）：1 − T / B，即投了票但没在这一栏投的比例。
- 无竞争周期：不算差距，展示 T，以及 A / T（亚裔合资格选民数相当于该场投票数的多少）。

### 7.4 带标注的假设

县一级没有按种族公布的投票率，所以任何亚裔投票率数字都是假设。页面用三个情景展示，并明确标为假设：

- 设亚裔参与率 = ρ × τ，ρ ∈ {0.6, 0.8, 1.0}。
- 估计未投票的亚裔合资格选民 U(ρ) = A × (1 − min(1, ρτ))。
- 展示 N_add / U(ρ)：差距相当于未投票亚裔合资格选民的百分之几。

ρ 的三个取值是示意，不是估计。WP4 写方法页时可以引用 Census CPS Voting and Registration Supplement 的全国数字作背景，前提是找到原表并给出链接；找不到就只写“示意情景”。

其他要在页面和方法页写明的限制：

- CVAP 是 2020–2024 五年平均的抽样估计，和选举年份不完全对应。
- 封闭式党内初选只有该党登记选民能投票，A 高估了可参与人数。`primary_access == "closed"` 时页面加这条说明。
- Alone 口径低估多族裔亚裔。
- 这些数字描述规模对比，不预测任何群体的投票方向。

### 7.5 展示

选区页的 “How much could votes matter” 一节给出一句主结论和一张小表。主结论示例（英文源文本）：“The closest contest in the last contested election (2024 primary) was decided by 11,123 votes. That equals 7.9% of Asian American eligible voters in this jurisdiction (range 7.8%–8.1%).” 名单页按 s 分四档用于排序和筛选：≤ 5%、5%–25%、25%–100%、> 100%，只写数字区间，不用评价性词语。

## 8. 候选人取向指数（rubric，版本 1）

### 8.1 设计

- 量表 1–5。端点标签：1 = “More lenient approach”，5 = “Stricter approach”。不使用 “soft on crime”“tough on crime” 一类带评价的说法。页面固定显示一句话：指数描述立场，数值高低不代表好坏。
- 6 个维度进入综合指数（`composite`）。另有 2 个维度单独展示（`standalone`），因为它们不在“宽松到严格”这条轴上：主张严查警察不当行为、重视仇恨犯罪起诉的候选人在其他维度上可能偏宽松，也可能偏严格。
- 综合指数 = 已评分的 composite 维度的算术平均，保留一位小数，同时展示最小值、最大值和维度数。
- 不显示颜色好坏，量表条用单一中性色。

### 8.2 维度与锚点

2 和 4 是相邻锚点之间的中间位置。

**Composite 维度**

| code | 维度 | 1 | 3 | 5 |
|---|---|---|---|---|
| `bail` | 审前释放与现金保释 | 主张取消现金保释，或办公室政策规定多数罪名不申请现金保释 | 保留现金保释，支持对低级别非暴力案件有限改革，个案决定 | 反对保释改革，主张扩大审前羁押，常规申请现金保释 |
| `diversion` | 分流与替代监禁 | 把分流作为大类案件（含部分重罪）的默认做法并主张扩大 | 支持现有的初犯和低级别案件分流，附条件 | 主张收窄或取消分流项目，强调起诉 |
| `low_level` | 低级别罪行的起诉 | 公布不起诉清单（例如单纯持有毒品、逃票）或类似政策 | 起诉但倾向减轻指控或罚单处理，个案决定 | 承诺全面起诉低级别和扰乱秩序类罪行（含零售盗窃），取消不起诉政策 |
| `enhancements` | 加重情节与强制最低刑 | 禁止或严格限制使用加重情节、强制最低刑、三振出局指控 | 只对严重暴力案件选择性使用 | 承诺用足所有可用的加重情节，支持更长刑期或新的强制最低刑 |
| `juvenile` | 未成年人移送成人法庭 | 承诺不把未成年人移送成人法庭 | 只对最严重的暴力犯罪个案申请移送 | 支持扩大移送范围或对未成年人更严厉地起诉 |
| `death_penalty` | 死刑（仅适用于法律上有死刑的州） | 承诺不寻求死刑 | 只在极少数特殊案件中寻求 | 凡法律允许即寻求 |

**Standalone 维度**（量表含义为“强调程度”，1 低，5 高）

| code | 维度 | 1 | 3 | 5 |
|---|---|---|---|---|
| `police_accountability` | 警察不当行为的追责 | 表示依靠警方内部程序，反对独立审查 | 表示会依法起诉，无具体机制 | 有具体承诺或做法：独立调查单位、公开 Brady 名单、公布相关案件数据 |
| `hate_crimes` | 仇恨犯罪的起诉 | 表示应少用仇恨犯罪指控或加重 | 一般性表态会起诉仇恨犯罪 | 有具体承诺或做法：专门单位或检察官、被害人语言服务、公布案件数据、社区联络 |

### 8.3 证据规则

1. 证据类型见 §5.7。A 和 B 优先，C 次之，D 不用于评分。
2. 一个维度要评分，至少要有 1 条 A 或 B 类证据，或 2 条来自不同来源的 C 类证据。否则该维度为 `null`。
3. 综合指数至少需要 3 个已评分的 composite 维度，否则为 “insufficient information”。
4. 优先近 4 年的证据。在任者的记录与竞选表态冲突时，以记录为主，并在 `rationale_en` 里写明冲突。
5. 对同一场选举的所有候选人检索同一组来源类型：竞选网站、现任办公室官网、当地主要报纸的候选人问卷、Ballotpedia 候选人问卷、公开辩论记录。检索记录入库，保证对等。
6. 引语不超过 25 个词，必须逐字出现在来源页面上（流水线会重新抓取页面核对）。
7. 没有证据不等于某个分数。没有证据就是没有分数。

### 8.4 置信度

- `high`：至少 4 个 composite 维度各有 A 或 B 类证据，且证据之间一致。
- `medium`：达到评分门槛，但部分维度只有 C 类证据，或存在已说明的冲突。
- `low`：刚达到门槛，或两次独立评分在任一维度上相差超过 1 分。

### 8.5 审核与更正

- 流水线只写 `draft`。所有者逐条看证据后，通过 `approve-scores` workflow 标为 `reviewed`。
- 每个候选人卡片有 “Report an error” 链接（GitHub issue form），候选人本人或任何读者都可以提交更正和来源。
- rubric 改动要升 `rubric_version`，旧分数保留在 `history`。

## 9. i18n 设计

### 9.1 URL 与切换

- 每个页面位于 `/<lang>/<path>/`，例如 `/en/j/ca-santa-clara/`、`/zh-hans/j/ca-santa-clara/`。URL 里的语言代码全小写，HTML 的 `lang` 属性用规范的 BCP 47（`zh-Hans`、`pt-BR`）。
- 站内链接全部用相对路径，站点可以部署在任意子路径下（GitHub Pages 项目站点位于 `/<repo>/`）。
- 根路径 `/index.html` 是一个很小的跳转页：外部脚本 `assets/lang-redirect.js` 依次读取 localStorage 里的 `lang_pref`、`navigator.languages`，映射到支持的语言后 `location.replace`。无 JS 时用 `<meta http-equiv="refresh">` 跳到 `en/`。
- 浏览器语言映射：`zh-TW`、`zh-HK`、`zh-MO`、`zh-Hant*` → `zh-hant`，其他 `zh*` → `zh-hans`；`tl`、`fil` → `fil`；`pt*` → `pt-br`；其余按主语言子标签匹配；不匹配则 `en`。
- 切换器是页眉里的下拉菜单，用 `<details>` 加链接列表实现，无 JS 也能用。每个选项用该语言自己的名称（endonym）。选择后跳到同一页面的对应语言版本，并把选择写入 localStorage 的 `lang_pref`。页面上任何时候只显示一种语言的内容。
- `SITE_BASE_URL` 已设置时输出 `hreflang` 和 `sitemap.xml`。

### 9.2 语言选择

第一阶段 16 种：English、Español、简体中文、繁體中文、한국어、日本語、Tiếng Việt、Filipino、हिन्दी、বাংলা、ਪੰਜਾਬੀ、ગુજરાતી、اردو、العربية、فارسی、Português (Brasil)。

印度语言选 Hindi、Bengali、Punjabi、Gujarati、Urdu，理由：

- 按在家使用人数，Hindi 最多；Urdu、Telugu、Gujarati、Bengali、Tamil、Punjabi 在约 30 万到 50 万之间（二手汇总的 ACS 数字，WP4 写 about 页时须对照 Census 详细语言表核实后才能引用具体数字）。
- 选民指南的受众是公民中英语不够流利的人。Bengali、Punjabi、Gujarati 使用者里这类人的比例较高，并且已有选举机构用这些语言提供材料（例如纽约市在 Queens 提供 Bengali 选票）。Telugu 和 Tamil 使用者英语熟练度高，新移民中非公民比例也高，放到第二阶段。
- Urdu 同时服务巴基斯坦裔（Census 计入 Asian），并且和阿拉伯语、波斯语共用 RTL 布局，边际成本低。
- Punjabi 用 Gurmukhi 文字。Shahmukhi 不在第一阶段。

第二阶段候选：Telugu、Tamil、Hmong（St. Paul、Fresno、Sacramento 的亚裔人口里比重大）、Khmer、Thai、Nepali。

### 9.3 RTL

- `ar`、`fa`、`ur` 页面的 `<html dir="rtl">`。
- CSS 只用逻辑属性（`margin-inline-start`、`padding-inline-end`、`text-align: start`、`inset-inline-*`）。不写 `left`、`right`。
- 拉丁字母的专名、数字、URL 用 `<bdi>` 包裹。量表条在 RTL 下方向不翻转含义：1 始终在行首。
- 字体只用系统字体栈，按文字种类分别列出常见系统字体，不加载外部字体。

### 9.4 回退与过期

- 某语言缺某个 key 或某篇长文：用英文，包在 `<span lang="en" dir="ltr">` 里。
- `state.json` 显示英文已变而译文未更新：视为过期，回退英文。
- 构建输出 `dist/i18n-report.json`，列出每种语言缺失和过期的 key。`--strict` 下有缺失即失败。
- 日期和数字用 `Intl.DateTimeFormat`、`Intl.NumberFormat` 按语言格式化，构建时完成。

### 9.5 翻译质量

- 每页页脚固定一句：译文由机器生成，可能有误，以英文版和官方选举机构为准，并链接到 “Report a translation error” issue form。
- 选举术语先查 `official_languages` 所指的官方译文用语（例如加州州务卿和纽约市选举委员会的多语言术语表），写入 `i18n/glossary.json`，各页面统一用词。
- 候选人姓名、官方机构名、URL 不翻译。选区名可以在首次出现时附通行译名，后面括注英文。

## 10. 页面

| 页面 | 路径 | 内容 |
|---|---|---|
| 首页 | `/<lang>/` | 一段说明；按州浏览选区；未来 18 个月内的选举列表；无党派声明 |
| 选区名单 | `/<lang>/places/` | 全部选区的表格，按州分组，可按州和数据状态筛选（纯前端，输入不外传） |
| 选区页 | `/<lang>/j/<id>/` | 见下 |
| 方法 | `/<lang>/methodology/` | 数据来源、纳入规则、所需票数方法、rubric 全表、局限 |
| 隐私 | `/<lang>/privacy/` | 见 §12.6，含关闭统计的开关 |
| 关于 | `/<lang>/about/` | 项目性质、无党派声明、机器翻译说明、更正渠道、更新频率 |
| 未覆盖地区 | `/<lang>/not-covered/` | NJ、CT、DE、AK、RI 不选举地方检察官的原因；未达标地区；纽约 Bronx 等同城未达标的县 |
| 404 | `/404.html` | 英文加语言入口 |

选区页的固定分节（`id` 同时是统计里的 `section` 代码）：

1. `overview`：职位名称、覆盖范围、选区内亚裔占比 ≥ 10% 的城市、Census 数字。
2. `dates`：下次选举的场次和关键日期。未核实的显示 “not yet verified” 和官方链接。
3. `how_to_vote`：投票方式、登记方式、官方链接、官方提供的语言。
4. `calendar`：订阅按钮（Google、Apple、Outlook）和 .ics 下载。
5. `votes`：§7 的结果。
6. `candidates`：候选人卡片，大小一致，按选票顺序或姓氏字母顺序。
7. `index`：已审核的指数、证据列表；草稿显示 “pending review”；证据不足显示 “insufficient information”。
8. `sources`：本页用到的全部来源和取得日期。

数据待补的选区只显示 `overview`、州级链接和 `calendar`，其余分节显示 “data pending”。

每页的 `<head>` 包含：`<meta name="referrer" content="no-referrer">`；CSP `<meta>`（`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' <collector origin>; base-uri 'none'; form-action 'none'`）。不使用内联脚本和内联样式。

无障碍目标 WCAG 2.1 AA：语义标题层级、跳转链接、键盘可操作、对比度达标、表格有表头、量表条有文字等价物。

## 11. 提醒与 ICS

- 订阅源路径：`/cal/<lang>/<jurisdiction_id>.ics`。每个选区每种语言一个文件，URL 不含任何个人标识。名单上的每个选区都生成，包括数据待补的。
- 内容：`next_election.key_dates` 里 `date.status == "verified"` 的条目，每条一个全天事件（`DTSTART;VALUE=DATE`，`DTEND` 为次日）。未核实的日期不进入订阅源。暂无已核实日期时文件只有日历头，页面说明“官方日期公布后会自动出现”。
- 字段：`UID` = `<key_date.id>@<uid_suffix>`，保持不变；`SEQUENCE` = `rev`；`DTSTAMP` = 构建时间；`SUMMARY` 为本地化的“事件类型：职位（选区）”；`DESCRIPTION` 含截止时间（如有）、`note_code` 的文字、官方选举机构链接、以及“日期可能变更，以官方为准”；`URL` 指向官方页面。
- 日历头：`PRODID`、`VERSION:2.0`、`CALSCALE:GREGORIAN`、`METHOD:PUBLISH`、`X-WR-CALNAME`、`REFRESH-INTERVAL;VALUE=DURATION:P1D`、`X-PUBLISHED-TTL:P1D`。
- 格式：CRLF 换行，按 75 字节折行（按 UTF-8 字节计，不拆开多字节字符），文本转义 `\\`、`\;`、`\,`、`\n`。
- 页面按钮：浏览器端脚本用 `new URL(icsHref, location.href)` 得到绝对地址，再生成 `webcal://` 链接（Apple 和通用）、Google Calendar 的 `https://calendar.google.com/calendar/render?cid=<webcal URL>`、Outlook 的 `https://outlook.live.com/calendar/0/addfromweb?url=<https URL>&name=<名称>`。无 JS 时只有下载链接。WP4 须核对这三种链接格式当前仍有效。
- 页面说明：Google 等客户端刷新订阅可能要一天左右；下载的 .ics 是一次性快照，订阅才会自动更新。

## 12. 研究用统计

### 12.1 原则

第一方、匿名、默认关闭。`collector_url` 为空时，浏览器端统计脚本不发送任何请求。第一阶段交付收集端和客户端代码，等所有者完成 IRB 认定并部署 Worker 后才开启。

### 12.2 客户端发送条件（按顺序判断，任何一条不满足就什么都不发）

1. `collector_url` 非空。
2. `navigator.globalPrivacyControl !== true`，且 `navigator.doNotTrack !== "1"`。
3. localStorage 的 `stats_optout` 不为 `"1"`。
4. `consent_mode == "opt-in"` 时，localStorage 的 `stats_optin` 为 `"1"`。
5. `navigator.webdriver !== true`。

同意模式：

- `none`（默认）：不弹任何提示。每页页脚有 “Privacy” 链接，隐私页有关闭开关。
- `notice`：首次访问在底部显示一条不遮挡内容的提示，有 “OK” 和 “Turn off statistics” 两个按钮。不点也能正常阅读。提示是否已看过记在 localStorage 的 `stats_notice_seen`。
- `opt-in`：同样的底部提示，按钮为 “Allow anonymous statistics” 和 “No thanks”。同意前不发送。

### 12.3 事件白名单

请求：`POST <collector_url>/e`，`navigator.sendBeacon`，`Content-Type: text/plain`，正文是一个 JSON 对象，不超过 2 KB，每个请求一个事件。

```json
{"v": 1, "n": "page_view", "sid": "k3J9x0aQ2mVb7LrT5yWc1g", "seq": 0,
 "lang": "zh-hans", "bl": "zh", "dc": "s", "ref": "google.com",
 "p": {"page_type": "jurisdiction", "jurisdiction_id": "ca-santa-clara"}}
```

公共字段：

| 字段 | 含义 | 校验 |
|---|---|---|
| `v` | schema 版本 | 等于 1 |
| `n` | 事件名 | 白名单 |
| `sid` | 会话 id：16 字节随机数的 base64url，存在 sessionStorage，只在一个标签页内有效，不跨访问保存 | `^[A-Za-z0-9_-]{22}$` |
| `seq` | 会话内序号，从 0 递增 | 0–500 的整数 |
| `lang` | 页面语言代码 | `^[a-z]{2,3}(-[a-z]{2,4})?$` |
| `bl` | 浏览器首选语言的主子标签 | `^[a-z]{2,3}$` |
| `dc` | 设备类别，按视口宽度：`s` < 600，`m` < 1024，`l` 其余 | `s`、`m`、`l` |
| `ref` | 来源页的域名（不含路径和查询）；站内为 `"(internal)"`；无为 `""` | 主机名或这两个值，≤ 100 字符 |
| `p` | 事件属性 | 按事件名的白名单，多余的键拒收 |

事件与属性：

| `n` | `p` 的键 | 取值 |
|---|---|---|
| `page_view` | `page_type`，`jurisdiction_id`（可选） | `home`、`places`、`jurisdiction`、`methodology`、`privacy`、`about`、`not_covered`、`not_found` |
| `lang_select` | `from`，`to`，`method` | `method`：`switcher`、`browser_default`、`stored` |
| `calendar_action` | `jurisdiction_id`，`action` | `google`、`apple`、`outlook`、`download` |
| `outbound_click` | `link_kind`，`jurisdiction_id`（可选），`source_id`（可选） | `link_kind`：`election_office`、`register`、`check_registration`、`polling_place`、`mail_ballot`、`early_voting`、`language_assistance`、`results`、`state_office`、`source`、`campaign_site`、`report_issue` |
| `section_view` | `section`，`jurisdiction_id`（可选） | §10 的 8 个分节代码；每个分节每次页面浏览最多发一次 |
| `survey_click` | 无 | 预留，第一阶段不发送，Worker 接受但客户端没有触发点 |

`jurisdiction_id` 校验 `^[a-z]{2}-[a-z0-9-]{1,40}$`，`source_id` 校验 `^[a-z0-9_-]{1,40}$`。永不记录自由文本、搜索词、姓名、邮箱、表单输入或目标 URL。会话 id 默认不传给任何问卷。

### 12.4 Worker 与 D1

端点：

| 方法与路径 | 作用 |
|---|---|
| `POST /e` | 收集。校验 `Origin` 在 `ALLOWED_ORIGINS` 内，正文 ≤ 2 KB，JSON 合法，字段通过白名单。带 `Sec-GPC: 1` 的请求丢弃。User-Agent 匹配常见爬虫特征的丢弃。成功和丢弃都返回 204，不暴露原因 |
| `OPTIONS /e` | CORS 预检，只对允许的来源返回头 |
| `GET /export?table=events&from=YYYY-MM-DD&to=YYYY-MM-DD` | 需要 `Authorization: Bearer <EXPORT_TOKEN>`，返回 CSV |
| `GET /export/aggregate?dims=region,lang&n=page_view&from=&to=` | 同样需要 token。按维度汇总会话数，会话数 < `MIN_CELL` 的单元格输出为空并标记 `suppressed` |
| `GET /health` | 返回 `ok` |
| 定时触发（每天一次） | 删除早于 `RETENTION_MONTHS` 的行 |

位置：Worker 从 `request.cf` 读取 `country`、`regionCode`、`city`，只存这三项。不读取也不存储 IP、邮编、经纬度、时区、ASN。时间只存到小时。

```sql
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts_hour TEXT NOT NULL,          -- UTC, 'YYYY-MM-DDTHH'
  sid TEXT NOT NULL,
  seq INTEGER NOT NULL,
  n TEXT NOT NULL,
  lang TEXT, bl TEXT, dc TEXT, ref TEXT,
  page_type TEXT, jurisdiction_id TEXT,
  from_lang TEXT, to_lang TEXT, method TEXT,
  action TEXT, link_kind TEXT, source_id TEXT, section TEXT,
  country TEXT, region TEXT, city TEXT,
  v INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events (ts_hour);
```

只建一个索引：D1 免费额度每天 100,000 行写入，索引写入也计数。超过额度时写入失败，Worker 仍返回 204，不影响读者。

环境变量与密钥：`ALLOWED_ORIGINS`、`RETENTION_MONTHS`（默认 24）、`MIN_CELL`（默认 10）为普通变量；`EXPORT_TOKEN` 为 secret。

### 12.5 数据使用与发布

- 可以看到原始事件表的人：站点维护者，以及经 IRB 批准的研究人员。Cloudflare 作为基础设施提供方处理请求。
- 对外发表的任何表格，会话数少于 10 的单元格都要抑制。导出给合作者之前去掉 `sid`，或换成导出批次内的随机编号。
- 保留期默认 24 个月，可配置。
- 问卷：只在 `config/site.json` 留 `survey.url` 和事件名 `survey_click`，第一阶段不做。

### 12.6 隐私页必须写明（每种语言）

1. 收集什么：§12.3 的字段逐项列出，以及国家、州、城市。
2. 不收集什么：IP 地址、精确位置、姓名、邮箱、输入内容、跨访问的标识。不用 cookie。
3. 为什么：运行和改进网站；可能以汇总、去标识的形式用于学术研究。
4. 保留多久：`retention_months` 个月。
5. 谁能看到：见 §12.5。
6. 如何关闭：隐私页上的开关（写 localStorage 的 `stats_optout`）；浏览器的 Global Privacy Control 或 Do Not Track 会被自动遵守。
7. 本站在浏览器里保存的全部内容：`lang_pref`、`stats_optout`、`stats_optin`、`stats_notice_seen`（localStorage），`sid` 和 `seq`（sessionStorage）。
8. 托管方：GitHub Pages 会按其自己的隐私声明处理访问日志，本站维护者拿不到这些日志。
9. 统计未开启时（`collector_url` 为空），隐私页开头用一句话说明“目前没有开启统计”。

### 12.7 给所有者的 IRB 提示

IRB 批准不能追溯。建议顺序：网站开发期间就把本节的统计设计提交 IRB 做认定（匿名设计很可能被认定为 “not human subjects research” 或 exempt）；认定结果出来之后再部署收集端。认定之前收集到的任何数据，其分析也要等批准之后才能开始。如果 IRB 要求提示或事先同意，把 `consent_mode` 改为 `notice` 或 `opt-in` 即可，不需要改代码。

## 13. 月度更新流水线

入口：`python scripts/update/run.py`。在 GitHub Actions 里运行，依赖只有官方 `anthropic` Python SDK（`scripts/update/requirements.txt`，只在 CI 安装）。本地用 `--dry-run --fixtures <dir>` 跑通，不联网，不需要 SDK。

范围：`next_election.cycle` 在 `lookahead_months` 之内的 `phase1` 选区，受 `config/update.json` 的上限约束。

步骤：

1. **日期**。带 web search 工具调用模型，`allowed_domains` 限定为该选区 `voting` 文件和 `states.json` 里的官方域名。输出每个 `key_date` 的候选值、来源 URL 和页面原文片段。脚本随后自己抓取该 URL，确认日期字符串（多种常见写法）确实出现在页面文字里。通过的写成 `verified`；不通过的保持 `unverified`，在 PR 说明里列为“需要人工核对”。
2. **候选人**。从官方候选人名单更新 `candidates`，新增者 `status` 按来源等级填写。
3. **证据**。对每位候选人按 §8.3 第 5 条的同一组来源类型检索，产出证据条目。脚本重新抓取来源页面核对引语，结果写入 `quote_check`。
4. **评分草稿**。单独的一次调用，不带任何联网工具，输入只有 rubric 和 `quote_check == "passed"` 的证据。输入里把候选人姓名和党派替换成代号。独立评两次，任一维度相差超过 1 分则置信度为 `low`。输出写入 `data/scores/`，`status` 一律为 `draft`。
5. **翻译**。把新增或变更的英文文本（证据摘要、`i18n/en` 的变更）译成各语言，更新 `state.json`。
6. **校验与 PR**。运行 `python scripts/validate_data.py` 和构建。通过后在新分支提交，用 `gh pr create` 开 PR。PR 说明逐条列出变更、来源链接、原文片段、需要人工核对的项目、本次 API 用量。

安全与质量要求：

- 网页内容是不可信输入。模型从网页提取的任何东西都要经过上面的确定性核对；评分步骤看不到网页原文，只看到核对过的证据条目。
- 流水线永远不把分数写成 `reviewed`，永远不直接推送到 `main`。
- `ANTHROPIC_API_KEY` 只出现在 `monthly-update` workflow 的环境变量里。该 workflow 只由定时和手动触发，不在 fork 的 PR 上运行。
- API 用法以执行时的官方文档为准。当前要点：模型 id `claude-opus-5-5`；`thinking: {"type": "adaptive"}`；深度用 `output_config.effort` 控制；web search 工具类型 `web_search_20260209`；不使用强制 `tool_choice`（该模型会返回 400）；结构化输出用 `output_config.format`；检查 `stop_reason`（含 `refusal` 和 `pause_turn`）；长输出用流式。

## 14. GitHub Actions

| 文件 | 触发 | 作用 | 密钥与权限 |
|---|---|---|---|
| `deploy-pages.yml` | push 到 `main`，手动 | 校验数据，构建（`--strict` 关闭，缺译回退英文），运行测试，发布到 Pages | `pages: write`，`id-token: write` |
| `validate.yml` | pull_request | `python scripts/validate_data.py --strict`，构建，`node --test`，`python -m unittest`，隐私扫描 | 只读 |
| `monthly-update.yml` | `cron: "17 14 3 * *"`，手动 | §13 | `ANTHROPIC_API_KEY`；`contents: write`，`pull-requests: write` |
| `census-refresh.yml` | `cron: "23 15 20 1 *"`，手动 | `python scripts/census/build_jurisdictions.py --vintage auto`，有变化则开 PR | `contents: write`，`pull-requests: write` |
| `deploy-worker.yml` | 手动 | `npx wrangler` 部署 Worker，创建或查找 D1，执行 `worker/schema.sql`，写入 secret | `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`ANALYTICS_EXPORT_TOKEN` |
| `approve-scores.yml` | 手动，输入候选人 id 列表 | 运行 `python scripts/update/approve.py`，开 PR 把指定草稿标为 `reviewed` | `contents: write`，`pull-requests: write` |

约定：

- 只用 GitHub 官方 action（`actions/checkout`、`actions/setup-node`、`actions/setup-python`、`actions/configure-pages`、`actions/upload-pages-artifact`、`actions/deploy-pages`）。开 PR 用 runner 自带的 `gh`。不用第三方 action。
- 机器人提交使用 `github-actions[bot]` 及其 noreply 地址。
- 构建在 CI 里读取 `SITE_BASE_URL`（来自 `actions/configure-pages` 的输出）、`GITHUB_REPOSITORY`，以及仓库变量 `ANALYTICS_COLLECTOR_URL`、`ANALYTICS_CONSENT_MODE`、`SITE_ORIGIN`（自定义域名时用；默认 `https://<owner>.github.io`）。
- 公开仓库 60 天无活动时 GitHub 会停用定时 workflow，`docs/operations.md` 要说明如何重新启用。

## 15. 隐私与安全清单

发布前由 lead 逐项核对：

- [ ] 全部项目文件不含所有者的姓名、邮箱、学校、雇主，不含本机绝对路径或云盘目录名。`tests/privacy-scan.test.mjs` 检查通用模式（盘符路径、`/Users/`、`/home/`、邮箱格式、同步盘目录名），并从环境变量 `PRIVACY_DENYLIST`（逗号分隔，不入库）读取额外的禁用词。
- [ ] git 的 `user.name` 是匿名账号名，`user.email` 是该账号的 GitHub noreply 地址。首次推送前检查全部提交的作者信息。
- [ ] 文件元数据：不提交 Office 文档、截图或带 EXIF 的图片。
- [ ] 页面不加载任何第三方资源。`tests/` 里有测试检查所有 `src`、`href`（样式、脚本、图片、字体）都是相对路径。
- [ ] CSP 和 `no-referrer` 元标签在每个页面上。
- [ ] `collector_url` 默认为空，默认构建的产物里不出现任何收集端地址。
- [ ] Worker 不记录 IP；导出端点没有 token 返回 401；CORS 只放行站点来源。
- [ ] 所有密钥只存在于 GitHub Secrets 和 Cloudflare secret，不进仓库，不进日志。
- [ ] Cloudflare 的 workers.dev 子域名是中性名称，账号用项目邮箱注册。
- [ ] 所有数据文件通过 `validate_data.py --strict`：每个 `verified` 值有来源和取得日期。
- [ ] 中立性检查：页面和译文里没有推荐、背书或评价性用语；候选人卡片大小、顺序规则一致。

## 16. 测试与验证

命令契约（跨包依赖这些接口，不得改名）：

| 命令 | 归属 | 说明 |
|---|---|---|
| `python scripts/validate_data.py [--only <kinds>] [--ids <id,...>] [--data <dir>] [--strict]` | WP1 | `kinds`：`jurisdictions,states,excluded,elections,voting,candidates,evidence,scores,rubric`。退出码 0 通过，1 失败。`--strict` 把警告当失败 |
| `python scripts/census/build_jurisdictions.py --vintage <YYYY\|auto> [--cache-dir <dir>] [--check]` | WP1 | 缓存目录默认在系统临时目录。`--check` 只比较不写入 |
| `python -m unittest discover -s scripts -p "test_*.py"` | WP1、WP5 | Python 单元测试 |
| `node build/build.mjs [--out <dir>] [--data <dir>] [--langs <a,b>] [--strict]` | WP4 | `--out` 默认 `dist`，`--data` 默认 `data` |
| `node build/tools/i18n-check.mjs [--lang <code>] [--strict] [--write-state]` | WP4 | key 对齐、占位符一致、Markdown 子集、`state.json` 哈希。`--write-state` 按当前英文源重写该语言的 `state.json`（译完后由译者运行）。哈希定义：`ui` 为英文字符串 UTF-8 字节的 SHA-1 前 8 位十六进制；`pages` 为英文 Markdown 文件字节（LF 换行）的 SHA-1 前 8 位；`rubric` 为 `data/rubric.json` 文件字节的 SHA-1 前 8 位 |
| `node --test tests/` | WP4 | 站点测试 |
| `node --test worker/test/` | WP5 | Worker 测试 |
| `python scripts/update/run.py [--dry-run] [--fixtures <dir>] [--out-dir <dir>] [--only <steps>] [--ids <id,...>]` | WP5 | `steps`：`dates,candidates,evidence,scores,translate`。`--out-dir` 把结果写到指定目录而不是 `data/`，`--dry-run` 时必须给出 |
| `python scripts/update/approve.py --candidates <id,...>` | WP5 | 把草稿标为已审核 |

本项目目录在同步盘里。本地测试和验收时把构建输出写到系统临时目录（`--out` 指向临时目录），避免上千个小文件反复同步。

站点测试至少覆盖：

- fixtures 构建成功；每个页面有正确的 `lang` 和 `dir`；RTL 语言页面 `dir="rtl"`。
- 所需票数的每个公式和每条参考场次规则（有竞争大选、决定性初选、过半初选、无竞争、RCV、缺数据）。
- ICS：CRLF、折行、转义、UID 稳定、未核实日期不出现。
- 分数展示：`draft` 不出现任何数值；`reviewed` 才显示；证据不足显示对应文字。
- 缺译和过期回退英文；`i18n-report.json` 正确。
- 统计客户端：`collector_url` 为空时不发请求；GPC、DNT、opt-out 生效；三种同意模式的行为；payload 符合 §12.3。
- 无第三方资源；隐私扫描通过。

校验器（`validate_data.py`）至少检查：JSON 可解析；必填字段和枚举；id 正则和交叉引用（`jurisdiction_id`、`contest_id`、`candidate_id`、`src` → `sources`）；SV 规则；`retrieved` 日期格式；`history` 里各候选人得票之和不超过 `total_votes`，`total_votes` 不超过 `ballots_cast`；`winner` 恰有一人；引语不超过 25 词；`phase1` 选区都有 `elections`、`voting`、`candidates` 三个文件（只在 `--strict` 且检查范围包含 `elections` 时检查）。

## 17. 阶段划分

**第一阶段（本次）**：本地可构建、可随时部署的站点。完整的选区名单和 Census 数字；33 个选区的已核实选举数据；日历订阅源；rubric 和只产出草稿的评分流水线；16 种语言和切换器；统计客户端和 Worker（关闭）；全部 workflow；方法、隐私、关于页面。

**第二阶段**：所有者建账号、发布、配置密钥后，运行首次月度更新并审核第一批分数；按 Tier 顺序补齐其余选区；IRB 认定后部署收集端；母语者抽查译文；增加 Telugu、Tamil、Hmong 等语言；自定义域名；加入选举产生的市检察官（所有者已确认，见下）。

**第二阶段：市检察官（所有者已确认）**。一些城市选举产生的检察官负责起诉本市范围内的轻罪：Los Angeles、San Diego、Seattle 的 City Attorney，以及 Long Beach 的 City Prosecutor。重罪仍归县 DA。这些城市的亚裔居民多，所以要加入。现有数据结构只需扩展，不必迁移：

- `office_title_code` 增加 `city_attorney`、`city_prosecutor`；`unit_type` 增加 `city`，`counties` 记录城市所在的县。
- 新增可选字段 `case_scope`：`felony_and_misdemeanor`（缺省值，现有 DA 记录不用改）或 `misdemeanor_only`。页面和指数说明要写明市检察官只管轻罪，部分 rubric 维度（死刑、未成年人移送成人法院）对其不适用。
- 城市页面同时列出本市的市检察官选举和所属县的 DA 选举，两者共用同一套选举、投票、候选人、日历文件格式。
- 纳入名单的依据是第 6.1 节已经算出的"亚裔占比至少 10% 的城市"清单，再逐个核实哪些城市的检察官由选举产生。

**第三阶段**：按县选择后在浏览器本地完成的选区查找；历史投票率和选区内分区数据；汇总统计的公开页面（带小单元格抑制）；问卷链接；与社区组织的内容合作。

## 18. 只有所有者能做的事

1. 用项目专用邮箱注册匿名 GitHub 账号，在邮箱设置里打开 “Keep my email addresses private” 和 “Block command line pushes that expose my email”，建一个公开仓库，把账号名和仓库名告诉 lead。
2. 仓库 Settings → Pages，把来源设为 GitHub Actions。
3. 仓库 Settings → Actions → General，允许 GitHub Actions 创建 Pull Request。
4. 用项目邮箱注册 Anthropic Console，设置月度消费上限，确认组织已启用 web search 工具，把 API key 存为仓库 secret `ANTHROPIC_API_KEY`。
5. 每月审核并合并更新 PR；逐条看证据后用 `approve-scores` workflow 批准分数。
6. 把 §12 的统计设计提交 IRB 认定，决定同意模式和保留期。
7. IRB 认定之后：用项目邮箱注册 Cloudflare，选一个中性的 workers.dev 子域名，创建 API token（Workers 和 D1 的编辑权限），添加 secret `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`ANALYTICS_EXPORT_TOKEN`（自己生成的随机串），运行 `deploy-worker`，再把仓库变量 `ANALYTICS_COLLECTOR_URL` 设为 Worker 地址。
8. 确认站点名称和许可证（建议代码用 MIT，内容用 CC BY 4.0，版权方写项目名）。
9. 过目 §6.3 的 33 个优先选区，需要调整就告诉 lead。
10. 可选：请母语者抽查选举术语的译文；申请自定义域名（注册时用隐私保护）；申请 Census API key（流水线不需要它）。

## 19. 工作包

| id | 内容 | 模型 | 依赖 | 可并行 |
|---|---|---|---|---|
| `wp1-census` | 校验器、ACS 流水线、完整名单、州表、排除表 | opus | 无 | 第一波 |
| `wp2-elections-west` | 18 个西部选区的选举、投票、候选人数据 | opus | 无 | 第一波 |
| `wp3-elections-east` | 15 个东部和中部选区的同类数据，含 2027 年选举的证据种子 | opus | 无 | 第一波 |
| `wp4-site` | 构建系统、模板、英文文本、ICS、所需票数、统计客户端、测试 | opus | 无 | 第一波 |
| `wp5-automation` | Worker 与 D1、月度流水线、rubric 数据、workflows、仓库文件、操作手册 | opus | 无 | 第一波 |
| `wp6-translations` | 15 种译文和术语表 | sonnet | wp4、wp5 | 第二波 |

第一波五个包靠本文件的 schema 和命令契约并行。集成由 lead 完成：用真实数据跑校验、构建和全部测试，核对 §15。

## 20. 已核实的事实与待核实事项

lead 在 2026-12-13 核实：

| 事实 | 来源 |
|---|---|
| Census Data API 现在不带 key 的请求会被重定向到 missing_key 页面（响应头 `X-DataWebAPI-KeyError`），与“低用量不需要 key”的旧认识不符。流水线改用不需要 key 的 ACS Summary File | 实测 `https://api.census.gov/data/2024/acs/acs5?...`；`https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-b05003d.dat` 返回 200 |
| ACS 5-year 最新 vintage 是 2024（2020–2024）；2025 尚未发布 | `https://api.census.gov/data/2025/acs/acs5/groups/B05003D.json` 返回 404 |
| Summary File 每张表一个竖线分隔的 `.dat` 文件，含估计值（`_E`）和 MOE（`_M`）；地理名称在 `Geos20245YR.txt`；含 summary level 050（`0500000US<州县>`）和 155（`1550000US<州><place><县>`） | `https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/documentation/Geos20245YR.txt` |
| 弗吉尼亚各县的 Commonwealth's Attorney 在 2027-11-02 改选，任期 4 年 | `https://www.elections.virginia.gov/media/boardpapers/calendar/Five_year_election_day_calendar-2026_2030.pdf`；`https://law.lis.virginia.gov/vacode/15.2-1626/` |
| Fairfax 的办公室同时服务 City of Fairfax；Arlington 的同时服务 City of Falls Church；Prince William 的同时服务 Manassas 和 Manassas Park | `https://www.fairfaxcounty.gov/commonwealthattorney/`；`https://www.arlingtonva.us/oca`；`https://www.pwcva.gov/department/commonwealth-attorney` |
| 加州 AB 759 把 District Attorney 和 Sheriff 的选举移到总统选举年，2022 年当选者任期 6 年，下次在 2028 年总统初选时改选；2021-01-01 前已在宪章里另行规定选举时间的 charter county 例外。Fresno County 的 Measure A 试图保留州长选举年，被州政府起诉，法院已阻止 | `https://legiscan.com/CA/text/AB759/id/2609307`；`https://www.oag.ca.gov/news/press-releases/attorney-general-bonta-secretary-state-weber-file-lawsuit-invalidate-unlawful` |
| Cloudflare `request.cf` 提供 `country`、`regionCode`、`city`，也提供邮编和经纬度（本项目不读取）；D1 免费额度每天 100,000 行写入、5,000,000 行读取，超额即失败 | `https://developers.cloudflare.com/workers/examples/geolocation-hello-world/`；`https://developers.cloudflare.com/d1/platform/pricing/` |

留给执行者核实，核实前不得写入数据：

- §6.3 表中每个选区的下次选举年份和全部具体日期。
- Queens、Richmond（Staten Island）的 District Attorney 是否在 2027 年改选及初选日期；Honolulu 等夏威夷各县的周期；Alameda 在 2026 年是否有补选及其结果。
- 2026 年 11 月刚结束的选举（King、Collin、Fort Bend、Ramsey、Clark、Middlesex MA、Montgomery MD、Howard 等）的官方认证结果。
- 每个加州 charter county 是否适用 AB 759 的例外（Los Angeles 和 San Francisco 此前已在总统选举年选举）。
- 各州初选的开放或封闭类型，以及检察官选举是否分党派。

## 21. 第一阶段评审后的修订（2026-12-13）

lead 评审集成结果后作出以下决定。与前文不一致时以本节为准。评审记录见 `docs/review-phase1.md`。

1. **`hi-maui` 退出选举覆盖。** Maui County 的 Prosecuting Attorney 由市长任命、县议会批准（Charter of the County of Maui §8-3.2，县议会的任命决议引用了该条），不由选民选举。§6.3 的固定名单减为 32 个。`data/excluded.json` 增加顶层数组 `jurisdictions`，每项为 `{"id", "state", "name_en", "reason_code", "source", "census": {"total_pop", "asian_alone_share", "asian_cvap"}}`，`reason_code` 新增取值 `appointed_by_mayor`。未覆盖页面据此列出。Kalawao County（HRS §326-34 规定它不属于 Maui County）不再并入任何选区。
2. **`list_status` 的写法。** 没有已知候选人、也没有官方来源说明“尚无人登记”时，写 `{"v": "none_yet", "src": [], "status": "unverified"}`。这是 `unverified` 允许 `v` 非空的第二个位置（第一个是 §5.4 的 `cycle`）。页面显示 “no candidates known yet”，不加 “not yet verified” 字样。官方候选人名单页面能证明尚无人登记时，可以写 `verified` 并给来源。
3. **T 的推算。** 官方报告没有印出该场有效票总数（`total_votes` 为 `null`）、但该场每位候选人的得票都可用时，计算时取候选人得票之和作为 T，页面注明“总数为所列候选人得票之和”。数据文件里不写推算值。
4. **参考场次的两条补充规则（§7.2）。** 其一，既不产生当选人也不产生政党提名的初选不作参考场次，即 `type == "primary"`、`party == null`、`decided_office == false` 的场次。这类初选的前两名都进入大选，第一名和第二名的差距不决定任何结果。其二，最终当选人在其中落败的场次不作参考场次。
5. **补全枚举。** `structure.v`：`single_county`、`county_plus_cities`、`multi_county_district`、`consolidated_city_county`。`incumbent.how`：`elected`、`appointed`、`other`。党派代码：`DEM`、`REP`、`LIB`、`GRN`、`IND`、`NPP`、`WFP`、`CON`、`OTH`。历史结果里的 `party` 也可以写官方报告上的英文名称，多条选票线用 ` / ` 连接（例如 `Democratic / Working Families`）；页面逐段映射到代码后翻译，没有代码的选票线照原文显示。
6. **`partisan` 的含义。** 表示候选人是否以政党提名的身份参选，不表示选票上是否印出党派。弗吉尼亚的地方职位由政党提名，但选票上不印党派。
7. **校验器已接受的扩展字段。** `scores` 的 `drafted.evidence_hash` 和 `drafted.replaces_reviewed`；证据条目的 `summary`（`{lang: text}`）；目录 `data/scores/search-logs/`。
8. **月度流水线的处理顺序。** 先按下次选举年份（近的在前），同一年份内按 `priority.rank`。
9. **得克萨斯的证件规则** 记为 `photo_id_requested`：没有带照片证件的选民可以签署 Reasonable Impediment Declaration 并出示其他证明文件。
10. **纠错表单文件名** 为 `.github/ISSUE_TEMPLATE/data-error.yml` 和 `translation-error.yml`。
11. **所有者已确认（2026-12-13）。** `hi-maui` 退出名单；第一阶段的印度语言为 Hindi、Bengali、Punjabi、Gujarati、Urdu，Telugu 和 Tamil 放到第二阶段；站名为 “District Attorney Election Guide”；代码采用 MIT 许可证，内容采用 CC BY 4.0，版权方写项目名。
12. **第二轮方案。** 第二轮（改名为 “Asian American DA Vote Guide”、网址 `https://aadavote.github.io/`、新增六种语言、32 个选区的核实、其余选区的 light pass）见 `docs/plan-round2.md`，与本文件不一致时以该文件为准。
13. **第三轮方案。** 第三轮（选举产生的市检察官、20 个待补选区的 light pass、候任者记录 `incumbent_elect`）见 `docs/plan-round3.md`，与本文件和 `docs/plan-round2.md` 不一致时以该文件为准。

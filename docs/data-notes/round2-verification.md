# 第二轮核实记录：32 个第一阶段选区（r2-verify）

查询和取页日期均为 2026-12-13。范围是 `data/jurisdictions.json` 里 `priority.phase1` 为 true 的 32 个选区的 `data/elections/`、`data/voting/` 文件，以及 `data/states.json` 里这些选区所在 11 个州的未核实字段。`data/candidates/`、`data/evidence/` 和 `data/jurisdictions.json` 没有改动，也没有新建其他选区的文件。

## 1. 计数

开工前和结束时用同一个只读脚本统计（脚本放在系统临时目录，不在项目里）。`states.json` 一栏分两行：11 个州，以及全表 26 个州。

| 文件 | verified 前 → 后 | secondary 前 → 后 | unverified 前 → 后 |
|---|---|---|---|
| elections（32 个） | 562 → 602 | 4 → 4 | 226 → 192 |
| voting（32 个） | 415 → 506 | 0 → 0 | 129 → 38 |
| states.json，11 个州 | 71 → 88 | 0 → 0 | 17 → 0 |
| states.json，全表 | 102 → 119 | 0 → 0 | 106 → 89 |

elections 的 verified 多出 40 个：34 个原有字段由 unverified 改为 verified，另外 6 个是纽约两个选区新增的 key_dates（每个选区 3 个）。剩下的 192 个 unverified 里，大部分按设计保持不变：未来场次日期、官方报告没有印出的 `total_votes`，以及按任期推算的 `cycle`。

新增的每个 verified 值都引用 tier 为 `official` 的来源，值在来源页面上能找到。有三类值是对条文或页面的解读，第 4 节逐条说明。

## 2. 2027 年日期

### 纽约（ny-queens、ny-richmond）

纽约州选举委员会的 2027 年政治日历仍未公布。`https://elections.ny.gov/2027-political-calendar` 返回 404，`political-calendars` 页面只列到 2026 年，“Deadlines & Dates”页面写着 “Check back soon for the 2027 Political Calendar!”。纽约市选举委员会（vote.nyc）的首页和 RequestBallot 页面也没有 2027 年的日期。

不过州选举委员会的三个官方页面已经印出 2027 年的日期，于是写入并标 verified：

| 值 | 日期 | 来源 |
|---|---|---|
| 初选（contest，`conditional: true`） | 2027-06-22 | registration-and-voting-deadlines；2027 Filing Calendar（PDF） |
| 大选 contest 和 `election_day` | 2027-11-02 | 同上 |
| `registration_deadline`（`received_by`） | 2027-10-23 | registration-and-voting-deadlines：“must be received ... no later than October 23, 2027” |
| `early_voting_start` / `early_voting_end`（新增） | 2027-10-23 / 2027-10-31 | request-ballot：“Bring it to an early voting poll site in your county between October 23rd and October 31st” |
| `mail_ballot_return_deadline`（`postmarked_by`，新增） | 2027-11-02 | request-ballot：邮戳不晚于 November 2nd，11 月 9 日前寄到 |

说明：

- 提前投票的起止日来自“可以把邮寄选票交到提前投票站”的时间段。这段时间就是提前投票站开放的日期，但页面没有直接写“early voting period”。政治日历公布后应当复核。
- `mail_ballot_request_deadline` 没有写入。页面只写“选举前十天”，没有印出具体日期，按规则不推算。
- 初选沿用弗吉尼亚的做法，只给 contest 日期，不建 key_dates，因为 `party: null` 的初选未必举行。初选的登记截止日（2027-06-12）和换党截止日（2027-02-14）都印在 deadlines 页面上，以后如果确认有初选，可以直接引用。
- 新增 key_dates 的 id 都按 `<contest_id>-<kind>` 命名。原有的 key_dates 此前是 null，所以 `rev` 仍为 0。

### 弗吉尼亚（四个选区）

弗吉尼亚选举部还没有公布 2027 年 11 月大选的截止日期。查过的页面：

- `https://www.elections.virginia.gov/casting-a-ballot/calendars-schedules/`：只有 `2026-Deadlines-Calendar-(10-13-26).xlsx`，另有 2027–2031 年县监事会、学区董事会的五年选举日历，没有截止日期。
- `https://www.elections.virginia.gov/casting-a-ballot/calendars-schedules/upcoming-elections.html`：只列出 2027 年 3 月和 4 月的三场地方特别选举（Purcellville、Spotsylvania、Washington County），没有 11 月大选。

登记截止、提前投票起止、邮寄选票申请截止、邮寄选票寄回截止这些字段保持 null 加 unverified。

## 3. 各州可用的来源和访问方式

后面的 light 包可以照这一节取页面。“curl 可用”指普通浏览器 User-Agent 加 `-L` 就能拿到正文。

| 州 | 可用来源和方式 | 访问障碍 |
|---|---|---|
| CA | 各县选举网站 curl 大多可用（contracostavote.gov、ocvote.gov、elections.saccounty.gov、sdvote.com、sf.gov、sjgov.org、solanocounty.gov、vote.santaclaracounty.gov）。州务卿语言要求页 `sos.ca.gov/elections/voting-resources/language-requirements` 是 HTML 表格，按县列出 Section 203 和 Elections Code §14201 的语言，curl 可用，解析原始 HTML 比转成文本可靠。leginfo.legislature.ca.gov 的单条法条 curl 可用。 | fresnocountyca.gov 对 curl 返回 403，WebFetch 可用。没有找到明写县检察官任期四年的单条法条，见第 4 节。 |
| GA | gwinnettcounty.gov 的选举页面 curl 全部可用，内容覆盖登记、提前投票（含投票箱地点）、缺席投票、选举日证件、开放初选和语言协助。州宪法 PDF `sos.ga.gov/sites/default/files/2022-02/state_constitution.pdf` curl 可用。 | sos.ga.gov 的 HTML 页面上一轮返回 403，本轮没有再试，县页面已经够用。 |
| HI | elections.hawaii.gov curl 可用。 | 州选举办公室没有网上查询登记状态的工具。登记页面要求选民联系县选举处确认登记，所以 `check_registration` 指向县选举处名录页。没有单独的语言协助页面。 |
| MA | sec.state.ma.us 用内置浏览器可以打开（curl 和 WebFetch 遇到重定向循环），页面内 `fetch` 同域页面也可用。有用的页面：`divisions/elections/elections-and-voting.htm`（链接总表和电话）、`voting-information/vote-primary.htm`、`identification-requirements.htm`、`vote-by-mail.htm`、`vote-early.htm`、`voter-resources/registering-to-vote.htm`。malegislature.gov curl 可用。 | 州务卿没有按县列语言；Middlesex 各城镇的语言义务不同（Section 203 只覆盖 Lowell 和 Malden）。 |
| MD | elections.maryland.gov curl 可用。`voting/election_day_questions.html` 写明首次投票者部分要出示证件，Montgomery 和 Prince George's 提供西班牙语。2026 年选举日历 PDF 用 `pdftotext -raw` 才能读到日期列。montgomerycountymd.gov 的选举页要走 `elections/index2.html`。 | `voting/id.html` 已经 404。 |
| MN | ramseycountymn.gov curl 可用，但常见问题的答案是折叠块，要用浏览器展开后读取。revisor.mn.gov curl 可用。 | sos.mn.gov 没有试，县页面已经给出州级链接。 |
| NV | clarkcountynv.gov curl 可用（`services/early-voting`、`mb`、`minority-language-requirements`、`vote-centers-election-day-voting`、`election-day-voting`）。`leg.state.nv.us/nrs/nrs-293.html` curl 可用（页面很大）。 | nvsos.gov 由脚本渲染，curl 和 WebFetch 都拿不到正文，要用浏览器。 |
| NY | elections.ny.gov curl 可用。vote.nyc 部分页面已经 404（early-voting、language-assistance、election-dates-and-deadlines）。nysenate.gov 的法条 curl 可用。 | 纽约市选举委员会没有按区列语言的页面，见第 5 节。 |
| TX | 州法规网站 statutes.capitol.texas.gov 和 votetexas.gov 都由脚本渲染，要用浏览器；在页面里用 `fetch` 读取同域页面最省事。collincountytx.gov 和 fortbendcountytx.gov 的选举页面 curl 可用。 | 两个县的检察官页面都没有写就任日期。 |
| VA | elections.virginia.gov 和 law.lis.virginia.gov curl 可用。 | pwcva.gov 的选举办公室页面对 curl、WebFetch 和浏览器都返回 403 或跳到 404（试过 `department/elections`、`department/elections-office`、`department/office-elections/contact-us`）。vote.arlingtonva.gov 对 curl 返回 403，浏览器可以打开，但网站只有机器翻译。 |
| WA | sos.wa.gov curl 可用，`elections/voters/voter-registration/drop-box-and-voting-center-locations` 是全州投票中心和投票箱的查询页。 | kingcounty.gov 没有单独的语言协助页面，只有各语言的译文首页。 |

联邦公报的 Section 203 认定（86 FR 69611，2021-12-08）可以从 `federalregister.gov/documents/full_text/text/2021/12/08/2021-26547.txt` 拿到纯文本。截至 2026-12-04，联邦公报还没有刊出 2026 年的新认定，加州州务卿的页面也说下一次认定预计在 2026 年 12 月。新认定刊出后，引用 2021 年认定的 `official_languages` 都要复核。

## 4. 补上了什么

### 投票方式和链接（第 2 步）

- **GA（gwinnett）**：选举办公室电话 678-226-7210；登记、投票地点、缺席投票、提前投票、语言协助、结果六个链接；mail `no_excuse`，提前投票和选举日投票都可以，有投票箱，没有当日登记，`photo_id_required`；官方语言 `es`（县页面写明所有表格用英语和西班牙语）。
- **MA（middlesex）**：州选举处网址和电话 617-727-2828；登记、查询登记、投票地点、邮寄、提前投票五个链接；mail `no_excuse`，有提前投票、选举日投票和投票箱，可以网上登记，没有当日登记（截止日为选举前 10 天，新入籍公民例外），`no_id_most_voters`。
- **MN（ramsey）**：电话 651-266-2171；登记、投票地点、提前投票、邮寄、语言协助五个链接；mail `no_excuse`，可以网上登记和当日登记，`no_id_most_voters`；官方语言用联邦公报的 `hmn`。
- **TX（collin、fort-bend）**：查询登记链接（州 “Am I Registered?” 门户），有提前投票，没有当日登记；`online_registration` 记为 false，因为首次登记要打印、签名后寄出。VoteTexas 页面同时说明，换发驾照时可以经公共安全部门网上登记，这是唯一的例外。Collin 补了结果和提前投票链接；Fort Bend 补了电话 281-341-8670，官方语言用联邦公报的 `es`。
- **NY（四个区）**：提前投票链接用州选举委员会的 early-voting 页面。Kings 和 New York 的官方语言用联邦公报（`es`、`zh`）。
- **NV（clark）**：语言协助、提前投票、投票中心三个链接；有投票箱；`id_rule_code` 记为 `signature_match`，因为县页面写明签到时比对签名，只建议带照片证件；官方语言 `es`、`tl`（县页面）。
- **MD**：两个县都是 `no_id_most_voters`；Montgomery 的电话 240-777-8500，官方语言 `es`（州选举委员会常见问题页）。
- **HI（三个县）**：`check_registration` 指向州选举办公室的县选举处名录页，理由见第 3 节。
- **CA**：Contra Costa 补了四个链接，官方语言取县页面列出的语言：材料用西班牙语和中文，投票站另有印地语、韩语、老挝语、尼泊尔语、旁遮普语、他加禄语、泰米尔语、泰卢固语、越南语的辅助材料。Fresno 补了电话（559-600-8683，县选举页面，经 WebFetch 读取）、提前投票和投票中心链接，官方语言取州务卿表格中该县的 Section 203 和 §14201 语言。Solano 补了邮寄和语言链接，官方语言 `es`、`tl`、`vi`、`zh`，县页面和州务卿表格一致。Orange、Sacramento（电话 +1-916-875-6451）、San Diego、San Francisco、San Joaquin 各补了缺的一两项。

### 职位事实（第 3 步）

- `term_years`：GA 4（州宪法第六条第八节第一款），TX Fort Bend 4（得州宪法第五条第 21 节），加州三个普通法县 Contra Costa、San Joaquin、Solano 各 4。
- `primary_access`：GA `open`（Gwinnett 县页面），MA `semi_closed`（州务卿初选页面：未登记党派者可以任选一党，已登记者只能投本党），NV `closed`（NRS 293.257(3)），TX 两县 `open`（Election Code §162.003：在初选中投票即成为该党成员）。
- `incumbent.how`：Gwinnett `elected`（县检察官页面写明她是第一位当选的女性和非裔检察官）。
- `term_limit_code` 记为 `none` 的 12 个选区，分两种情况：
  - **官方来源明说没有限制**：加州三个普通法县。州立法分析办公室 2013 年的提案分析写明州法规定这些职位任期四年，且不限连任次数；特许县（charter county）可以另定，所以这条只用于普通法县。
  - **读了设立职位、规定任期的条文全文，其中没有任期限制（这是对条文的解读）**：GA Gwinnett（州宪法第六条第八节第一款全文）；弗吉尼亚四个选区（州宪法第七条第 4 节、Code §15.2-1626；四个县都不是特许县）；纽约四个区（County Law §926、州宪法第十三条第 13 节；纽约市宪章的任期限制只适用于市级民选官员，地区检察官是县级职位，没有引用宪章）；MA Middlesex（M.G.L. c. 12 §12；地区检察官由州法设立，按选区而非县政府设置，不涉及县宪章）。

### 州表（第 4 步）

11 个州的 17 个字段全部补上：CA `term_years`；GA `term_years`、`primary_access`、两个链接；HI `check_registration`；MA `primary_access`；NV `primary_access` 和三个链接；TX `term_years`、`partisan`、`election_system`（`partisan_primary_general`，Election Code §172.001）、`primary_access`；VA 和 WA 的 `polling_place_lookup`。TX 州级 `term_years` 按州内最常见的 District Attorney 取值，宪法第五条第 21 节写明四年。

### 历史缺口（第 5 步）

只补了马里兰两县 2026 年民主党初选的日期：2026-06-23，来自州选举委员会的 2026 年选举日历 PDF。

## 5. 仍未核实的字段和原因

**投票文件（38 个）**

- 纽约四个区的 `drop_boxes` 和 `same_day_registration`：官方页面没有明说。纽约的邮寄选票可以交到选举委员会办公室或投票站，页面没有提到投票箱；登记截止日（10 月 23 日）与提前投票首日相同，页面没有说明当天能否登记并投票。四个区的 `language_assistance` 也缺，因为 vote.nyc 原来的语言页面已经 404。
- `ny-richmond` 的官方语言：联邦公报没有列 Richmond，纽约市选举委员会的年报只给全市语言清单。
- `va-arlington` 的官方语言：州选举部的语言要求表没有列 Arlington，县网站只有机器翻译。没有把空列表写成 verified。
- `va-prince-william` 的网址和电话：县网站拒绝所有访问方式，第 3 节列出了试过的地址。
- TX：两县的 `drop_boxes`（VoteTexas 没有明说）、`language_assistance`；Collin 的官方语言（联邦公报没有列 Collin，县页面也没写）；Fort Bend 的提前投票链接（县页面只有按场次的页面）。
- 其余：MN 的查询登记、结果链接和投票箱；MA 和 MD Howard 的官方语言及语言协助；夏威夷三县、King、Santa Clara、Fresno 的语言协助链接（这些机构没有单独的语言协助页面）；Solano 的提前投票链接；Gwinnett 的 `online_registration`（县页面只说明纸质表格）。

**elections 文件**

- 加州九个特许县（Alameda、Fresno、Los Angeles、Orange、Sacramento、San Diego、San Francisco、San Mateo、Santa Clara）的 `term_years` 和 `term_limit_code`：州法只为普通法县定了任期，特许县要读各自的县宪章，本轮没有做。San Francisco 的 `election_system` 和 `primary_access` 同样要读市县宪章，amlegal 对 curl 返回 403。
- `incumbent.since`：县检察官页面大多不写就任日期，没有按“选举后一月第一个星期一”之类的法条推算。
- `incumbent.how`：Kings、Middlesex、Ramsey、Collin、Fort Bend、San Diego 仍缺。Middlesex 的 Ryan 和 San Diego 的 Stephan 是先被任命、后当选，只有新闻来源。
- `term_limit_code` 的其余空缺：MD 两县（State's Attorney 由州宪法设立，但这两个县都是特许县，没有读县宪章），MN Ramsey（Ramsey 有县宪章，没有读），NV、TX、WA King、夏威夷两县。
- `cycle`：除了已核实的，其余仍是按任期推算的年份。纽约 2027 年的日期虽然已经公布，但没有官方页面写明地区检察官在 2027 年改选，所以 `ny-queens` 和 `ny-richmond` 的 `cycle` 仍是 unverified。
- 历史：Kauai 特别选举、Arlington 2023 年大选、San Diego 2022 年和 Collin 2022 年的个别票数，以及 Fort Bend 2026 年的认证复核和 Santa Clara 2026 年初选的复核，本轮都没有做，预算用在了前四步。

## 6. 就任后要更新的选区

2026 年 11 月有选举的选区（wa-king、tx-collin、tx-fort-bend、mn-ramsey、nv-clark、ma-middlesex、md-montgomery、md-howard），当选者都是现任，`incumbent.name` 不用改。新任期从 2027 年 1 月开始，月度流水线届时只需确认这些人已经宣誓就任。另外：

- Howard 2026 年的结果写作 “Rich Gibson”，`incumbent.name` 写作 “Richard H. Gibson, Jr.”，指的是同一人。
- Santa Clara 的 Rosen 和 Alameda 的 Jones Dickson 也在 2026 年当选，同样是现任。

## 7. 需要 lead 或所有者决定的问题

1. **联邦公报只是下限。** Kings、New York、Fort Bend、Ramsey 的 `official_languages` 来自 2021 年 Section 203 认定，是法定最低要求。选举机构实际提供的语言可能更多（例如纽约市选举委员会 2025 年年报把英语、西班牙语、中文、韩语、孟加拉语都列为全市宣传的必需语言；Ramsey 的常见问题说有口译员用选民的语言协助，但没有列出语言）。页面上展示这类清单时，是否注明“依联邦法规至少提供”？2026 年新认定刊出后要复核。
2. **加州 §14201 语言。** Fresno 和 Contra Costa 的清单包括只在部分投票站张贴辅助选票的语言。这样做与 Alameda、San Joaquin 等已核实文件一致，但两种服务的范围不同。是否在页面上区分？
3. **Nevada 证件规则。** Clark 县页面写的是签名比对，因此记为 `signature_match`。内华达选民证件宪法修正案（2024 年第 7 号问题）如果在 2026 年第二次通过，规则会改，需要有人确认修正案的结果和生效日期。
4. **纽约提前投票日期**取自“交回邮寄选票”的段落，见第 2 节。政治日历公布后应当复核，或者等日历公布再用。
5. **得州网上登记**记为 false，但驾照换发时可以网上登记。是否在 `methods` 之外加注？
6. **夏威夷 `check_registration`** 指向县选举处名录，而不是查询工具，因为州里没有查询工具。如果页面把这个链接标成“查询登记”，可能让读者以为能在线查询，需要 lead 决定是否改用其他标签或留空。

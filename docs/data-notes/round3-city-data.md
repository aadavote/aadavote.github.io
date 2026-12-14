# 第三轮城市数据（r3-city-data）

研究日期：2026-12-14。依据是 `docs/plan-round3.md` 第 2.8、3.1 节。本包为 `data/jurisdictions.json` 里的五个城市各写了 `elections`、`voting`、`candidates` 三个文件，共 15 个。四个完整档城市是 Los Angeles、San Diego、Seattle、Long Beach，Redondo Beach 是基础档（`"coverage": "basic"`），达到了最低内容。没有写候选人证据或分数。

实际抓取 40 次（上限 70），没有失败的请求。分城市：Los Angeles 11 次（上限 12），Long Beach 6 次，San Diego 7 次，Seattle 11 次，Redondo Beach 5 次（上限 6）。逐条记录见第 7 节。来源对象凡是本轮读过的，`retrieved` 都是 2026-12-14；从县级文件照抄的来源保留原来的 2026-12-13；从 `round3-city-screen.md` 引用而没有重抓的来源（`ca-rb-ca-about`）保留那边的 2026-12-14。

## 1. Los Angeles（`ca-los-angeles-city`，City Attorney，完整档）

**写了什么，依据是什么**

- 2026 年选举：6 月 2 日初选，四名候选人，Marissa Roy 320,771 票、John McKinney 212,754 票、现任 Hydee Feldstein Soto 133,799 票、Aida Ashouri 76,546 票，无人过半；11 月 3 日大选，Roy 713,139 票，McKinney 327,065 票。两场的票数、选民登记数和投票人数都取自县选举局（LA County RR/CC）的 Final Official Statement of Votes Cast by District（`la-2026p-svc`、`la-2026g-svc`）。大选那份按国会选区分列，我把各区合计与县结果页的文字版逐一相加核对，Roy 和 McKinney 的总数完全一致；全市合计取自同一份文件里 Board of Equalization 一节（全市只在第 3 区，所以这一行就是全市总数）。`total_votes` 两场都没有印出，写未核实。
- 任期和任期起始：市书记官的 2026 年候选人须知（`la-clerk-2026-info`）写明 City Attorney 任期 4 年，"commencing December 14, 2026 [Charter Section 205]"，最多两届。lead 记忆的"12 月第二个星期一，即 2026-12-14"与此一致。
- 现任者：起始日 2026-12-14 就是研究当天，按方案第 3.1 节最后一条，不写 `incumbent_elect`，直接把 `incumbent` 改为 Marissa Roy，`since` 为 2026-12-14（引用书记官须知），`how` 为 elected（引用大选认证结果）。
- `partisan` 和 `primary_access`：引用加州宪法第 II 条第 6 节（"city offices ... shall be nonpartisan"），来源对象从 `ca-los-angeles` 的文件照抄，`retrieved` 为 2026-12-13。
- `next_election`：按 4 年任期推出 2030 年，`unverified`，初选和大选两场日期都留空，大选标 `conditional`。
- `voting`：须知封面写明选举 "Conducted by the County of Los Angeles"，并说明市里只办理候选人登记和请愿书。据此照抄 `ca-los-angeles` 的 `voting` 文件，`election_office.url` 的来源加上这份须知；另加 `links.city_clerk`，指向市书记官的 Municipal Elections 页面（`la-clerk-me`）。
- `candidates`：2030 周期，`none_yet` 骨架。

**留给 lead 判断**

1. `election_system` 写了未核实。宪章原文在 amlegal 上（筛选包两次 403，本包没有再试），书记官的两个页面都没有写明"初选过半即当选"的规则。书记官页面显示 2026 年初选有 8 个议员席位，大选只剩 2 个，说明有的职位在初选就已决出，但 Controller 那一场只有两名候选人，不能据此推出"过半"这个门槛，所以没有标 `verified`。`history` 里初选的 `system` 照县文件的写法填了 `majority`，这一项不是 SV，但含有同样的判断。
2. `partisan` 和 `primary_access` 的来源是州宪法，不是方案第 2.8 节说的市宪章或市政法规。Long Beach 和 San Diego 也这样处理。如果 lead 坚持只用市一级法规，这两项要改回未核实。
3. 认证结果把现任者印作 "HYDEE F SOTO"。`history` 里按她办公室页面和书记官须知的写法写作 "Hydee Feldstein Soto"。
4. 筛选包请本包核实 2026 年是否有拆分 City Attorney 办公室的宪章修正。11 月 3 日选票上的八项市政提案（EE、FD、LA、PL、PRK、PRT、SC、TE），标题都没有提到 City Attorney；EE 的标题末尾有 "make other changes regarding ethics, elections and governance"，从标题排除不了。6 月初选的提案没有查。
5. `since` 是按宪章条文写出的日期，没有核实 Roy 是否已在当天宣誓。

## 2. Long Beach（`ca-long-beach-city`，City Prosecutor，完整档）

**写了什么，依据是什么**

- 2026 年没有选举。市书记官的 2026 年候选人入门指南（`lb-gs-2026`）列出现任 City Prosecutor Doug Haubert，任期 "4 years, commencing Tuesday, December 15, 2026 (Charter Section 1901)"，与 lead 记忆的"12 月第三个星期二"一致。县选举局 2026 年 6 月初选的认证结果里有 Long Beach 的 Mayor、City Auditor 和五个议员席位，没有 City Prosecutor（也没有 City Attorney），与筛选包读到的决议文本（唯一提名人由市议会任命、初选取消）一致。
- 决议是否通过：没有找到通过后的决议或会议记录。市政府 2026-12-03 的新闻稿（`lb-pr-120326`）列出 12 月 15 日就职的九名官员，其中有 "Doug Haubert, City Prosecutor"。这足以确认他续任。当选人与现任者是同一人，所以不写 `incumbent_elect`。
- `history`：往前找到 2022 年 6 月 7 日初选，Haubert 39,812 票、George Moyer 15,953 票、Nick Liddi III 14,923 票，取自县选举局 Final Official Statement of Votes Cast（`la-2022p-svc`），全市登记 273,598 人、投票 80,322 人。Haubert 得到候选人总票数的 56.3%，在初选当选，`decided_office` 为 `true`。
- 办公室事实：任期 4 年取自入门指南。`election_system` 标为 `nonpartisan_majority_primary` 并 `verified`，依据是入门指南的 "Primary and General (run-off) municipal elections"（宪章第 1901 条）和新闻稿 "every municipal office up for election decided in the primary without the need for a November runoff"。任期限制没有查到，写未核实。
- `next_election`：2030 年，按任期推出，`unverified`。
- `voting`：照抄 `ca-los-angeles`；`election_office.url` 加引县的 2026 年初选认证结果，作为县选举局办理 Long Beach 市选举的依据。`links.city_clerk` 是入门指南印出的书记官网址。
- `candidates`：2030 周期，`none_yet`。

**留给 lead 判断**

1. `election_system` 的依据是"run-off"一词和新闻稿，不是写明"过半当选"的条文。如果 lead 认为不够，改回未核实。
2. 入门指南第一句写 "The City of Long Beach conducts elections every two years"，字面上像是市里自己办理。本包的判断依据是县的认证结果收录了 Long Beach 的各场选举，所以照抄县的投票方式。
3. 2022 年那一场把 Haubert 标为 `incumbent: true`。依据是一次搜索的摘要（Ballotpedia 说他 2022 年连任，市书记官 2014 年的官方结果文件标题显示他 2014 年参选），本包没有读到官方页面直接写明。
4. 12 月 15 日起，Haubert 的新任期来自市议会依市政法规第 1.15.150 条的任命（"as if elected"）。`incumbent.how` 现在写 elected，指的是 2022 年那次当选；新任期开始后是否要改为 appointed 或 other，请 lead 定。
5. `since`（他首次就任的日期）没有官方来源，写未核实。

## 3. San Diego（`ca-san-diego-city`，City Attorney，完整档）

**写了什么，依据是什么**

- 重读了 2025 年版市宪章（筛选包的 `ca-sd-charter-2025`，同一网址）。第 40 条：任期 4 年，自选举后 12 月 10 日上午 10 点起（遇周末或假日顺延），连续任职不超过两届。第 10 条：自 1984 年起每四年选举 Mayor 和 City Attorney，初选与州初选同日，大选与州大选同日；初选得票前两名是大选的唯一候选人，只有一名合格候选人时在初选后宣布当选。
- 据此：`term_years` 4，`term_limit_code` two_terms，`election_system` top_two_primary，均引用宪章。`next_election.cycle` 2028 标 `verified`，因为宪章第 10 条写明"1984 年起每四年"。2028 年初选和大选两场列出，日期留空。`partisan` 和 `primary_access` 引用州宪法和市书记官 2026 年候选人手册（手册写明 "Offices shall be nonpartisan. State Constitution, Article 2, §6"）。
- 现任者：市检察官办公室 About 页面（`sd-ca-about`）写 Heather Ferbert "was elected to office in 2024"。`since` 写 2024-12-10，按宪章第 40 条的规则得出（那天是星期二），并引用 2024 年大选认证结果。
- `history`：2024 年 3 月 5 日初选，Ferbert 122,894 票、Brian Maienschein 108,264 票，合计 231,158；11 月 5 日大选，Ferbert 282,912 票、Maienschein 214,872 票，合计 497,784。两份都是县选举处的 Official Results（`sd-2024p`、`sd-2024g`）。这两份只印出全县的登记数和投票数，城市一级没有，`ballots_cast` 和 `registered_voters` 写未核实。
- `voting`：候选人手册的日程写 "Registrar must complete final election results"，县选举处的认证结果收录了市检察官这一场，据此照抄 `ca-san-diego` 的 `voting` 文件，`links.city_clerk` 为手册印出的书记官网址。
- `candidates`：2028 周期，`none_yet`。

**留给 lead 判断**

1. `since` 是按宪章规则写出的日期，没有找到宣誓就任的官方记录。方案第 3.1 节允许对 `takes_office` 这样做，本包把同样的理由用在了 `incumbent.since` 上。
2. 两名候选人在 2024 年都标为非现任。About 页面写 Ferbert 当选前是 Chief Deputy City Attorney，可以支持她不是现任；Maienschein 不是现任这一点没有单独的官方来源。
3. 候选人手册没有直接写"由县选举处办理"这几个字，确认依据是手册的日程加上县的认证结果。

## 4. Seattle（`wa-seattle-city`，City Attorney，完整档）

**写了什么，依据是什么**

- 市书记官的任期表（重抓了筛选包的 `wa-sea-clerk-terms`）：City Attorney Erika Evans，"Elected 11/2025"，"Term length: 4 years"，"Term Expires: 12/2029"。
- `history`：King County Elections 的 Official Final Election Results。2025 年 8 月 5 日初选（`king-2025p`）：Evans 106,254 票，现任 Ann Davison 63,587 票，Rory O'Sullivan 10,973 票，Nathan Rouse 9,073 票。11 月 4 日大选（`king-2025g`）：Evans 178,470 票，Davison 87,886 票，全市投票 280,375 人，登记 505,393 人。两场都另有写入票（417 和 422 票），按其他文件的做法没有列为候选人，`total_votes` 写未核实。
- 办公室事实：`partisan` false 和 `primary_access` nonpartisan 引用 RCW 29A.52.231（全部市级民选职位为非党派）；`election_system` top_two_primary 引用 RCW 29A.36.170（举行过初选的职位，大选只列前两名，过半提前当选只适用于法官和州教育总监）和 RCW 29A.52.210、29A.52.220（市级初选为非党派；候选人不超过两人时不办初选）。`term_years` 4 引用书记官任期表。任期限制写未核实。
- `next_election`：书记官任期表写任期到 2029 年 12 月，据此写 2029 年，`unverified`；初选标 `conditional`（RCW 29A.52.220）。
- `voting`：King County Elections 的认证结果收录了 City of Seattle 的各场选举，照抄 `wa-king` 的 `voting` 文件，`election_office.url` 加引 2025 年大选结果。
- `candidates`：2029 周期，`none_yet`。

**留给 lead 判断**

1. `term_years` 的来源是书记官的任期表，不是宪章条文。西雅图宪章在 municode 上，没有找到 seattle.gov 上的宪章文本。办公室的其他三项事实来自州法，不是市一级法规，与 Los Angeles 第 2 点是同一个问题。
2. 初选结果 PDF 里，City Attorney 一场排在新的一页开头，这一页没有重复印出 "City of Seattle" 的投票人数；本包用的是上一页 City of Seattle（Mayor 那一场之前）的 198,071 和 501,438。City Attorney 和 Mayor 都是全市选举，两者应当相同，但原文没有直接印在这一场下面。
3. Davison 在两场里标为现任。依据是执行者对她 2025 年在任的一般了解，本包没有读到写明这一点的官方页面。
4. 西雅图市书记官没有面向选民的选举页面（只找到员工选举页面），所以没有加 `links.city_clerk`。
5. Evans 的就任日期没有找到，`since` 写未核实。

## 5. Redondo Beach（`ca-redondo-beach-city`，City Attorney，基础档）

**写了什么，依据是什么**

- 最低内容三项都满足：现任者 Joy Ford 来自市检察官页面（筛选包的 `ca-rb-ca-about`，没有重抓）；`history` 有 2025 年 3 月的一场；选举机构网址已读取。
- `history`：市书记官签署的 Certificate of Canvass（`rb-cert-2025`，扫描件，渲染成图片后读取）。City Attorney 一场用排序复选制（RCV），第一轮即过半：Joy Ford 8,226 票（76.67%），Steve Colin 2,503 票，合计 10,729。全市投票 11,244 人，登记 49,491 人。`system` 为 rcv，`rcv_final_round` 为 `true`（第一轮就是最后一轮）。
- 选举日期写 2025-03-04，引用市书记官的 2025 年选举页面（`rb-2025`）和市检察官页面。认证文件本身把日期印成 "March 5, 2025"，书记官签名旁的日期印成 "3/18/2023"，两处都像是笔误。
- 由谁办理：认证文件是市书记官自己的点票证明，县选举局的历史结果列表里也没有这场选举，所以 Redondo Beach 的三月市选举由市书记官办理，不是县。`election_office` 写市书记官，网址是书记官的 Elections 页面（`rb-elections`），电话取自 2025 年选举页面。县 `voting` 文件里只照抄了不受办理机构影响的四项：登记链接（选民登记仍在县里）、查询登记、网上登记、证件规则。邮寄、投票站、投递箱、语言等写未核实。`links.results` 是 Elections 页面上 "Current Election Results and Archives" 的链接。
- 办公室事实：方案要求基础档只在读过的宪章页面写明时才填，本包没有读到宪章，五项全部未核实。
- `next_election`：2025 年选举页面写这一任期到 2029-03-31 届满，但没有写下次选举的年份，按基础档规则 `cycle` 写 `null`，`candidates` 的 `cycle` 也是 `null`。

**留给 lead 判断**

1. 认证文件上的两处日期笔误，以及据此取 3 月 4 日的做法。
2. `voting` 没有照抄县的投票方式，理由见上。方案第 2.8 节默认城市选举由县办理，这个城市是例外。

## 6. 共同问题

1. **`links.city_clerk` 不会显示。** 方案第 2.8 节要求在 `voting` 里加上市书记官的选举页面链接。现有的 `voting` 格式没有对应的键，本包用了额外的键 `links.city_clerk`（校验器接受额外的链接键），但模板只渲染固定的七种链接，所以这个链接目前在页面上看不到。要显示需要 `r3-site` 或 lead 加模板和译文，本包没有改。
2. **城市选举年份。** 三个完整档城市的 `next_election.cycle`（Los Angeles 2030、Long Beach 2030、Seattle 2029）都是按任期推出的，标未核实；只有 San Diego 的 2028 有宪章条文为据。
3. **候任记录。** 五个城市都没有写 `incumbent_elect`：Los Angeles 的新任期当天开始，已直接改 `incumbent`；Long Beach 续任的是同一人；其余三个城市 2026 年没有选举。

## 7. 抓取记录（40 次）

| # | 城市 | 方式 | 地址或查询 | 结果 |
|---|---|---|---|---|
| 1 | LA | 搜索 | LA City Attorney 2026 年大选认证结果 | 得到 LAist 等链接，没有官方结果 |
| 2 | LA | 搜索 | 市书记官 Council File 26-1100 与 2026 年大选 | 得到候选人须知和书记官页面链接 |
| 3 | LA | curl | cityclerk.lacity.org，2026 年候选人须知 PDF | 成功 |
| 4 | LA | 搜索 | lavote.gov 2026 年 11 月认证结果 | 只有新闻，没有官方结果 |
| 5 | LA | curl | lavote.gov 结果索引页（项目数据里已有的地址） | 成功，得到 4348 号选举的链接 |
| 6 | LA | curl | results.lavote.gov/text-results/4348 | 成功（文字版结果） |
| 7 | LA | curl | lavote.gov Certifying Results 页面 | 成功，但没有具体认证日期，未使用 |
| 8 | LA | curl | lavote.gov Past Election Results 页面 | 成功，得到各场 Final SVC 的链接 |
| 9 | LA | curl | 4348 号 Final SVC by District PDF | 成功 |
| 10 | LA | curl | 4338 号 Final SVC by District PDF | 成功 |
| 11 | LA | curl | clerk.lacity.gov Municipal Elections 页面 | 成功 |
| 12 | LB | 搜索 | Haubert 历次选举结果 | 得到 2022 年有竞争的线索 |
| 13 | LB | curl | 4269 号（2022 年 6 月）Final SVC by District PDF（第 8 次取到的页面上的链接） | 成功 |
| 14 | LB | 搜索 | City Prosecutor 任命决议是否通过 | 得到就职新闻稿链接 |
| 15 | LB | curl | longbeach.gov，2026-12-03 就职新闻稿 | 成功 |
| 16 | LB | 搜索 | 书记官 2026 年候选人手册 | 得到入门指南链接 |
| 17 | LB | curl | longbeach.gov，2026 年入门指南 PDF | 成功 |
| 18 | SD | curl | sandiego.gov，2025 年版市宪章 PDF（筛选包记录的地址） | 成功 |
| 19 | SD | curl | sdvote.com Past Election Info 页面（项目数据里已有的地址） | 成功 |
| 20 | SD | curl | sdvote.com，2024 年 3 月 Official Results PDF | 成功 |
| 21 | SD | curl | sdvote.com，2024 年 11 月结果 PDF | 成功 |
| 22 | SD | curl | sandiego.gov，2026 年候选人手册 PDF（第 16 次搜索结果里的地址） | 成功 |
| 23 | SD | 搜索 | Heather Ferbert 就任（限 sandiego.gov） | 得到 About 页面链接 |
| 24 | SD | curl | sandiego.gov/city-attorney/about | 成功 |
| 25 | SEA | 搜索 | 西雅图宪章 City Attorney 条文 | 没有宪章文本 |
| 26 | SEA | curl | seattle.gov，书记官任期表（筛选包记录的地址） | 成功 |
| 27 | SEA | curl | King County 结果索引页（项目数据里已有的地址） | 成功 |
| 28 | SEA | curl | King County 2025 年结果页 | 成功 |
| 29 | SEA | curl | King County 2025 年 11 月大选页 | 成功 |
| 30 | SEA | curl | 2025 年 11 月 Official Final 结果 PDF | 成功 |
| 31 | SEA | curl | King County 2025 年 8 月初选页 | 成功 |
| 32 | SEA | curl | 2025 年 8 月 Official Final 结果 PDF | 成功 |
| 33 | SEA | 搜索 | RCW 29A.52.231、29A.52.220（限州议会网站） | 得到第 29A.52 章全文链接 |
| 34 | SEA | curl | app.leg.wa.gov，第 29A.52 章全文 | 成功 |
| 35 | SEA | curl | app.leg.wa.gov，RCW 29A.36.170（第 34 次页面上的链接） | 成功 |
| 36 | RB | 搜索 | Redondo Beach 2025 年 3 月认证结果（限 redondo.org） | 得到书记官选举页面链接 |
| 37 | RB | curl | redondo.org，Election Night & Results 页面 | 成功，页面已改为 2027 年，含 2025 年认证结果的存档链接 |
| 38 | RB | curl | redondo.org，2025 年 3 月选举页面 | 成功 |
| 39 | RB | curl | redondo.org，2025 年 3 月 Certified Results PDF | 成功（扫描件） |
| 40 | RB | curl | redondo.org，书记官 Elections 页面 | 成功 |

全部请求都用 `curl`，没有用到 WebFetch，也没有用浏览器。读取的页面里没有出现针对执行者的指示。

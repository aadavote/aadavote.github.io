# r2-fix-history 研究记录（2026-12-13）

本记录对应修复包 `r2-fix-history`：补查 10 个基础档选区的 `history`，并把得州三个选区的票数换成认证结果。所有新增数字都取自县或州选举机构的页面或文件，检索日期为 2026-12-13。

## 一、规则和约定

- 无竞争的判定沿用 `docs/plan.md` 第 5.4 节：选票上只有一位候选人，写入票合计低于 5% 时仍算无竞争。
- 党内初选决定提名，不产生当选人。大选无竞争而当选人所在政党的初选有竞争时，初选记 `decided_office: false`，大选记 `true`。这与 `build/lib/votes.mjs` 里 `finalWinner` 的取法一致（取最晚一场 `decided_office` 为真的场次）。
- 无党派多数制初选（俄勒冈）过半即定，记 `decided_office: true`。
- 无竞争场次的 `total_votes` 填该候选人得票，页面上印有总数的则用印出的总数。
- 抓取次数：同一页面反复解析的不重复计数，按不同页面或文件计，全包约 55 次。Dallas、Williamson、DeKalb、Will 四个选区的取页超过了每区 6 次的上限，原因是县网站挡住 curl，要用内置浏览器逐页读取目录，再取文件。这一点请 lead 知悉。已关闭自己开的标签页。

## 二、逐个选区

### tx-dallas

- 查了：2026 年 3 月 3 日民主党初选、2026 年 11 月大选。
- 补了：`tx-dallas-2026-primary-dem`。Amber Givens 134,615 票（53.83%），John Creuzot（现任者）115,482 票，总数 250,097。来源是县选举部的 “Democratic Party Unofficial Final Summary Results Report”（文件日期 3 月 12 日）。这场初选决定了职位，Givens 随后在大选无对手当选。构建出的 `en/j/tx-dallas` 页面不再显示 “No contested election”。
- 任务二（票数来源）：县选举部在 11 月大选页面上列出的最终文件是 “Unofficial Final Summary Results Report” 和日期为 11 月 20 日的 “Final Election Reconciliation”（对账表，不含各候选人得票）。页面上没有 canvass 文件，所以大选的 Givens 593,230 票和总数 621,297 沿用 “Unofficial Final”，没有改动。Clarity 选举夜页面停在 733/914 个选区，不能用。三月初选同样只有 “Unofficial Final” 一档，初选的最终认证由党组织负责，县页面没有另行发布。
- 未补：2022 年及更早的场次。已有一场决定职位的有竞争场次，不再回溯。

### tx-williamson

- 查了：县的 Results Archive 页面，以及 apps.wilco.org 上标为 “Final Official Results” 的 2024 年 3 月初选、2020 年 3 月初选、2020 年 11 月大选、2016 年 3 月初选、2016 年 11 月大选。
- 补了：2024 年共和党初选（Dick 37,459，无竞争）、2020 年初选（38,710，无竞争）、2020 年大选（164,221，无竞争）、2016 年共和党初选、2016 年大选（123,752，无竞争）。2016 年 3 月 1 日初选有竞争：Shawn Dick 30,846 票对 Jana Duty 24,310 票，总数 55,156，Dick 获提名并在大选无对手当选。
- `incumbent` 标记：Duty 标为现任者。结果页面没有写明，依据是她当时担任 DA 的公开事实，未在官方页面核对，请 lead 知悉。
- 任务二：2024 年大选的 169,877 票来自 livevoterturnout 的结果页，页眉写 “Offical Election Results”，标题仍是 “Election Night Results”。县页面同一行另有 “Election Reconciliation - Official Totals”，那是对账表，没有候选人票数。没有找到载有 DA 票数的 canvass 文件，数字未改，来源也未改。

### tx-denton

- 任务二：2026 年大选来源是 Clarity 页面，现在页眉写 “2026 GENERAL ELECTION Official Results”，最后更新 2026-12-07，Paul Johnson 217,473 票，与现有数字相同。只更新了来源标题，说明这是官方结果。县网站的结果页面（votedenton.gov）没有单独的 canvass 文件链接。
- 未做：没有补 2026 年初选（不在本包的选区清单内）。

### wa-snohomish

- 查了：2022 年 8 月 2 日 top-two 初选、2022 年 11 月大选（华盛顿州务卿结果站上的县页面，初选 8 月 16 日认证，大选 11 月 29 日认证）。
- 补了：2022 年大选 Jason Cummings 177,367 票，Brett Rogers 135,338 票，总数 313,001；2022 年初选 Cummings 107,161 票，Rogers 79,194 票，总数 186,515。两人当时都不是现任者（页面未写，依据是新闻报道称其为空缺席位，`incumbent` 均填 false）。

### or-washington

- 查了：县选举部档案页，2022 年 5 月 17 日初选的 “Accumulative Summary”（官方结果，2022-06-13 打印）。
- 补了：`or-washington-2022-primary`。Kevin Barton（现任者）66,660 票（54.65%），Brian Decker 54,957 票，写入票 356，总数 121,973，投票人数 141,228，登记选民 382,707。过半即当选，记 `decided_office: true`。这份文件是扫描件，数字是人工读图。

### il-dupage

- 查了：DuPage 县选举委员会的 Clarity 结果站（dupageresults.gov）上 2024 年、2020 年、2016 年三次 3 月初选；已有的 2024、2020 年大选 canvass。
- 补了：三次共和党初选，Berlin 45,230（2024）、38,173（2020）、113,233（2016），均无对手，民主党一侧都是 “No Candidate”。
- 没有补 2016 年大选：Clarity 上对应页面的日期字段异常（显示 2017-10-12），无法确认日期。2012 年的官方结果在县网站和搜索中都没有找到。
- 结论：2024、2020、2016 三个周期确实无竞争，2012 年未取得来源。页面仍显示 “No contested election”。

### il-will

- 查了：县书记官网站的 Past Elections 页面和 canvass book：2024 年 3 月民主党初选、2020 年大选、2016 年 3 月民主党初选、2016 年大选。
- 补了：Glasgow 31,054（2024 初选）、265,676（2020 大选）、77,531（2016 初选）、240,362（2016 大选），均无对手。2020 和 2016 的 canvass book 是扫描件，数字取自文字层，并用各栏相加核对过。
- 没有补：2020 年 3 月初选的 canvass book 文字层无法读出 DA 一栏；2012 年没有查。
- 结论：2024、2020、2016 三个周期未见竞争，页面仍显示 “No contested election”。

### ga-dekalb

- 查了：县选举办公室网站提供的 2016、2020 年结果压缩包（里面是县的 “Official and Complete” 汇总报告）。佐治亚州务卿网站对自动请求返回 Cloudflare 验证页，没有绕过。
- 补了：2016 年 5 月 24 日民主党初选有竞争：Sherry Boston 33,700 票（62.00%），现任者 Robert D. James 20,654 票（38.00%），总数 54,354。2016 年大选 Boston 267,824 票（写入票 2,110，总数 269,934），2020 年大选 Boston 323,863 票（报告另列未解析写入票 2,186）。
- 未补：2020 年 6 月初选。报告页眉印的日期是原定的 5 月 19 日，Boston 无对手（144,484 票），日期与实际投票日不符，故未记入。

### ga-forsyth

- 查了：县选举办公室的结果页，2020 年 6 月 9 日和 2016 年 5 月 24 日共和党初选的 “Official and Complete” 汇总报告。2020 年报告页眉印的也是原定的 5 月 19 日，日期取自县页面上的 6 月 9 日条目。
- 补了：Penny A. Penn（现任者）28,745 票（2020）和 15,254 票（2016），均无对手。
- 未补：2020 和 2016 年大选。县页面只给了 results.sos.ga.gov 的动态页面，没有静态汇总文件。2012 年未取得。
- 结论：能取得来源的周期都无竞争。页面仍显示 “No contested election”。

### ma-northwestern

- 查了：马萨诸塞州务卿 PD43+ 数据库中 Sullivan 的候选人页面，列出的全部 Northwestern 选举。
- 补了：2022、2018、2014 三个周期的民主党初选和大选，共 6 场，Sullivan 均无对手（2022 年大选 80,079 票，写入票 1,150，占 1.4%）。2010 年民主党初选有竞争（17,429 对 8,561），但已超出三个周期的回溯范围，没有记录。日期取自数据库页面的数据字段。
- 另：文件里的 `ma-p26`、`ma-g26` 两个来源是 Northern District 的页面，被 `office.partisan` 和 `office.election_system` 引用。我没有改，建议 lead 换成 Northwestern 的页面或州法条。

### md-frederick

- 2026 年大选的标记：官方页面 Charlie Smith 70,820 票（93.50%），“Other Write-Ins” 4,927 票（6.50%），总数 75,747。按第 5.4 节，写入票达到或超过 5% 不再算无竞争，所以保持 `uncontested: false`。选票上只有一位列名候选人，数据里没有列写入票这一项。
- 查了：2022、2018、2014 的州选举委员会存档页（County 11）。
- 补了：2022 年共和党初选（16,838）和大选（71,936，总数 75,256）；2018 年初选（13,443）和大选（74,596）；2014 年两党初选（Bean 10,418，Smith 15,311）和大选。2014 年 11 月 4 日大选有竞争：Charlie Smith（共和党）47,918 票，Teresa Rivera Bean（民主党）28,667 票，写入票 48。2014 年 Smith 不是现任者，前任是 Scott L. Rolle（州档案馆名单）。2022 年初选日期 7 月 19 日取自当年存档页。

## 三、任务三：佐治亚三个选区的投票方式来源

- **ga-forsyth**：全部换成县自己的四个页面（Absentee Voting by Mail、Advance Voting in Person、Election Day Voting、Register to Vote）。页面写明投票邮寄无需理由、选举日需要照片证件、注册须在选举前 30 天完成。
- **ga-dekalb**：`early_in_person`、`election_day_in_person`、`id_rule_code` 换成县的 How to Vote 页面，`same_day_registration` 换成 Register to Vote 页面（“register by the fifth Monday before Election Day”）。`mail` 仍引用 Gwinnett 页面，因为县页面没有明确写“无需理由”，州务卿页面被拦截，没有找到可替代的来源。
- **ga-fulton**：`early_in_person` 换成 Early Voting Locations，`election_day_in_person`、`id_rule_code` 换成 Voting FAQs，`same_day_registration` 换成 Voter Registration。`mail` 的情况与 DeKalb 相同，仍引用 Gwinnett。
- 三个文件的 `polling_place_lookup` 也改引县页面（页面都指向州的 My Voter Page）。`register` 链接没有动，仍是 `https://mvp.sos.ga.gov/s/olvr-home`。
- 没有填 `drop_boxes` 和 `online_registration`，两项原本是未核实，本包没有扩大范围。

## 四、遗留问题

- `ga-dekalb` 和 `ga-forsyth` 的 `data/elections` 文件里还留着 Gwinnett 的来源（`g24p`、`g24g`、`gw-voting`），没有被任何值引用。本包没有动它们，建议 lead 决定是否清理。
- `md-frederick` 2026 年大选 `uncontested: false` 但只列一位候选人，构建时是否会因缺少第二名而不计算“改变结果所需票数”，我没有逐页确认。
- Dallas 大选的 canvass、Williamson 2024 年大选的 canvass 都没有找到，来源保持原状。

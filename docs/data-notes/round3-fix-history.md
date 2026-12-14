# 第三轮修复：历史回溯（r3-fix-history）

取页日期均为 2026-12-14。抓取总数 18 次（wa-clark 5、il-champaign 5、pa-montgomery 4、nc-wake 2、tx-dallas 2），都在各自上限之内。

## 1. wa-clark（5 次）

- 2018 年大选：Tony Golik 133,503 票，无对手。来源是州务卿托管的县选举结果页（认证日期 2018-11-27，状态 FINAL）。写入票在该页上不计入，没有数字，所以 `total_votes` 写未核实。
- 2014 年大选：有竞争。Tony Golik（民主党）63,955 票，Josie Townsend（共和党）53,705 票，不含写入票的总票数 117,660，认证日期 2014-11-25，状态 FINAL。这是最近一场有竞争的场次，已写入历史，`total_votes` 记 117,660（页面标明不含写入票）。
- 2018 年的初选没有查。大选无对手，已足以让页面上“前三个周期没有有竞争的选举”改为有据可依的说法：现在历史里 2014 年有竞争，页面会按最近一场有竞争的场次算差距。
- 来源是 `results.vote.wa.gov` 上标题为 “Clark County Auditor | Elections” 的页面，不是 clark.wa.gov 上的 Final Report PDF。我没有在 clark.wa.gov 上找到 2018 和 2014 的 PDF，而州务卿托管的页面写明认证日期和 FINAL，所以采用。请 lead 知悉来源主机不同。
- `incumbent` 的标记：Golik 在 2014 年和 2018 年都写 `true`。2018 年的依据是他赢得了 2014 年的官方结果；2014 年的依据只有搜索结果里的 Columbian 报道（称他是在保卫四年前赢得的席位），不是官方来源。官方页面没有直接写在任与否。请 lead 抽查，必要时把 2014 年的这一项改掉。

## 2. il-champaign（5 次）

- 2016 年大选：有竞争。Julia R. Rietz（民主党）49,103，George Vargas（共和党）36,471，该职位总票数 85,574，投票 92,842，登记选民 134,352。来源是县书记官的 Summary Report（Official Results，运行日期 2016-11-22），主机是 `ccco-results.s3.us-east-2.amazonaws.com`，是搜索结果里出现的县结果主机，文件名沿用 2020 年那份的格式。
- 2020 年大选：Rietz 76,331，无对手，投票 96,185（上一个包读过，这次沿用，没有重新打开）。该报告的登记选民栏为 0，不可用，没有写。`total_votes` 写未核实。
- 2024 年 3 月初选：一次搜索没有找到县书记官的文件，没有再猜地址，未核实。2012 年没有查。
- 记录的最近一场有竞争的场次是 2016 年；2024 和 2020 是无对手的大选。
- `incumbent` 的标记：Rietz 在 2016 和 2020 都写 `true`。2016 年的依据是 Illinois Public Media 的报道（称她是现任），不是官方来源；2020 年的依据是她赢得了 2016 年的官方结果。请 lead 抽查。
- 有一次请求花在重新读 2024 年的文件上，其实不必要，计入次数。

## 3. pa-montgomery（4 次），没有写文件

- 县选举机构：县网站现在是 `montgomerycountypa.gov`（`montcopa.org` 会跳转过去）。Voter Services 页面 `https://www.montgomerycountypa.gov/departments/voter-services` 已读，电话 610-278-3280，主任 Frank Dean，邮寄地址 P.O. Box 311, Norristown, PA 19404-0311。
- 地方检察官官方页面：搜索结果给出 `https://www.montgomerycountypa.gov/departments/district-attorney` 和 `.../about-our-office/leadership`，搜索摘要称页面列出 Kevin Steele 为 District Attorney，但我没有打开这两个页面，只看到搜索摘要。
- 没有写文件的原因：上一个包读过的 2023 年初选和大选 PDF 的具体网址没有记在笔记里，只有主机名 `webapp07.montcopa.org`。不能猜网址，4 次上限又已用完，所以历史场次拿不到可引用的来源，达不到“至少一场合格的历史场次”的最低内容。2019 年的文件也没有打开。
- 下次补做需要：找到 2023 年大选 PDF 的网址（约 1 次，搜索），打开地方检察官页面确认现任者（1 次），2019 年的官方文件（1 到 2 次）。数字已有：2023 年大选 Kevin R Steele 216,345 票，写入票 2,468，无对手。

## 4. nc-wake（2 次），文件未改

- 过去结果页已读，页面里有 2026-11 的 `20261103.Write-ins.pdf`，已打开。这份 “Write-in Summary Report (All Candidates)” 只有四类竞选：教育委员会（第 1、2、7、9 区）、Raleigh 市议会和市长、水土保持区监事、美国众议院第 2 区。没有 District Attorney 的章节。
- 解读：报告里没有 DA 一项，说明没有按候选人姓名记录的 DA 写入票，或者该职位的写入票没有列入此报告。我不能由此算出写入票占比，所以“低于 5%”没有直接证实，但没有任何证据表明标记有误。`uncontested: true` 保持不变。要直接证实，需要读 `261103.Canvass.pdf` 里 DA 一栏的 Write-In 行，这次没有次数了。

## 5. tx-dallas（2 次），文件未改

- 选举处首页和 2026 年大选的历史结果页（`.../election-results/historical/november-3-2026-general-and-joint-election/`）都已读（curl 加浏览器 User-Agent 可用）。页面上的文件有选举夜各时段的非官方汇总、Unofficial Final、以及 “Election-Reconciliation-Form-Official-11202026.pdf”（最终选举对账表），没有列出认证的 canvass（票数汇总）。对账表是核对选票数量的表，不是各竞选的认证结果，所以没有替换来源。
- Givens 593,230 票仍取自 Unofficial Final，`incumbent_elect` 没有动。

## 6. 给 lead 的事项

1. wa-clark 的来源主机是州务卿托管的页面，不是 clark.wa.gov。
2. 两处 `incumbent: true`（Golik 2014、Rietz 2016）依据新闻报道，请抽查。
3. pa-montgomery 需要下一轮再做，需求见第 3 节。
4. nc-wake 的写入票占比没有直接证实；tx-dallas 的认证 canvass 没有找到。

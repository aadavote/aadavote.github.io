# 第三轮修复记录：r3-fix-light-rest

取页日期均为 2026-12-14。本包负责 light pass 里一直没有开始的五个选区。五个里只完成了一个（ut-salt-lake），另外四个因为抓取上限没有写任何文件。抓取累计 25 次，上限 34 次（每个选区 6 次，UT 和 FL 各另给州级 2 次）。

## 1. 结果

| 选区 | 结果 | 原因 |
|---|---|---|
| ut-salt-lake | 完成（三个文件），基础档 | 2026 年大选有竞争，县书记官已认证 |
| ca-placer | 放弃，未写文件 | 2022 年无对手，往前找的 2018 年结果取不到（县选举网站 403） |
| ca-stanislaus | 放弃，未写文件 | 2022 年无对手，6 次用完时还没读 2018 年结果 |
| ca-kern | 放弃，未写文件 | 县选举网站 403，找不到 2022 年和 2018 年的官方数字 |
| fl-sixth-circuit | 放弃，未写文件 | 6 次抓取不够读两个县或州选举司的数字再往前回溯三个周期 |

## 2. ut-salt-lake

- **历史。** 2026-11-03 大选，Sim Gill 245,053 票（当选，现任者），Kent Davis 136,653 票，合计 381,706 票。数字取自县书记官的 2026 年大选认证文件（"Final Official Election Results"，报告时间 11/17/2026，文件末尾有 Section 6 县书记官证明，署名 Lannie K. Chapman）。两人的得票相加等于合计，不是我自行推出的第三个数。文件里没有政党标记，所以两人的 `party` 都写 null。这一场有竞争，不需要回溯。
- **现任者。** Sim Gill，来源是县地区检察官办公室的人物页，页面写明他在 2010 年 11 月当选。他连任，所以没有写 `incumbent_elect`。`since` 页面没有写，保持未核实；`how` 写 elected。
- **选举机构。** 县书记官选举处。电话 385-468-7400 取自县书记官的联系页面（Elections Division 一栏）。选举处网址 `https://www.saltlakecounty.gov/clerk/elections/` 是联系页面导航栏里的链接，我没有单独打开这个页面。结果页取的是搜索结果给出的 `prod.saltlakecounty.gov` 主机上的页面，写进数据的链接换成了同一路径的 `www` 主机，路径来自联系页面的导航，没有再取页。
- **投票规则。** 犹他州没有可抄的选区。登记和投票地点查询两条链接取自 `data/states.json` 里 UT 已核实的链接，来源对象照抄。邮寄、提前投票、投递箱、证件、网上登记、当日登记、官方语言都没有读到，写未核实。
- **未核实。** `term_years`、`partisan`、`election_system`、`primary_access`、`term_limit_code`、`since`、下一轮 `cycle`（没有条文或官方页面写明年份，没有按四年任期推算）、所有日期。
- **犹他州级抓取（2 次）。** 一次搜索加一次 curl，读了 Utah Code Title 20A 第 1 章（le.utah.gov）。其中只有"county offices 不包含 county attorney、district attorney 和法官"的定义，以及空缺补任的条文，没有写任期长度，也没有说明是否党派选举，所以没有可以回填 `states.json` 的事实。任期条文应在 Title 17，我没有读到。

## 3. 放弃的四个选区：已经读到的内容

下次补做时，这些内容可以直接用，能省下大部分抓取。

### ca-stanislaus（6 次）

- 县选举处官网首页 `https://stanvote.gov/`：选举处电话 (209) 525-5200（西班牙语 525-5230），地址 1021 I Street, Suite 101, Modesto。
- 官方民选官员名单 `https://stanvote.gov/pdf/elected-officials-list.pdf`（页面上写 Updated 12/11/26）：District Attorney 为 Jeff Laugero，选举年 2028（Primary），任期 4 年，到 1-8-29 届满。这是县的官方来源写明年份，`next_election.cycle` 可以写 2028 并标 verified，`term_years` 也可以写 4。
- 2022-06-07 初选的县认证结果 `https://stanvote.gov/pdf/past-results/06-07-2022-sov.pdf`（标注 Official Results）：Jeff Laugero 是唯一候选人，得票 60,541（投票中心 2,355，邮寄 58,186，与分区合计一致）。无对手。
- 缺的是回溯。按规则要往前看三个周期。`https://www.stanvote.gov/returns.shtm` 上有 2018、2014、2010 年的历史结果页链接，例如 `/past-results/06-05-2018-results.htm`、`/past-results/06-03-2014-results.htm`，我没有再取，因为 6 次已用完（搜索 2、curl 4）。补做大约需要 2 到 3 次抓取。

### ca-placer（5 次）

- 县选举处 PDF `https://placercountyelections.gov/Uploads/documents/06072022/06072022_TotalsbyDistrict.pdf`（2022-06-07 初选，分区得票报告）：Morgan Gire 是 District Attorney 唯一候选人，无对手。PDF 的表格排版错乱，得票数我没有读出可靠的一个数，所以不能直接写。
- 县选举处网站 `placercountyelections.gov/?p=1141`（2016 至 2018 年的结果列表）curl 和 WebFetch 各返回一次 403，按规则不再使用这个页面。2018 年的结果因此没有读到。
- 现任者官方页面和选举处电话没有取到。普通法县的判断（决定 2028 能不能写）也没有来源。
- 5 次中：搜索 2、curl 2、WebFetch 1。

### ca-kern（4 次）

- 两次搜索：第一次只有 Ballotpedia 和新闻，第二次限定县域名后找到县选举处的往年结果页 `https://www.kernvote.com/elections/other/past-election-results`，但这个主机对 curl 和 WebFetch 各返回一次 403，按规则停用。
- 搜索摘要称 2018 年 6 月初选 Zimmer 对 Spielman 有竞争，但数字只来自 Ballotpedia 和 Ballot Book，不能使用。2022 年的官方数字没有读到。
- 另一个县主机 `electionsapps.kerncounty.com` 出现在搜索结果里，但页面是候选人申报页，不是结果文件，我没有再试。剩下的 2 次不足以读到 2022 和 2018 两份官方结果再加现任者页面。

### fl-sixth-circuit（县级 0 次，州级 2 次）

- 没有开始县级抓取。最后一次选举（2024）无对手，要满足回溯规则需要读 2020、2016、2012 三个周期，每个周期要么州选举司一份结果，要么 Pasco 和 Pinellas 两个县的数字，再加现任者官方页面和选举机构信息，6 次不可能完成。
- 州级 2 次：一次搜索，一次 curl 佛州参议院网站的宪法全文。第五条第 17 款："In each judicial circuit a state attorney shall be elected for a term of four years."

## 4. 州级事实（供回填 `data/states.json`）

```json
{
  "FL": {
    "term_years": {
      "v": 4,
      "source": {"id": "fl-const-v-17", "url": "https://www.flsenate.gov/laws/constitution", "title": "The Florida Constitution, Article V, Section 17 (State attorneys)", "publisher": "The Florida Senate", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
    }
  },
  "UT": {}
}
```

## 5. 抓取日志（精确）

| 选区 | # | 方式 | 目标 | 结果 |
|---|---|---|---|---|
| ut-salt-lake | 1 | 搜索 | Salt Lake DA 2022 认证结果 | 有结果列表 |
| ut-salt-lake | 2 | curl | 县书记官选举结果页（prod.saltlakecounty.gov） | 200 |
| ut-salt-lake | 3 | curl | 2026 大选认证文件 PDF | 200 |
| ut-salt-lake | 4 | 搜索 | 县地区检察官办公室页面 | 有结果列表 |
| ut-salt-lake | 5 | curl | Sim Gill 人物页 | 200 |
| ut-salt-lake | 6 | curl | 县书记官联系页 | 200 |
| UT 州级 | 7 | 搜索 | Utah Code 20A-1-201.5 | 有结果列表 |
| UT 州级 | 8 | curl | Title 20A 第 1 章 PDF | 200 |
| ca-placer | 1 | 搜索 | 2022 初选 DA 结果 | 有结果列表 |
| ca-placer | 2 | curl | 2022 初选分区得票 PDF | 200 |
| ca-placer | 3 | 搜索 | 2018 初选 DA 结果 | 有结果列表 |
| ca-placer | 4 | curl | placercountyelections.gov/?p=1141 | 403 |
| ca-placer | 5 | WebFetch | 同上 | 403 |
| ca-stanislaus | 1 | 搜索 | 2022 初选 DA 结果 | 有结果列表 |
| ca-stanislaus | 2 | curl | 2022 初选 SOV PDF | 200 |
| ca-stanislaus | 3 | 搜索 | 2018 SOV | 没有找到 |
| ca-stanislaus | 4 | curl | stanvote.gov 首页 | 200 |
| ca-stanislaus | 5 | curl | 官方民选官员名单 PDF | 200 |
| ca-stanislaus | 6 | curl | stanvote.gov/returns.shtm | 200 |
| ca-kern | 1 | 搜索 | 2018 DA 县结果 | 只有第三方 |
| ca-kern | 2 | 搜索 | 限定县域名的往年结果 | 找到 kernvote.com 页面 |
| ca-kern | 3 | curl | kernvote.com 往年结果页 | 403 |
| ca-kern | 4 | WebFetch | 同上 | 403 |
| FL 州级 | 1 | 搜索 | 宪法第五条第 17 款 | 有结果列表 |
| FL 州级 | 2 | curl | flsenate.gov 宪法全文 | 200 |

合计 25 次：UT 8，Placer 5，Stanislaus 6，Kern 4，FL 2。

## 6. 给 lead 的判断

1. ca-stanislaus 已经读到现任者、2028 年周期、电话和 2022 年数字，只差回溯：再读 `06-05-2018-results.htm`（以及视结果再读 2014、2010 年的页面）就能写文件。我按每个选区 6 次的硬上限没有继续。如果允许在 34 次总上限内给它加 2 到 3 次，这个选区最容易补完。
2. 其余三个选区需要换主机或换办法：kernvote.com 和 placercountyelections.gov 的页面对脚本返回 403，可以交给能用浏览器的包。
3. ut-salt-lake 的两个候选人没有政党标记，因为县认证文件里没有。Utah 的 DA 选举是否党派选举没有核实。
4. 选举处网址 `https://www.saltlakecounty.gov/clerk/elections/` 没有单独打开，请抽查。

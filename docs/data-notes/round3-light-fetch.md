# 第三轮 light pass 记录：r3-light-fetch

取页日期均为 2026-12-14。本包先做 A 部分（六个选区的候任记录），再按名次做 B 部分（11 个选区的 light pass）。抓取累计 42 次，上限 90 次。我在到达软 token 指标后停止开新选区，所以 B 部分只完成 2 个，其余 9 个没有写任何文件。

## 1. 结果

| 部分 | 选区 | 结果 |
|---|---|---|
| A | tx-dallas、tx-tarrant | 已写 `incumbent_elect`，任期起始 2027-01-01 |
| A | wa-pierce | 已写，2027-01-01 |
| A | mn-hennepin | 已写，2027-01-04 |
| A | md-baltimore | 已写，2027-01-04 |
| A | ma-norfolk | 已写，2027-01-06 |
| B | nc-wake | 完成（三个文件），基础档 |
| B | wa-clark | 完成（三个文件），基础档 |
| B | ca-ventura | 放弃：县选举机构主机 403 |
| B | pa-montgomery | 放弃：6 次用完，选举机构页面和现任者官方页面没有读到 |
| B | fl-sixth-circuit | 未做：只搜索一次，没有开始取页 |
| B | ca-kern | 未做：搜索一次，没找到县官方结果来源 |
| B | ut-salt-lake | 未开始（软指标） |
| B | ca-placer、ca-stanislaus | 未开始（软指标） |
| B | tx-brazoria | 放弃：县书记官主机两次 403 |
| B | ca-santa-barbara | 放弃：只找到未认证的结果页 |

## 2. A 部分：任期起始日

六条记录的 `name` 与 `history` 里的当选人完全一致，`contest_id` 指向 2026 年大选。起始日全部由条文规则得出，标 verified，并引用条文来源。

- **tx-dallas、tx-tarrant（1 月 1 日）。** 得州政府法典第 601.003 条规定县和选区官员的常规任期从大选次年 1 月 1 日开始。statutes.capitol.texas.gov 的页面是脚本渲染，curl 只拿到空壳，WebFetch 读不出条文，所以改用得州总检察长意见 KP-0013（官方 PDF），其中直接引用了第 601.003(a) 和 (b) 款。该意见的主题是县治安官，条文本身适用于全部民选县官员。两个选区共用这一个来源，共抓取 5 次（搜索 1、WebFetch 2、curl 2），比每选区 2 次的上限多 1 次，因为第一个主机失败后换了来源。
- **wa-pierce（1 月 1 日）。** RCW 36.16.020 指向 RCW 29A.60.280。后者第 2 款规定县职位的新任期在选举次年的 12 月 31 日之后立即开始（认证在 1 月 1 日之前时）。Pierce 的认证日是 2026-11-23。抓取 2 次。
- **mn-hennepin（2027-01-04）。** Minn. Stat. 382.01：县检察官任期四年，从选举后的第一个星期一开始。2027 年 1 月的第一个星期一是 4 日。抓取 1 次。
- **md-baltimore（2027-01-04）。** 马里兰宪法第五条第 7 款：State's Attorney 任期四年，从选举后的 1 月第一个星期一算起。抓取 1 次。
- **ma-norfolk（2027-01-06）。** M.G.L. c. 12 第 12 条：任期四年，从选举后 1 月的第一个星期三开始。2027 年的第一个星期三是 6 日。抓取 1 次。

当选人姓名的来源沿用 `history` 里该场的来源。tx-dallas 的 2026 年大选数字来自县选举处的 Unofficial Final 报告，不是认证文件，这一点在第二轮就已说明，这里没有改。

## 3. B 部分：完成的两个选区

### nc-wake（抓取 6 次，另有州级 2 次）

- 历史：2026-03-03 民主党初选三人竞争，Wiley Nickel 64,402、Sherita Walton 40,123、Melanie Shekita 27,004，取自县选举委员会的 Numbered Key Canvass（Official Results，2026-03-25）。2026-11-03 大选 Nickel 无对手，391,161 票，取自县的 Official Results（2026-11-13）。写入票另在单独的 PDF 里，我没有读，所以大选的 `uncontested: true` 依据是选票上只有一人，没有核对写入票是否低于 5%。两场的 `total_votes` 都写未核实，没有自行相加。
- 现任者：Lorrin Freeman。来源是 `https://www.wake.gov/districtattorney/faq`，但我只在搜索结果里看到它，没有打开这个页面。请 lead 抽查这一项，必要时把状态改为未核实。`since` 和 `how` 未核实。
- 候任：Nickel，2027-01-01，来自 G.S. 7A-60(b)：从 1990 年起每四年选举一次，当选人在选举后的 1 月 1 日就任。同一条文也写明了周期，所以 `next_election.cycle` 写 2030 并标 verified。这个年份是条文直接给出的，不是按任期长度推算。具体日期未核实，`contests` 的两个日期为空。
- `partisan: true` 的依据是县认证报告里该职位有民主党初选，大选候选人带 DEM 标记。`election_system` 和 `primary_access` 没有读到条文，写未核实。
- 回溯：只记录了 2026 周期（有竞争的初选），没有再往前。
- voting：县选举委员会页面 `https://www.wake.gov/departments-government/board-elections` 是从已取到的结果页的链接里得到的。页面上没有找到选举处电话，所以写 null。网上登记（经 DMV 的在线申请）和投票期间现场登记两项取自州选举委员会的 How to Register 页面。邮寄投票、提前投票、证件规则没有读到，写未核实。登记和查询链接取自州表。

### wa-clark（抓取 6 次）

- 历史：2026-08-04 初选和 2026-11-03 大选，Laurel Smith 均无对手，90,589 票和 144,142 票，写入票分别为 1,916 和 3,053，都低于 5%；2022-11-08 大选 Tony Golik 无对手，125,206 票，写入票 3,764。三份都取自县选举处的 Final Report（Official Results）。
- 现任者：Tony Golik，县检察官页面。Smith 是候任，2027-01-01，依据 RCW 29A.60.280（同 wa-pierce）。
- 回溯：只到 2022 年。2022 年无竞争，没有再往前找，所以历史里没有一场有竞争的选举。
- `next_election.cycle` 写未核实，没有按任期长度推算。
- voting：电话 (564) 397-2345 取自县选举页面，登记和查询链接取自州表，投票方式照抄 wa-snohomish 里全州统一的已核实项（邮寄、投递箱、网上登记、当日登记、证件规则），来源是同一批州级页面。

## 4. B 部分：没写文件的选区

- **ca-ventura（4 次）。** 两次搜索找不到县的认证结果。recorder.countyofventura.org 对 curl 返回 403（连续两次请求，含一次 HEAD），按规则不再使用这个主机。新闻稿式来源显示 2022 年 6 月初选 Erik Nasarenko 约 57.4%、John Barrick 约 42.6%，但这不是官方数字，没有写。
- **pa-montgomery（6 次）。** 取到了县的官方 2023 年初选和大选汇总 PDF（webapp07.montcopa.org）。2023 年大选 Kevin R Steele（DEM/REP）216,345 票，写入票 2,468，总计 218,813，无对手；2023 年初选两党均无对手。2019 年的报告在搜索结果里出现，数字看起来同样无对手，但我没有打开。现任者官方页面（pennypackermills.montcopa.org）连接失败，选举机构页面也没有取到（县的 GIS 页面不是选举机构页面），所以不满足最低内容。如果以后补做，这些 PDF 可以直接用。
- **fl-sixth-circuit（1 次）。** 一次搜索显示 Bartlett 2024 年无对手，2021 年由州长任命。要找有竞争的场次得到 2020 年，且是 Pasco 与 Pinellas 两县数字相加，加上佛州没有可抄的州级规则，超出剩余预算，没有继续。
- **ca-kern（1 次）。** 搜索只返回 Ballotpedia 和新闻，没有县官方结果。2022 年 Zimmer 无对手，2018 年有对手，但都没有官方来源。
- **tx-brazoria（3 次）。** 县书记官的公告文件 403，两次，主机停用。搜索显示民主党提名人为 Bianca Santorini，现任 Tom Selleck 的信息来自 TDCAA 名单，都不是县官方来源。
- **ca-santa-barbara（3 次）。** 县的结果存档页没有列出 2022 年 6 月的认证文件。能取到的 2022 年页面标注 Unofficial Results as of 6/17/2022，显示 John Savrnoch 65,691 票（98.91%），无对手。DA 办公室称他 2023-01-02 就任。因为没有认证数字，没有写。
- **ut-salt-lake、ca-placer、ca-stanislaus。** 没有开始，原因是 token 已到软指标。

## 5. 各州来源和访问方式

- **TX：** 州法条页面脚本渲染，curl 和 WebFetch 都读不出条文，总检察长意见 PDF 用 curl 可以下载，用 pdftotext 读取。WebFetch 对同一 PDF 返回 402。
- **WA：** app.leg.wa.gov 的 RCW 页面 curl 可用。clark.wa.gov 的页面和 PDF curl 可用。
- **MN、MD、MA：** 州法条或宪法页面 curl 可用。
- **NC：** ncleg.gov 和 ncsbe.gov 的页面 curl 可用。wake.gov 的页面和它在 AWS S3 上的 PDF curl 可用。
- **CA：** recorder.countyofventura.org 403。sbcvote.com 的页面和 files.countyofsb.org 的页面 curl 可用。
- **TX 县：** brazoriacountyclerktx.gov 403。
- **PA：** webapp07.montcopa.org 的 PDF curl 可用；pennypackermills.montcopa.org 无法连接。

## 6. 抓取次数

| 项目 | 次数 |
|---|---|
| A 部分（得州 5、WA 2、MN 1、MD 1、MA 1） | 10 |
| nc-wake | 6 |
| NC 州级 | 2 |
| ca-ventura | 4 |
| pa-montgomery | 6 |
| fl-sixth-circuit | 1 |
| ca-kern | 1 |
| wa-clark | 6 |
| tx-brazoria | 3 |
| ca-santa-barbara | 3 |
| 合计 | 42 |

这是边做边记的精确计数，搜索、失败的请求和 HEAD 请求都算在内。

## 7. 给 lead 的判断

1. nc-wake 现任者 Freeman 的来源页面只在搜索结果里见过，没有打开，需要抽查。
2. nc-wake 和 wa-clark 的大选 `uncontested` 没有逐场核对写入票占比（wa-clark 核对了，nc-wake 没有）。
3. 两个选区都没有找到有竞争的历史场次。nc-wake 有竞争的是初选，wa-clark 回溯到 2022 年没有。
4. 六条候任记录里 tx-dallas 的 name 来源是 Unofficial Final 报告，不是认证文件。
5. 9 个选区没有完成，下一轮如果继续做，pa-montgomery 的数字已经取到，只差官方现任者页面和选举机构页面，两次抓取即可补完。

## 8. 州级事实（供回填 `data/states.json`）

```json
{
  "NC": {
    "partisan": {
      "v": true,
      "source": {"id": "wake-2026g", "url": "https://s3.us-west-1.amazonaws.com/wakegov.com.if-us-west-1/s3fs-public/documents/2026-11/261103.Canvass.pdf", "title": "Numbered Key Canvass, November 3, 2026 General Election (Official Results)", "publisher": "Wake County Board of Elections", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
      "note": "inferred from a party primary and a party label on the general election ballot line; only one county checked"
    },
    "methods.online_registration": {
      "v": true,
      "source": {"id": "nc-register", "url": "https://www.ncsbe.gov/registering/how-register", "title": "How to Register", "publisher": "North Carolina State Board of Elections", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
      "note": "online application is limited to existing DMV customers"
    },
    "methods.same_day_registration": {
      "v": true,
      "source": {"id": "nc-register"},
      "note": "register in person during the early voting period"
    },
    "cycle_rule": {
      "v": "district attorneys are elected in 1990 and every four years after, taking office January 1",
      "source": {"id": "nc-gs-7a-60", "url": "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_7A/GS_7A-60.html", "title": "G.S. 7A-60 District attorneys and prosecutorial districts", "publisher": "North Carolina General Assembly", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
    }
  },
  "PA": {},
  "FL": {},
  "UT": {}
}
```

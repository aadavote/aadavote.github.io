# 第二轮 light pass：西部和得州（r2-light-west）

取页日期均为 2026-12-13。按 plan-round2 第 6 节，只处理了顺序里的前 12 个选区，完成 10 个，放弃 2 个。其余 11 个（ca-ventura、ca-kern、ut-salt-lake、ca-placer、ca-stanislaus、wa-clark、tx-brazoria、ca-santa-barbara、or-clackamas、ca-santa-cruz、ca-el-dorado）没有动，也没有写文件。累计抓取次数约 85 到 90 次（见第 4 节），已到 90 次的上限，所以没有继续。

## 1. 完成的选区

| 选区 | 最近一场 | 备注 |
|---|---|---|
| wa-snohomish | 2026 大选，Cummings 无竞争 | 现任 Cummings，来源是县选举处 2026 候选人指南 |
| ca-yolo | 2022 初选，Reisig 对 Rodriguez | 县 DA 页面现已写 Melinda Aiello 为 DA，故以她为现任；Reisig 是 2022 年当选者 |
| tx-denton | 2026 大选，Johnson 无竞争；另记 2022、2018 | 2018 初选 Johnson 对 Bowen 有竞争 |
| or-washington | 2026 年 5 月初选，Barton 无竞争（当选） | 见第 3 节 |
| tx-williamson | 2024 大选，Dick 无竞争 | 德州 26 司法区的 DA 是 2024 年选的，不是 2026 |
| az-maricopa | 2024 大选，Mitchell 对 Wooten | 有竞争 |
| tx-dallas | 2026 大选，Givens 无竞争 | Creuzot 仍是现任，见第 2 节 |
| ca-riverside | 2022 初选，Hestrin 对 Gressley、Strunsky | Hestrin 过半，初选定案 |
| tx-tarrant | 2026 大选，Burks 胜 Sorrells | Sorrells 仍是现任，见第 2 节 |
| wa-pierce | 2026 大选，Schnepf 胜 Chushcoff | Robnett 仍是现任，见第 2 节 |

每个选区三个文件齐全，elections 文件带 `"coverage": "basic"`，candidates 文件是 none_yet 骨架。

## 2. 当选但尚未就任的人

2026 年 11 月当选的人没有写成现任，现任栏仍是县官方页面上的在任者，1 月就任后月度流水线应更新。

- tx-dallas：Amber Givens 当选，Creuzot 仍在任（县选举人员名单页）。
- tx-tarrant：Tiffany Burks 击败现任 Sorrells，Sorrells 到年底卸任。
- wa-pierce：Coreen Schnepf 当选，Robnett 仍在任（县首页）。
- wa-snohomish：Cummings 连任，不用换。
- ca-yolo 的 2022 年当选者 Reisig 在历史里标为 incumbent 与 winner，县 DA 页面（2026 年 5 月换过照片）现在写的是 Aiello。她如何就任（任命或其他）页面没说，`how` 和 `since` 留空，需要后续核实。

## 3. 各州使用的来源和访问方式

- **WA**：snohomishcountywa.gov 的 DocumentCenter 文件 curl 可用，2026 年的认证结果就是县选举处 PDF（“Official Results”，2026-11-24 认证）。results.vote.wa.gov 的路径猜不出来，两次 404。Pierce 的县选举结果 PDF 标题是 Final Report（2026-11-23）。两县的报告都没有印候选人党派，Pierce 的党派写 null；Snohomish 的 Cummings 党派取自候选人指南（D）。
- **CA**：Yolo 的选举数据库（electionstats.elections.yolocounty.gov）按选区汇总的 CSV 可下载，我把 21 行选区相加，得到的总数与 PDF 页的总计一致，写入的是两位候选人的票数，没有写 total_votes。Riverside 的结果 PDF 在 docs.voteinfo.net 上 curl 可用，voteinfo.net 本身和 rivcoda.org 对 curl 返回 403，用浏览器读到电话和 DA 简介。sutter.gov 对 curl 和 WebFetch 都是 403，浏览器会把 PDF 当作下载，所以 Sutter 放弃。San Bernardino 的结果站（results.rov.sbcounty.gov）整站显示 “Maintenance Mode”，curl 和浏览器都一样，放弃。
- **TX**：Denton 的 Clarity 结果页要用浏览器，页面标题为 “Official Results”，summary.json 可以用 curl 读（只能读一次，重复请求被 CloudFront 拦截）；历史场次来自县选举数据库（electionstats.votedenton.gov）。Williamson 的 wilcotx.gov 对 curl 和 WebFetch 返回 403，用浏览器；2024 年大选取自县的 livevoterturnout 结果页，页面标题是 Election Night Results（164 个选区全部报告），不是认证文件。Dallas 取的是县选举处 2026-11-10 的 Unofficial Final 汇总报告，县页面上同时挂着 2026-11-20 的 Final Election Reconciliation，但没有认证的分项报告，所以数字的来源状态比认证文件弱。Tarrant 的累计报告标注 Official Results。
- **OR**：Washington 县的 2026 年初选认证汇总是扫描件（100 页，pdftotext 读不出文字），我把第 9 页转成图片后读出 DA 一栏。俄勒冈州务卿的结果站 results.oregonvotes.gov 返回 404。
- **AZ**：Maricopa 的 recorder.maricopa.gov 对 curl 返回 403；elections.maricopa.gov 可用，2024 年 Final Official Summary Report 在它上面。azsos.gov 对 curl 和 WebFetch 都是 403，早期投票页和证件页用浏览器读取。
- **UT**：没有轮到任何选区，没有抓州页面。

## 4. 抓取次数

OR 和 AZ 的州页面各 2 到 3 次，另计。估算每个选区（含失败的和猜错的地址、浏览器读取）：Snohomish 9、Yolo 7、Denton 约 12、Sutter 6（放弃）、Washington OR 约 9、Williamson 约 8、Maricopa 约 9（含州页面 4 次）、Dallas 5、Riverside 6、San Bernardino 5（放弃）、Tarrant 3、Pierce 4，另有一次 AB 759 文本。合计约 85 到 90 次，是我边做边记的估算，不是精确计数。Snohomish、Yolo、Denton 超过了每个选区 6 次的软上限，原因是前期猜了几个不存在的地址，之后改为先用搜索找准地址再取页面。

## 5. 数据上的判断，请 lead 留意

1. **加州 `next_election.cycle`。** Yolo 和 Riverside 写了 2028，引用 AB 759（Elections Code §1300：2022 年当选的 DA 任期六年，下次选举在 2028 年总统初选，对普通法县和多数特许县适用，2021 年前明文另定的特许县除外）。我没有逐县核对这两个县是不是普通法县，凭的是对这两个县的了解。San Bernardino 是特许县，本来也要县的官方来源，所以不会写；Placer、El Dorado 同理，都没有做。
2. **OR Washington 的 `partisan: false`。** 依据是县认证汇总里 DA 一栏没有党派标记（州长、州参议员等党派职位都带 DEM 或 REP）。我没有读到条文，州表里该字段仍是未核实，请 lead 复核后再回填。election_system 和 primary_access 没有填。
3. **AZ Maricopa 的 `partisan: true`**，依据是州官方汇总报告里候选人带 DEM、REP 标记。AZ 的 `id_rule_code` 没有填：州页面写的是一张带照片证件或两张不带照片的证件，现有枚举里没有对应值。
4. **德州 Denton 的 2018 年大选 `incumbent: true`** 来自县页面写的 “third term”，是读出来的，不是页面直接写明。
5. **Williamson 的 Dick 任期**：县官员页面列 Term Ends 2028，我没有据此填 cycle，因为页面写的是任期，不是选举年份。
6. **Dallas、Denton、Williamson 的结果来源不是认证文件**，分别是 Unofficial Final、Election Night Reporting（标 Official Results）、Election Night Results，见第 3 节。
7. **Snohomish 和 Dallas 的电话**：县页面上找到的是县总机，不是选举处，所以写 null。

## 6. 给州表回填的州级事实（OR、AZ）

UT 没有选区完成，没有可回填的事实。

```json
{
  "OR": {
    "partisan": {
      "v": false,
      "source": {"id": "orw-2026p", "url": "https://www.washingtoncountyor.gov/elections/documents/may-19-2026-primary-election-accumulative-summary-certified/download?inline", "title": "Ballots Cast per Contest - Accumulative Summary, May 19, 2026 Primary Election (Official Results), p. 9", "publisher": "Washington County Elections Division", "tier": "official", "retrieved": "2026-12-13", "archived_url": null},
      "note": "inferred from the contest being listed without a party label; only one county checked"
    },
    "methods.mail": {
      "v": "all_mail",
      "source": {"id": "or-sos-voteinor", "url": "https://sos.oregon.gov/elections/pages/voteinor.aspx", "title": "Voting in Oregon", "publisher": "Oregon Secretary of State", "tier": "official", "retrieved": "2026-12-13", "archived_url": null}
    },
    "methods.online_registration": {"v": true, "source": {"id": "or-sos-voteinor"}},
    "methods.drop_boxes": {"v": true, "source": {"id": "or-sos-voteinor"}},
    "methods.same_day_registration": {"v": false, "source": {"id": "or-sos-voteinor"}, "note": "page states the deadline is 21 days before Election Day"}
  },
  "AZ": {
    "partisan": {
      "v": true,
      "source": {"id": "az-mar-2024g", "url": "https://elections.maricopa.gov/asset/jcr:26aa3adb-bac8-424b-ae32-ea50e9e5577a/11-05-2024-1%20Final%20Official%20Summary%20Report.pdf", "title": "November 5, 2024 General Election: Final Official Summary Report", "publisher": "Maricopa County Elections Department", "tier": "official", "retrieved": "2026-12-13", "archived_url": null},
      "note": "candidates carry DEM and REP labels; only one county checked"
    },
    "methods.mail": {
      "v": "no_excuse",
      "source": {"id": "az-sos-early", "url": "https://azsos.gov/elections/voters/early-voting", "title": "Early Voting", "publisher": "Arizona Secretary of State", "tier": "official", "retrieved": "2026-12-13", "archived_url": null}
    },
    "methods.id_rule": {
      "v": null,
      "source": {"id": "az-sos-id", "url": "https://azsos.gov/elections/voters/voting-elections/id-person-voting", "title": "ID for in-person Voting", "publisher": "Arizona Secretary of State", "tier": "official", "retrieved": "2026-12-13", "archived_url": null},
      "note": "one photo ID or two non-photo documents; no matching id_rule_code value"
    }
  },
  "UT": {}
}
```

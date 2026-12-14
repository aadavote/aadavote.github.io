# 第二轮 light pass 记录：东部和南部（r2-light-east）

取页日期均为 2026-12-13。累计抓取约 85 次，其中包括网页搜索、返回 403 或 404 的请求和内置浏览器页面，没有精确计数，按保守口径记录。本包没有改动任何现有文件，也没有触碰 `data/states.json` 和 `data/jurisdictions.json`。

## 1. 完成的选区（11 个）

每个选区都有 `elections`（带 `"coverage": "basic"`）、`voting`、`candidates` 三个文件，`validate_data.py --strict --ids <id>` 通过。

| 选区 | 现任者及来源 | history 记录的场次 | 县选举机构 |
|---|---|---|---|
| va-henrico | Shannon L. Taylor，县政府 Commonwealth's Attorney 页面 | 2023 大选（有竞争） | Henrico 县总登记官办公室，804-501-4347 |
| va-montgomery | Patrick Jensen，县页面写明 2026-08-01 就任，11 月 3 日当选补满任期至 2027-12-31 | 2023 大选无竞争；再往前取 2012 大选（有竞争） | Montgomery 县选举办公室，540-382-5741 |
| ma-norfolk | Michael W. Morrissey，Mass.gov 办公室页面 | 2026 民主党初选（七人）和 2026 大选 | 州选举处（同 ma-middlesex） |
| ma-suffolk | Kevin R. Hayden，办公室首页 | 2026 民主党初选（三人）和无竞争大选 | 同上 |
| ma-northwestern | David E. Sullivan，办公室网站（页面写作 Dave Sullivan） | 2026 初选和大选均无竞争 | 同上 |
| ga-forsyth | Penny A. Penn，县 DA 页面 | 2024 共和党初选和大选，均无竞争 | Forsyth 县选举办公室，770-781-2118 |
| ga-fulton | Fani Willis，县 DA 页面 | 2024 大选（有竞争） | Fulton 县登记和选举处，404-612-7020 |
| ga-dekalb | Sherry Boston，DA 办公室网站 | 2024 民主党初选和大选，均无竞争 | DeKalb 县选举处，404-298-4020 |
| md-baltimore | Scott D. Shellenberger，马里兰手册 | 2026 民主党初选（三人）和无竞争大选 | Baltimore 县选举委员会，410-887-5700 |
| md-prince-george-s | Tara H. Jackson，马里兰手册（注明 Interim，`how` 记 appointed） | 2026 民主党初选（三人）和无竞争大选 | PG 县选举委员会，301-341-7300 |
| md-frederick | J. Charles Smith III，马里兰手册 | 2026 共和党初选和大选 | Frederick 县选举委员会，301-600-8683 |

## 2. 没做的选区

ny-nassau 试过，放弃，原因见下。其余 10 个没有开始：ny-tompkins、nc-wake、ny-suffolk、pa-montgomery、fl-sixth-circuit、ny-monroe、ny-rockland、tn-shelby、nc-district-18、ny-oneida。没有为它们写任何文件。

停下的原因是预算：累计抓取已接近 90 次的上限，而且纽约六个选区共用同一个障碍，见下。PA、NC、FL、TN 的州级说明页一次都没有读，所以末尾的州级事实是空的。

## 3. 各州使用的来源和访问方式

**VA。** 历史结果用弗吉尼亚选举部的历史数据库，页面里的 `__NEXT_DATA__` 带完整票数。该库没有可用的搜索接口，合同编号靠网页搜索找到。2027 年改选和 11 月 2 日大选日取自五年选举日历 PDF（第 1 页 2027 列，"Counties, 4-year terms"，含 Commonwealth's Attorney），6 月 15 日初选照 va-fairfax 标 conditional。登记、提前投票等日期保持未核实。henrico.gov 对 curl 和 WebFetch 返回 403，用内置浏览器在页面内取同域页面可以读到。

**MA。** 麻省官方选举统计库用内置浏览器读取，办公室编号 530，在页面内用 `fetch` 查询同域搜索页。页面数据里有日期。该库的 "Total Votes Cast" 含空白票，所以所有 MA 场次的 `total_votes` 写未核实，没有自行计算。

**MD。** 州选举委员会 2026 年县级结果页 curl 可用，文件名是单位数编号（Baltimore County 4、Frederick 11、Prince George's 17），十位数以上不加前导零。现任者来自马里兰手册的各县 State's Attorney 名录。princegeorgescountymd.gov 对 curl 返回 403，内置浏览器可以打开。

**GA。** 州务卿的 Clarity 结果站只能交互使用，改用州务卿 2024 年大选"审计对照"PDF（`contest_results_comparison_0.pdf`），它列出各司法巡回区 DA 的原始票数。Forsyth 和 DeKalb 的初选取自县网站的官方汇总 PDF。

**NY。** elections.ny.gov 现在对 curl 和 WebFetch 返回 403（Cloudflare 验证页），内置浏览器没有获得该站的访问许可。州选举委员会的结果库（results.elections.ny.gov）只收州级职位和法官，没有地区检察官。纽约的县选举委员会页面没有查到 2025 年认证票数。因此 ny-nassau 找不到官方票数，放弃。

**PA、NC、FL、TN。** 没有读。

## 4. 值得 lead 注意的判断

1. **Montgomery 的任命和补选。** Pettitt 退休，Jensen 2026-08-01 就任，2026-11-03 当选补满任期。2027 年仍是常规改选年，所以 next_election 保留 2027。2026 年补选的票数没有取，history 里没有这一场。`incumbent.how` 未核实，因为县页面没有写他是被任命还是当选就任。
2. **2012 年场次。** Montgomery 2023 年无竞争。弗吉尼亚历史库显示 Pettitt 的唯一对手出现在 2012-11-06 的大选，库里该场不是特别选举，但 2012 不在常规周期里。2015 和 2019 年库里没有对手记录，我没有逐场核对，所以不能说这两年无竞争。是否保留 2012，由 lead 决定。
3. **麻省 2026 年当选者。** Norfolk 的 Djuna Elizabeth Perkins 当选，2027 年 1 月就任，现任者仍写 Morrissey。Suffolk 的 Hayden 和 Northwestern 的 Sullivan 连任，不需要改。
4. **Forsyth、DeKalb 的回溯。** 2024 年两处都无竞争，我没有再往前找有竞争的场次。Northwestern 的 2014 到 2026 四个周期都无竞争，已查完。
5. **Frederick 的无竞争判定。** 2026 年大选 Smith 得 70,820，写入票 4,927（6.50%），超过 5%，按合同 `uncontested` 记 false，尽管选票上只有一人。
6. **Forsyth 的 `total_votes`。** 报告把写入票单列为 "Unresolved Write-In"，没有印出含写入票的总数，所以写未核实。
7. **GA 和 MA 的 voting 来源。** GA 的 methods 复制自 ga-gwinnett，引用的是 Gwinnett 县页面，不是州级页面，因为州表没有这些规则的州级来源。`drop_boxes` 和 `online_registration` 没有复制。
8. **所有 11 个选区的 `next_election.cycle`。** 除两个 Virginia 选区外都写未核实（`v` 为 null）。麻省法条和马里兰宪法第五条第 7 节只写任期四年，没有写明改选年份。
9. **term_limit_code** 一律未核实，没有读额外条文。

## 5. 州级事实（供回填州表）

本包没有读 PA、NC、FL、TN 的州选举机构页面，没有新核实的事实。

```json
{
  "PA": {},
  "NC": {},
  "FL": {},
  "TN": {}
}
```

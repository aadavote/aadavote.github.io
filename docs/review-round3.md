# 第三轮评审记录

日期：2026-12-14。评审人：lead。依据：`docs/plan.md`、`docs/plan-round2.md`、`docs/plan-round3.md` 和所有者为第三轮定的三件事。

## 1. 结论

结论是“修复后可上线”。市检察官页面、候任记录和相应的流水线步骤都已到位，全部严格检查通过，隐私检查没有发现问题。抽查的事实与所引来源一致。

有两件事没有达到方案的要求，各交给一个修复包（第 7 节）：

1. 20 个选区的 light pass 只完成 5 个。两个执行包都在 token 软指标处停下，抓取次数远没有用完（42/90 和 53/62）。其中 5 个选区根本没有开始，`pa-montgomery` 只差两个页面。
2. `wa-clark` 和 `il-champaign` 的页面写着“此前三个周期没有找到有竞争的选举”，而执行者各自只往前查了一个周期。这与第二轮修过的问题相同。

## 2. 本轮改了什么

- **市检察官。** 筛选了附录 A 的全部 399 个 place 部分，保留 5 个城市：Los Angeles、San Diego、Seattle 的 City Attorney，Long Beach 的 City Prosecutor（以上完整档），以及筛选新发现的 Redondo Beach City Attorney（基础档）。`data/jurisdictions.json` 在 102 条县级记录之后追加了 5 条城市记录，名次 103 到 107，原有 102 条逐字节未变。每个城市有 `elections`、`voting`、`candidates` 三个文件。
- **城市页面。** 城市页显示“起诉的案件：仅轻罪”，一句说明重罪由所在县的检察官起诉，以及一个县级选举的摘要块（职位、现任者、下次选举、链接）。县页面列出本县有民选市检察官的城市。名单页和首页把城市排在所属县之后。城市的日历订阅同时包含县级选举的日期。指数一节说明死刑和未成年人移送两个议题对这类职位不适用，规则存在 `src/case-scope.json`，模板和流水线共用。
- **候任者 `incumbent_elect`。** 8 个选区有记录：`tx-dallas`、`tx-tarrant`、`wa-pierce`、`mn-hennepin`、`md-baltimore`、`ma-norfolk`，以及本轮新做的 `nc-wake` 和 `wa-clark`。页面在现任者之后显示一行“已当选、尚未就任”。构建日期到了起始日，页面自动把当选人显示为现任者。校验器新增“提示”一级，严格模式下也不失败。月度流水线新增不联网、不调用模型的 `promote` 步骤，并在 PR 说明里加 “Officeholder changes” 一节。
- **light pass。** 新增 5 个基础档选区：`nc-wake`、`wa-clark`、`il-champaign`、`mi-oakland`、`oh-franklin`。
- **翻译。** 25 个新的界面 key、4 条新术语（City Attorney、City Prosecutor、misdemeanor、felony）和方法页的三处改动，21 种语言全部译出。
- **文档。** `README.md` 加了城市页面和 `--today`、`promote` 的说明。`docs/operations.md` 新增第 12 节（市检察官页面）和第 13 节（候任记录的三道保障和手动提升），原第 12 到 14 节顺延为 14 到 16。

现在共 107 条记录：完整档 36 个（32 个县级加 4 个城市），基础档 36 个（35 个县级加 1 个城市），待补 35 个。构建结果：2,488 个 HTML 页面，2,354 个 .ics 文件（上一轮是 2,378 和 2,244）。

## 3. 本次评审跑了什么

| 检查 | 结果 |
|---|---|
| `python -B scripts/validate_data.py --strict` | 0 错误，0 警告 |
| `python -B -m unittest discover -s scripts -p "test_*.py"` | 228 个测试通过 |
| `node --test tests/` | 123 个通过 |
| `node --test worker/test/` | 18 个通过 |
| `node build/tools/i18n-check.mjs --strict` | 22 种语言全部 0 missing、0 stale、0 errors，英文 429 个 key |
| 严格构建到项目外的临时目录 | 成功，2,488 页 |
| `python -B scripts/census/build_jurisdictions.py --vintage 2024 --check` | up to date，107 条记录（5 个城市） |

以上在 lead 改完第 6 节的问题之后又全部重跑了一遍，结果相同。

### 3.1 改动范围和隐私

- 各包改的文件都在自己的路径之内。`r3-site` 改了 `.github/workflows/monthly-update.yml` 的一行说明文字，在它的路径内。`docs/plan.md` 多出的一行是 lead 加的第三轮方案指引。
- 项目文件里没有盘符路径、用户目录、同步盘目录名、姓名、学校或雇主。邮箱只有占位地址和 GitHub noreply 地址的格式说明。
- 项目里没有 `__pycache__`、`node_modules`、构建输出或临时文件。git 忽略的只有 `.claude/`。

### 3.2 筛选是否覆盖全部达标城市

`build_jurisdictions.py --list-places` 输出 399 个 place 部分，分布在 100 个选区，与附录 A 一致。逐个核对后，399 个名称全部出现在 `docs/data-notes/round3-city-screen.md` 里，筛选没有只看每县存下来的 12 个。

### 3.3 读过的页面

构建后读了这些页面的正文：

- 城市页 `en/j/ca-los-angeles-city` 和 `en/j/ca-redondo-beach-city`（基础档）。案件范围、范围说明、县级选举摘要、日历说明、合格选民数字的说明和指数说明都在。Los Angeles 的 `election_system` 未核实，页面显示“尚未核实”，没有回退到州表。
- 县页面 `en/j/ca-los-angeles`。列出 City of Los Angeles、City of Long Beach、City of Redondo Beach 三个市检察官选举。
- 候任一行：`en/j/tx-dallas`、`en/j/nc-wake`、`ur/j/wa-pierce`、`km/j/md-baltimore`、`fa/j/ma-norfolk`，句子都以该语言显示，日期格式正确。
- 用 `--today 2027-01-05` 另建了一次：`tx-dallas` 的现任者变成 Amber Givens，起始日 2027 年 1 月 1 日，候任一行消失；`ma-norfolk`（1 月 6 日就任）仍显示候任一行。同一日期下校验器输出 7 条提示，退出码为 0。
- 城市日历 `cal/en/ca-los-angeles-city.ics` 和 `ca-san-diego-city.ics`。名称是“城市名: city and county prosecutor election dates”。五个城市和它们所属的县目前都没有已核实的日期，所以订阅里还没有事件。合并县级事件的行为由 `tests/round3.test.mjs` 用测试数据覆盖。
- 从右到左的语言：`ar/j/ca-long-beach-city`（`dir="rtl"`）和 `ar/` 首页。非拉丁文字：`th`、`zh-hans` 的同一页，另看了 `hmn`。新增文字都以该语言显示。21 种译文里与英文完全相同的新 key 只有 Filipino 和 Ilocano 的两个职位名，这是术语表的既定做法。City Attorney 和 City Prosecutor 在每种语言里的译法都不相同。

## 4. 抽查事实

除注明的两项以外，下面各项都是 lead 在 2026-12-14 自己取页核对的。

### 4.1 城市

| 事实 | 来源 | 结果 |
|---|---|---|
| LA County DA 不在 Los Angeles、Long Beach、Redondo Beach 起诉轻罪 | 县 DA 的 Office FAQs（共列出 10 个城市） | 一致 |
| Los Angeles 2026-11-03 大选：Roy 713,139，McKinney 327,065 | 县选举局 Final Official Statement of Votes Cast | 一致 |
| Los Angeles 新任期 2026-12-14 开始，4 年，最多两届 | 市书记官 2026 年候选人须知（引宪章第 205 条） | 一致 |
| Seattle City Attorney Erika Evans，2025 年 11 月当选，任期 4 年，2029 年 12 月届满 | 市书记官的任期表 | 一致 |
| Seattle 的 Criminal Division 在市法院起诉轻罪和重轻罪 | City Attorney 办公室 About Us 页 | 一致 |
| Redondo Beach City Attorney Joy Ford，2025-03-04 当选，起诉全部轻罪 | 市官方页面 | 一致 |
| Long Beach：Doug Haubert 在 12 月 15 日就职的九名官员之列 | 市政府 2026-12-03 新闻稿 | 一致 |
| San Diego 宪章第 40 条（民选，任期四年）和第 40.1 条（与县 DA 并行管辖） | 2025 年版宪章。读的是执行包下载的官方 PDF 副本 | 一致 |

Los Angeles City Attorney 办公室的 About 页到今天还写着前任 Feldstein Soto。这不影响“民选”和“起诉轻罪”两条，但说明办公室页面还没有更新（见第 8 节第 1 条）。

Redondo Beach 2025 年的票数（8,226 对 2,503）没有复核：市选举页不印票数，认证文件是扫描件。

### 4.2 候任记录（8 条全部核对）

| 选区 | 当选人和票数 | 起始日的依据 | 结果 |
|---|---|---|---|
| `tx-dallas` | Amber Givens 593,230，写入票 28,067 | Gov't Code 601.003，引自总检察长意见 KP-0013：大选次年 1 月 1 日 | 一致。票数来自 “Unofficial Final” 报告 |
| `tx-tarrant` | Tiffany Burks 398,179，Sorrells 313,085 | 同上 | 一致，报告标 Official Results |
| `wa-pierce` | Coreen Schnepf 166,811，Chushcoff 132,176 | RCW 29A.60.280：12 月 31 日之后立即开始 | 一致 |
| `wa-clark` | Laurel Smith 144,142，无对手 | 同上 | 一致 |
| `mn-hennepin` | Cedrick Frazier 258,056，Folk 249,380 | Minn. Stat. 382.01：1 月的第一个星期一（2027-01-04） | 一致 |
| `md-baltimore` | Sarah R. David 228,550 | 马里兰宪法第五条第 7 款：1 月的第一个星期一 | 一致 |
| `ma-norfolk` | Djuna Elizabeth Perkins | M.G.L. c. 12 第 12 条：1 月的第一个星期三（2027-01-06） | 一致 |
| `nc-wake` | Wiley Nickel 391,161，无对手 | G.S. 7A-60(b)：选举后的 1 月 1 日就任 | 一致 |

八个起始日都是按条文规则得出的，方案第 3.1 节允许这样做。2027 年 1 月 1 日是星期五，所以第一个星期一是 4 日，第一个星期三是 6 日。

### 4.3 light pass 的结果

| 场次 | 来源 | 结果 |
|---|---|---|
| `nc-wake` 2026-03-03 民主党初选：Nickel 64,402，Walton 40,123，Shekita 27,004 | 县选举委员会 Numbered Key Canvass | 一致 |
| `nc-wake` 2026-11-03 大选：Nickel 391,161 | 同上，11 月的文件 | 一致 |
| `wa-clark` 2026-11-03 大选：Smith 144,142，写入票 3,053 | 县选举处 Final Report（Official Results） | 一致 |
| `oh-franklin` 2024 年大选：Favor 348,698，Rutan 206,273 | 县选举委员会修订后的官方结果 | 一致 |
| `il-champaign` 2024 年大选：Rietz 70,209，无对手 | 县书记官的官方汇总 | 一致 |

另外核对了 ORC 309.01（任期自选举后 1 月的第一个星期一起，`oh-franklin` 的 `since` 2025-01-06 据此得出）和 Wake County 的现任者 Lorrin Freeman（见第 6 节第 2 条）。`mi-oakland` 的 Clarity 结果页由脚本渲染，没有复核。

## 5. light pass 的完成情况

方案要做 20 个，完成 5 个。

- 完成：`nc-wake`、`wa-clark`（`r3-light-fetch`），`il-champaign`、`mi-oakland`、`oh-franklin`（`r3-light-browser`）。
- 取不到官方认证票数而放弃的 10 个：`ny-nassau`、`ny-tompkins`、`ny-suffolk`、`ny-monroe`、`ca-sutter`、`ca-san-bernardino`、`ca-ventura`、`tx-brazoria`、`ca-santa-barbara`、`pa-montgomery`。前九个的原因是主机拒绝访问、结果站在维护、文件要登录才能看，或者只有未认证的数字。`pa-montgomery` 的票数已经取到，只差现任者的官方页面和选举机构页面。
- 没有开始的 5 个：`fl-sixth-circuit`、`ca-kern`、`ut-salt-lake`、`ca-placer`、`ca-stanislaus`。

纽约四个县用了内置浏览器也没有成功。Nassau 的结果页只有 2026 年的未认证结果，Monroe 的认证文件已移走，Tompkins 把结果放进了需要登录的文档库，Suffolk 有人机验证。

超出规则的地方由执行者自己报告了：`ca-sutter` 用了 7 次抓取（上限 6），`il-champaign` 猜了一个网址，得州的任期条文多用了 1 次。

## 6. lead 直接修掉的问题

1. **Hmong 的两个职位名首字母小写。** `office.city_attorney` 和 `office.city_prosecutor` 以小写的 “tus” 开头，其他九个职位名都是大写，页面上职位一栏和句首因此不一致。已改为大写。
2. **`nc-wake` 现任者的来源。** 执行者引的 `wake.gov/districtattorney/faq` 没有打开过。这个地址实际跳转到北卡地区检察官联合会（North Carolina Conference of District Attorneys）的第 10 检察区页面，页面写明 District Attorney 是 Lorrin Freeman。来源对象的网址、标题和发布者已改为实际读到的页面，状态保持已核实。
3. **州表回填。** 伊利诺伊的 `links.polling_place_lookup` 填入 `https://ova.elections.il.gov/PollingPlaceLookup.aspx`，依据是州选举委员会首页上的链接（lead 自己读到）。`il-cook`、`il-dupage`、`il-lake`、`il-will` 四个页面的这个链接因此不再显示“尚未核实”。

州表的其他候选项没有回填：北卡的 `partisan` 只有一个县的结果报表为据（与上一轮对亚利桑那的处理相同）；北卡的网上登记和投票期间登记、俄亥俄的周期说明在州表里没有对应字段，已留在研究记录里。

## 7. 修复包

### 7.1 `r3-fix-history`

- `wa-clark` 记了 2026 年和 2022 年，都无竞争；`il-champaign` 记了 2024 年，另查过 2020 年，也无竞争。页面却显示“此前三个周期没有找到有竞争的选举”。修复包按 `docs/plan-round2.md` 第 6.3 节往前补查，或者改记有竞争的初选。
- `pa-montgomery` 补上现任者官方页面和选举机构页面，达到最低内容就写三个文件。
- `nc-wake` 2026 年大选标了无竞争，但没有读写入票的文件，补读。
- `tx-dallas` 2026 年大选的来源仍是 “Unofficial Final”。找到认证结果就换掉，找不到就保持现状并记下。

### 7.2 `r3-fix-light-rest`

对没有开始的 5 个选区做 light pass：`fl-sixth-circuit`、`ca-kern`、`ut-salt-lake`、`ca-placer`、`ca-stanislaus`。规则照方案第 4 节，每个选区最多 6 次抓取。

## 8. 还没有核实的，和原因

1. **Los Angeles 的现任者。** 页面从今天起显示 Marissa Roy，依据是认证的大选结果和市书记官印出的任期起始日（2026-12-14）。没有官方页面确认她今天已经宣誓，City Attorney 办公室的 About 页还是前任。
2. **城市的办公室事实。**
   - Los Angeles 的 `election_system` 未核实，因为宪章所在的网站拒绝访问。
   - Long Beach 的 `election_system` 标了已核实，依据是市书记官指南里的 “Primary and General (run-off)” 和新闻稿里“全部职位在初选决出”的说法，没有读到写明过半当选的条文。
   - Los Angeles、Long Beach、San Diego 的 `partisan` 和初选资格引的是加州宪法第 II 条第 6 节（市级职位一律非党派），Seattle 引的是 RCW 29A.52.231。方案第 2.8 节说的是市宪章或市政法规。lead 接受州一级的条文，因为它们直接规定了市级职位。
   - Redondo Beach 的五项办公室事实全部未核实。
3. **下次选举年份。** Los Angeles（2030）、Long Beach（2030）、Seattle（2029）是按任期推算的，标未核实。只有 San Diego 的 2028 有宪章第 10 条为据。五个城市都没有关键日期。
4. **`incumbent.since`。** Long Beach、Seattle、Redondo Beach 未核实。San Diego 的 2024-12-10 和 `oh-franklin` 的 2025-01-06 是按条文规则得出的，没有就职记录。
5. **筛选里没有来源的排除。** 18 个州（AZ、FL、GA、IL、IN、MA、MD、MI、MN、MO、NC、NY 除纽约市、OK、OR、TN、TX、UT、VA）的整州排除靠的是执行者的一般知识，记录里标了“无来源”。按规则，没有官方来源的城市不能加入，所以这只可能造成漏收，不会造成错收。
6. **三个未解决的城市。** Huntington Beach（民选，但没有官方来源说明它起诉州法轻罪）、Oakland（民选，是否起诉轻罪不明）、Bentonville（起诉轻罪，是否民选不明）。本轮都没有加入。
7. **加州民选 City Attorney 的清单**来自加州城市联盟 2022 年的报告，转引自 San Diego 的官方分析报告。2022 年之后的变化没有查。
8. **Los Angeles 是否拆分 City Attorney 办公室。** 2026 年宪章改革委员会提过把它拆成任命的民事办公室和民选的检察官。11 月的八项市提案标题都没有提到，但提案 EE 的标题含“其他治理方面的修改”，从标题排除不了。
9. **译文。** 四条新术语没有一条对照过官方材料（三份官方词汇表都没有读到），全部是模型的判断。把握最低的是 Hmong、Ilocano、Khmer、Thai、Telugu、Tamil，其次是波斯语（“市”和“县”的用词接近）和乌尔都语。Filipino 和 Ilocano 的四条术语保留英文。
10. **新基础档选区。** `il-champaign` 和 `mi-oakland` 的现任者取自 2024 年的认证结果，没有读办公室页面。伊利诺伊和密歇根的投票方式大多未核实。`oh-franklin` 的总票数未核实，报告没有印总数。
11. **第二轮评审记录第 7 节的各项**照旧。

## 9. 已知风险

1. **2027 年 1 月有 8 个选区换人。** 1 月 1 日：`tx-dallas`、`tx-tarrant`、`wa-pierce`、`wa-clark`、`nc-wake`。1 月 4 日：`mn-hennepin`、`md-baltimore`。1 月 6 日：`ma-norfolk`。页面只在重新构建时切换，而 `deploy-pages` 只在推送和手动触发时运行，没有定时。1 月初如果没有任何推送，页面会停在旧的现任者上。
2. **按规则得出的起始日可能与实际不符。** 华盛顿的条文有例外（认证晚于 1 月 1 日时，任期从继任者具备资格时开始），当选人也可能推迟宣誓。`promote` 步骤的 PR 说明要求审核人对照办公室页面确认，这一步不能省。
3. **`tx-dallas` 的当选人姓名来自未认证的报告。** 她是选票上唯一的候选人，实质风险很小，但不符合方案第 3.1 节“认证结果”的要求。修复包会再找一次。
4. **Long Beach 的 `incumbent.how`。** 现在写“选举产生”，指 2022 年。12 月 15 日开始的新任期来自市议会的任命（只有一人获提名，“如同当选”）。页面没有说明这一点。
5. **Redondo Beach 的页面很薄。** 市书记官自己办理 3 月的选举，县的投票方式不适用，所以投票方式和多数链接显示“尚未核实”。
6. **`links.city_clerk` 不显示。** 三个城市的 `voting` 文件里有市书记官选举页面的链接，但模板只渲染七种固定的链接。要显示得改模板并加 22 种语言的文字。
7. **城市页上的州选举链接。** 城市页的办公室事实不回退到州表，但“如何投票”一节仍显示州选举机构的链接。lead 认为这是投票帮助，保留。
8. **流水线的 `--ids` 过滤。** `--ids ca-los-angeles-city` 也会选中 `ca-los-angeles`，因为过滤按前缀匹配（为候选人 id 设计）。对 `promote` 的影响只是多检查一个文件。
9. **分数文件。** 校验器不拒绝给仅轻罪职位的死刑或未成年人移送两项打分的文件。页面这两行照样显示“不适用”，流水线也会写 na，但手工改过的文件可能让综合值把这两项算进去。本轮没有任何城市的分数文件。
10. **城市的“票数可能有多大影响”一节**用的是全市的合格选民数。Los Angeles 2026 年的差距（386,074 票）大于全市亚裔合格选民数，页面显示 123.2%。数字没有错，读者可能觉得奇怪。
11. **第二轮评审记录第 8 节第 2 到 9 条**照旧。

## 10. 所有者要做的事

1. **2027 年 1 月的现任者提升。** 1 月 7 日之后做一次：在 GitHub 上手动运行 `monthly-update`，步骤填 `promote`（或在本地运行 `python scripts/update/run.py --only promote`），然后对照 PR 里 “Officeholder changes” 列出的 8 个办公室页面，确认新任者确已就任，再合并。合并会触发部署。在此之前，1 月 1 日、4 日、6 日之后各手动触发一次 `deploy-pages`，页面就会按时切换。也可以让 lead 给 `deploy-pages` 加一个每日定时，这样不用手动触发。详见 `docs/operations.md` 第 13 节。
2. 决定 Redondo Beach 要不要保留。它不在所有者点名的四个城市里，是筛选发现的，目前是基础档。不要的话，删掉 `scripts/census/crosswalk.json` 的 `city_offices` 里它那一条，重跑 census 构建，再删它的三个数据文件。
3. 确认 Marissa Roy 已就任 Los Angeles City Attorney（看办公室页面是否更新）。没有就任就告诉 lead。
4. 决定 Long Beach City Prosecutor 的“上任方式”在 12 月 15 日之后怎么写：保持“选举产生”，还是改为任命并加一句说明。
5. 过目新增的英文文字（方案附录 B）：案件范围、城市页的范围说明、候任一行、首页的城市说明、指数的两条说明，以及方法页的“City prosecutors”一节。
6. 过目简体和繁体的四条新术语：City Attorney 译“市政律师／市政律師”，City Prosecutor 译“市检察官／市檢察官”，misdemeanor 译“轻罪”，felony 译“重罪”。
7. 母语者审校时把四条新术语加进清单，顺序仍是 Hmong、Khmer、Ilocano，然后 Telugu、Tamil、Thai。清单在 `docs/data-notes/round3-i18n.md`。
8. 决定三个未解决的城市（Huntington Beach、Oakland、Bentonville）要不要再查。`docs/data-notes/round3-city-screen.md` 第 6 节写了每个城市还缺什么证据。
9. 决定待补选区怎么办。修复包做完后还会有大约 30 个待补，分三类：
   - 方案定为本轮不做的 20 个：`or-clackamas`、`ny-rockland`、`tn-shelby`、`ok-tulsa`、`mn-washington`、`in-hamilton`、`ca-santa-cruz`、`wi-waukesha`、`nc-district-18`、`mi-ingham`、`ca-el-dorado`、`oh-warren`、`in-tippecanoe`、`mn-scott`、`ar-benton`、`wi-marathon`、`ny-oneida`、`in-monroe`、`wi-sheboygan`、`in-bartholomew`。
   - 纽约四个县：`ny-nassau`、`ny-tompkins`、`ny-suffolk`、`ny-monroe`。脚本和浏览器都取不到认证票数，需要有人到各县选举委员会的网站人工查找，或者写信索取，或者放弃。
   - 官方网站拒绝访问或在维护的五个：`ca-sutter`、`ca-san-bernardino`、`ca-ventura`、`tx-brazoria`、`ca-santa-barbara`。过一段时间可以重试。
10. 决定要不要在城市页显示市书记官的选举页面链接（第 9 节第 6 条）。
11. 第二轮评审记录第 9 节的事项照旧：注册账号和建仓库、母语者审校、每月查看纽约和弗吉尼亚 2027 年的日程是否公布。统计收集端继续关闭，等 IRB 的认定。

## 修复结果

两个修复包各自填写下面自己的小节，不改本文件的其他部分。

### r3-fix-history

抓取 18 次，笔记在 `docs/data-notes/round3-fix-history.md`。wa-clark 补了 2018 年（无对手，133,503 票）和 2014 年（有竞争，Golik 63,955 对 Townsend 53,705）两场大选，来源是州务卿托管的县结果页。il-champaign 补了 2020 年（无对手）和 2016 年（有竞争，Rietz 49,103 对 Vargas 36,471）两场大选；2024 年 3 月初选没有找到文件，未查。两处 `incumbent: true`（Golik 2014、Rietz 2016）依据新闻报道，需要抽查。pa-montgomery 没有写文件：选举机构页面（电话 610-278-3280）已读，但上一个包读过的 2023 年 PDF 网址没有留下记录，4 次用完，达不到最低内容。nc-wake 的写入票 PDF 里没有地方检察官一项，文件未改，占比低于 5% 没有直接证实。tx-dallas 的页面上没有认证的 canvass，文件未改。验收命令全部通过：数据校验 0 个错误、0 个警告；Python 测试 228 项通过；`tests/` 123 项通过；`worker/test/` 18 项通过；多语言检查、严格构建（2488 个页面，输出在项目之外）和 census 的 `--check` 均无问题。

### r3-fix-light-rest

抓取 25 次，笔记在 `docs/data-notes/round3-fix-light.md`。只完成了 ut-salt-lake：2026 年大选 Sim Gill 245,053 票对 Kent Davis 136,653 票，取自县书记官的认证文件，Gill 连任所以没有写候任记录；电话 385-468-7400 取自县书记官联系页，州级规则没有可抄的，写未核实。ca-placer、ca-stanislaus、ca-kern、fl-sixth-circuit 没有写任何文件：前两个的最近一场无对手，回溯的 2018 年结果一个被 403 拦住、一个在 6 次用完时还没读；kern 的县选举网站 403；fl 的回溯三个周期在 6 次内不可能完成。ca-stanislaus 已读到现任者（Jeff Laugero）、2028 年周期（县官方名单）和电话，只差 2018 年一页，笔记里列了网址，建议下次优先补。州级只新增一条佛州任期 4 年（宪法第五条第 17 款），见笔记第 4 节。

验收命令全部通过：数据校验 0 个错误、0 个警告；Python 测试 228 项通过；`tests/` 和 `worker/test/` 退出码为 0；多语言检查无问题；严格构建 2488 个页面（输出在项目之外）；census 的 `--check` 显示 up to date。

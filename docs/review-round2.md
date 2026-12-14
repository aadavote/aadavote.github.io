# 第二轮评审记录

日期：2026-12-13。评审人：lead。依据：`docs/plan.md`、`docs/plan-round2.md` 和所有者为第二轮定的五件事。

## 1. 结论

结论是“修复后可上线”。改名、网址、六种新语言和 32 个选区的核实都已到位，全部严格检查通过，隐私检查没有发现问题。70 个待补选区里有 30 个做了 light pass，另外 40 个仍显示 “data pending”。

上线前还要处理一个问题：30 个基础档选区里有 10 个只记了无竞争的场次，页面却写着“此前三个周期没有找到有竞争的选举”，而执行者其实没有往前查。至少 Dallas 的这句话是错的。这件事交给一个修复包（第 6 节）。

## 2. 本轮改了什么

- **名称和网址。** 英文站名是 “Asian American DA Vote Guide”，各语言译名的意思都是“面向亚裔选民的地方检察官选举投票指南”。`config/site.json` 的默认地址是 `https://aadavote.github.io/`，环境变量照旧可以覆盖。`LICENSE` 和 `LICENSE-CONTENT.md` 的版权方是 “Asian American DA Vote Guide contributors”。日历 UID 后缀、包名、Worker 名称和 User-Agent 没有改。
- **About 页。** 新增 “Who the guide is for” 一节。列举语言的句子由构建时按 `config/languages.json` 生成。
- **语言。** 新增 Hmong（White Hmong，RPA 写法）、Khmer、Ilocano、Thai、Telugu、Tamil，每种都有完整的 `ui.json`（404 个 key）、`rubric.json`、四篇长文和 59 条术语。站点现在是 22 种语言。
- **日期。** 所有语言都用公历。波斯语页面由波斯历改为公历，泰语年份显示 2027 而不是 2570。Hmong 和 Ilocano 的月份名写在 `config/languages.json` 的 `intl` 字段里，因为 Node 没有这两种语言的数据。
- **覆盖层级。** 名单页的状态分成 Full guide、Basic information、Pending 三档。基础档页面在页首有一条说明，候选人一节写“尚未研究”。月度流水线对基础档只核实日期。
- **数据。** 32 个第一阶段选区补了一轮官方来源（第 4 节）。新增 30 个基础档选区，每个有 `elections`、`voting`、`candidates` 三个文件。
- **文档。** `README.md` 和 `docs/operations.md` 按新名称、新网址、三档覆盖和母语者审校顺序改过。

构建结果：2,378 个 HTML 页面，2,244 个 .ics 文件（上一轮是 1,730 和 1,632）。

## 3. 本次评审跑了什么

| 检查 | 结果 |
|---|---|
| `python -B scripts/validate_data.py --strict` | 0 错误，0 警告 |
| `python -B scripts/census/build_jurisdictions.py --vintage 2024 --check` | up to date，102 个选区 |
| `python -B -m unittest discover -s scripts -p "test_*.py"` | 165 个测试通过 |
| `node --test tests/` | 104 个通过 |
| `node --test worker/test/` | 18 个通过 |
| `node build/tools/i18n-check.mjs --strict` | 22 种语言全部 0 missing、0 stale、0 errors |
| 严格构建到项目外的临时目录 | 成功，2,378 页 |

以上在 lead 改完第 5 节的问题之后又全部重跑了一遍，结果相同。

### 3.1 页面与语言

在 375×812 的视口里打开了这些页面：`hmn/j/ca-los-angeles`、`th/j/ca-los-angeles`、`ta/j/ca-los-angeles`、`ilo/j/ca-los-angeles`、`km/j/il-cook`（基础档）、`ta/j/or-washington`（基础档）、`te/places`、`hmn/methodology`、`ar/j/ca-los-angeles`。

- 每页的 `scrollWidth` 都等于 375，没有横向滚动。表格都在可横向滚动的容器里，没有被截断的文字。
- 语言切换器列出 22 种语言，各一次，用的是本语言的名称。展开后的列表高 566 像素，可以滚到最后一项，按 Escape 或点击列表外面都能关上。
- Thai、Khmer、Tamil、Telugu 页面用的是各自的系统字体栈和加大的行高。
- 基础档页面的页首说明和“候选人尚未研究”都以该语言显示。名单页的筛选统计是 32 个完整、30 个基础、40 个待补。
- 六种新语言的页面里没有回退成英文的界面文字。回退机制本身由 `tests/i18n.test.mjs` 覆盖（缺 key 或译文过期时显示英文并加 `lang="en"`）。根路径跳转实测：`hmn-US`、`mww`、`hnj-Latn` 都到 `hmn`，`km-KH`、`th-TH`、`te-IN`、`ta-LK`、`ilo-PH` 各到自己的语言，不认识的语言到 `en`。
- Ilocano 页面的日期显示为 “Disiembre 13, 2026”，Thai 显示为 “13 ธันวาคม 2026”。

### 3.2 旧名称和版权方

构建输出里没有 “District Attorney Election Guide”，也没有简体中文的旧站名。项目文件里旧名只出现在 `docs/plan.md`、`docs/review-phase1.md`（历史记录，按方案不改）和 `tests/round2.test.mjs`（检查旧名不再出现的测试）。版权方只有 “Asian American DA Vote Guide contributors” 一种写法。

### 3.3 隐私

- 项目文件里没有盘符路径、用户目录、同步盘目录名、姓名、学校或雇主。唯一含本机路径的文件是 `.claude/launch.json`，它是本地预览配置，已在 `.gitignore` 里，不会进仓库。
- 邮箱只有占位地址（`a@example.org`、`noreply@anthropic.com`）和 `docs/operations.md` 里 GitHub noreply 地址的格式说明。
- 构建输出不加载任何第三方脚本、样式、字体或图片。CSS 里没有 `@font-face`、`@import`、`url()`。
- 项目里没有 `__pycache__`、`node_modules` 或构建输出。

### 3.4 抽查事实

本轮新核实的事实，对照所引页面查了 6 项，全部一致：

| 事实 | 来源 | 结果 |
|---|---|---|
| 纽约 2027 年初选 6 月 22 日、大选 11 月 2 日、大选登记截止 10 月 23 日 | NYS BOE 的 Registration and Voting Deadlines 页 | 一致 |
| `nv-clark` 官方语言 es、tl | Clark County 的 Minority Language Requirements 页 | 一致 |
| 马里兰证件规则（多数选民不需出示证件） | 州选举委员会页面写明只有部分首次投票者会被要求出示 | 一致 |
| 得州没有普通的网上登记（网上填表后要打印、签名、邮寄） | VoteTexas | 一致 |
| `ny-kings` 的 Section 203 语言 es、zh | 2021 年联邦公报认定 | 一致 |
| `mn-ramsey` 的 Section 203 语言 hmn | 同上 | 一致 |

light pass 的选举结果查了 6 场，票数全部与来源一致：`il-cook` 2024 年大选（1,315,970 / 551,617 / 86,174）、`tx-tarrant` 2026 年大选（313,085 / 398,179）、`mn-hennepin` 2026 年大选（258,056 / 249,380）、`md-baltimore` 2026 年民主党初选（45,988 / 16,828 / 22,680）、`ga-fulton` 2024 年大选（355,894 / 166,427）、`va-henrico` 2023 年大选（66,928 / 41,119）。

另外读了两条法条来裁决执行者提出的不一致：Minn. Stat. 382.01 写明 county attorney “1918 年大选选出，此后每四年改选”；RSMo 56.010 写明 prosecuting attorney “1982 年及此后每四年”。按方案第 6.3 节，这样的条文可以把下次选举年份标为已核实。

## 4. 32 个第一阶段选区：核实前后

| 文件 | 核实前（已核实 / 未核实） | 核实后（已核实 / 未核实） |
|---|---|---|
| `data/elections/`（32 个） | 562 / 226 | 603 / 191（另有 4 个 secondary） |
| `data/voting/`（32 个） | 415 / 129 | 506 / 38 |
| `data/states.json`（全表） | 102 / 106 | 120 / 88 |

第一阶段涉及的 11 个州在州表里的 88 个字段现在全部已核实。

`elections` 里剩下的 191 个未核实值是这样分布的：

- 未来场次的日期 57 个、关键日期 20 个。多数是官方还没公布的日期，按设计保持未核实。弗吉尼亚 2027 年 11 月的登记、提前投票和邮寄选票截止日就在其中，州选举部门到 2026-12-13 只公布了 2026 年的截止日。
- 历史场次的 `total_votes` 25 个，官方报告没有印总数，页面用候选人得票之和代替。
- `incumbent.since` 20 个、`incumbent.how` 6 个。办公室页面一般不写就任日期。
- `term_limit_code` 18 个、`term_years` 10 个。主要是加州的 charter county（没有读县宪章），以及马里兰、内华达、得州、华盛顿等州。
- `next_election.cycle` 17 个，是按任期推算的年份，没有找到写明年份的法条或官方日历。
- 其他 18 个：个别候选人票数、登记选民数、`wa-king` 和 `ca-san-francisco` 的选举制度等。

`voting` 里剩下的 38 个：语言协助链接 15 个，drop box 7 个（纽约四个区和得州），官方语言 5 个，当日登记 4 个（纽约），其余是零散的链接，以及 `va-prince-william` 选举办公室的网址和电话（该县网站对三种取页方式都拒绝访问）。

方案第 5.1 节的第 5 步（历史结果缺口）只做了马里兰 2026 年初选日期，第 6 步没有做。这两步在预算紧张时本来就排在最后。

纽约州 2027 年政治日历到 2026-12-13 还没有公布。`ny-queens` 和 `ny-richmond` 的初选日、大选日、登记截止日取自州选举委员会的其他页面。提前投票的起止日（10 月 23 日至 31 日）取自“在提前投票点交回选票”的时间段，不是一条明确标为提前投票期的文字，日历公布后要复核。

## 5. 其余 70 个选区的 light pass

30 个选区达到基础档：

- 西部和得州 10 个：`wa-snohomish`、`ca-yolo`、`tx-denton`、`or-washington`、`tx-williamson`、`az-maricopa`、`tx-dallas`、`ca-riverside`、`tx-tarrant`、`wa-pierce`。
- 东部和南部 11 个：`va-henrico`、`va-montgomery`、`ma-norfolk`、`ma-suffolk`、`ma-northwestern`、`ga-forsyth`、`ga-fulton`、`ga-dekalb`、`md-baltimore`、`md-prince-george-s`、`md-frederick`。
- 中西部 9 个：`il-dupage`、`il-cook`、`mn-hennepin`、`mi-wayne`、`il-lake`、`il-will`、`mi-macomb`、`mo-st-louis`、`mi-washtenaw`。

40 个仍是待补：

- 6 个试过后放弃：`ca-sutter`、`ca-san-bernardino`、`ny-nassau`、`il-champaign`、`mi-oakland`、`oh-franklin`。原因都是官方结果页拒绝脚本访问、在维护，或者文件链接失效。
- 34 个没有开始，因为三个包都做到了 90 次抓取的上限。纽约其余 5 个选区还有一个共同障碍：州选举委员会的结果页对脚本返回 403。

方案预计完成 36 到 45 个，实际 30 个。差额主要来自猜测网址的失败请求。

这 30 个选区的数据里，`elections` 有 315 个已核实、164 个未核实，`voting` 有 311 个已核实、199 个未核实。未核实的多是州表里还没核实的州级事实（15 个州还有 88 个字段）和县一级的语言、drop box 信息。

## 6. lead 直接修掉的问题，和一个修复包

### 6.1 直接修掉的

1. **“跳到主要内容”链接在窄屏上露出一截。** 这个链接靠固定的负偏移藏在页面上方，Tamil 等语言的译文在 375 像素宽时折成多行，下半截露在页眉上。`src/assets/site.css` 改为按链接自身高度上移。
2. **佐治亚三个基础档选区的登记链接指向别的县。** `ga-fulton`、`ga-dekalb`、`ga-forsyth` 的 “register” 链接是 Gwinnett County 的页面。已改为州表里已核实的州务卿网上登记入口。
3. **`README.md` 的语言一节过期。** 还写着六种新语言“待加入”。已改为 22 种语言全部在线。
4. **`mn-ramsey` 和 `mn-hennepin` 的下次选举年份状态不一致。** 两者引的是同一条法条，一个标已核实，一个标未核实。读过条文后把 `mn-ramsey` 的 2030 改为已核实。
5. **俄勒冈的 `partisan`。** 执行者从一个县的结果报表没有党派标记推断为 `false`。ORS 249.002 明确把 district attorney 列为 nonpartisan office，已把这条法条加为来源，并回填到 `data/states.json`。
6. **`docs/operations.md` 第 10 节**加了一句，指向两份翻译研究记录里列出的没有把握的词语，审校者可以拿来当清单。

州表的回填只有俄勒冈这一项。三个 light 包交回的州级事实很少：东部包没有读 PA、NC、FL、TN 的任何页面；亚利桑那的 `partisan` 只有一个县的报表为据，没有回填。

### 6.2 修复包 `r2-fix-history`

10 个基础档选区的 `history` 只有无竞争的场次：`tx-dallas`、`tx-williamson`、`wa-snohomish`、`or-washington`、`il-dupage`、`il-will`、`ga-dekalb`、`ga-forsyth`、`ma-northwestern`、`md-frederick`。方案第 6.3 节要求这种情况往前找最近一次有竞争的场次，最多三个周期，或者改记有竞争的初选。执行者多数没有往前查。页面因此显示“此前三个周期没有找到有竞争的选举”，这句话对没有查过的选区不成立。`tx-dallas` 最明显：现任者在 2026 年的党内初选落败，那场初选没有记录。

修复包逐个补查这 10 个选区，并顺带处理两件小事：`tx-dallas`、`tx-denton`、`tx-williamson` 的票数来自选举夜报告或 “Unofficial Final”，要换成认证结果；佐治亚三个选区的投票方式引用的是 Gwinnett County 的页面，能找到州级来源就换掉。

## 7. 还没有核实的，和原因

- **译文。** 21 种译文全部是机器翻译，没有母语者看过。把握最低的是 Hmong、Khmer、Ilocano，其次是 Tamil、Telugu、Thai。Khmer、Thai、Telugu、Tamil 只对照过加州州务卿的一两页材料，检察官职位名称、保释、分流、量刑等词是模型的判断。Hmong 的星期缩写用的是英文，Ilocano 的月份名只有四个对照过夏威夷的官方材料。具体词语列在 `docs/data-notes/round2-i18n-a.md` 和 `round2-i18n-b.md`。
- **Hmong、Khmer、Telugu、Tamil 里 State's Attorney 和 State Attorney 分不开。** 两个职位名在这些语言里译法几乎相同。
- **任期限制写 `none` 的 12 个选区。** 加州的依据是 Legislative Analyst 的明文；佐治亚、弗吉尼亚、纽约、马萨诸塞是对条文全文的解读，方案允许这样做，研究记录里注明了。
- **Section 203 语言是下限。** `ny-kings`、`ny-new-york`、`tx-fort-bend`、`mn-ramsey` 的官方语言取自 2021 年联邦公报，县里实际提供的语言可能更多。新一期认定到 2026-12-04 还没有刊出。
- **基础档的若干结果不是认证文件。** `il-lake` 取自县书记官的结果系统，没有确认是认证版；`mi-macomb` 的全县票数是 308 个选区行的合计。
- **基础档里各州的投票方式。** 伊利诺伊、密歇根、密苏里的州选举网站没有读到，这三个州 8 个选区的投票方式和多数链接是未核实。

## 8. 已知风险

1. **2027 年 1 月有 6 个选区换人。** `tx-dallas`（Givens）、`tx-tarrant`（Burks）、`wa-pierce`（Schnepf）、`mn-hennepin`（Frazier）、`md-baltimore`（David）、`ma-norfolk`（Perkins）的当选人就任之前，页面上的现任者仍是原来的人，历史结果里能看到谁赢了。就任后要更新，否则页面会过时。`ca-yolo` 和 `va-montgomery` 的现任者是 2026 年新上任的，上任方式和日期还没有查到。
2. **内华达的选民证件规则可能变。** `nv-clark` 现在记的是签名比对。2024 年的选民证件修宪案如果在 2026 年第二次表决通过，规则和生效日期都要重查。
3. **得州的网上登记。** 记为“没有”，但换领驾照时可以在网上登记，页面没有说明这一点。
4. **夏威夷的“查询登记状态”链接**指向县选举办公室名录，因为该州没有网上查询工具。读者点进去看到的不是查询页。
5. **亚利桑那的证件规则没有对应的代码**（一张带照片的证件或两份不带照片的文件），`az-maricopa` 的这一项留空。要支持的话得加一个取值和 22 种语言的文字。
6. **马萨诸塞的 `total_votes` 两种口径。** `ma-middlesex` 填了总数，三个基础档选区留空，因为州数据库的总票数含空白票。
7. **Hennepin 的 top-two 初选**有两人晋级，校验器只允许标一个胜者，文件里只标了得票最高的一位。
8. **404 页面用绝对网址**加载样式和脚本，默认指向 `https://aadavote.github.io/`。部署到别的地址时必须设置 `SITE_BASE_URL`，`deploy-pages` workflow 已经这样做。
9. **`aadavote` 这个账号名**在 2026-12-13 无人使用，但没有保留，注册时可能已被占用。

## 9. 所有者要做的事

1. 注册 GitHub 账号 `aadavote`，建公开仓库 `aadavote.github.io`，步骤见 `docs/operations.md` 第 1.1 节。账号名被占用就告诉 lead。
2. 过目各语言的站名，至少看简体“亚裔选民地区检察官选举投票指南”和繁体“亞裔選民地區檢察官選舉投票指南”。
3. 过目 About 页新增的 “Who the guide is for” 一节，以及四条新的英文界面文字（“Full guide”、“Basic information”、基础档页首说明、“候选人尚未研究”）。
4. 确认是否同意波斯语和泰语页面改用公历。
5. 找母语者审校，顺序是 Hmong、Khmer、Ilocano，然后 Telugu、Tamil、Thai，做法见 `docs/operations.md` 第 10 节。
6. 决定剩下的 40 个待补选区要不要再做一轮 light pass，以及哪些基础档选区值得升级为完整研究（做法见 `docs/operations.md` 第 11 节）。纽约的 6 个选区需要有人在浏览器里打开州选举委员会的结果页。
7. 决定三个显示问题：Section 203 的语言要不要写成“至少提供这些语言”；加州按 §14201 只在部分投票点提供参考选票的语言，要不要和正式选票语言分开显示；得州网上登记要不要加一句说明。
8. 2027 年 1 月各地就任之后，运行一次月度更新，或者让 lead 更新第 8 节第 1 条的 6 个选区。
9. 每月看一次纽约州 2027 年政治日历和弗吉尼亚 2027 年 11 月的截止日是否公布。
10. 第一轮评审记录第 8 节的其余事项照旧。

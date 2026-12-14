# 第二轮方案（plan-round2.md）

版本：2026-12-13。本文件是第二轮全部执行者的共同依据，与 `docs/plan.md` 一起读。两者不一致时以本文件为准。正文用简体中文，标识符、字段名、路径和命令用英文。路径一律相对项目根目录。`docs/plan.md` 开头的隐私规则继续有效：任何项目文件都不得出现所有者的姓名、邮箱、学校或雇主，也不得出现本机绝对路径。

## 1. 本轮范围

第一轮结束时的基线（lead 在 2026-12-13 复跑）：102 个选区，其中 32 个有深度选举数据；16 种语言；`validate_data.py --strict` 0 错误 0 警告；Python 测试 108 个，`node --test tests/` 88 个，Worker 测试 18 个，全部通过；严格构建 1,730 个 HTML 页面、1,632 个 .ics 文件。

所有者为第二轮定了五件事：

1. 站名改为 “Asian American DA Vote Guide”，网址为 `https://aadavote.github.io/`。
2. 新增六种语言：Hmong、Khmer、Ilocano、Telugu、Tamil、Thai，与现有 15 种译文同等完整。
3. 对第一阶段的 32 个选区做一轮核实，把选民会用到、目前仍是 `unverified` 的字段从官方来源补上。
4. 其余 70 个选区做一次 light pass，成本可控的前提下尽量多加，做不完的保持 “data pending”。
5. 市检察官仍按 `docs/plan.md` 第 17 节留在后续阶段，本轮不做。

## 2. 改名与网址

### 2.1 名称

- 英文站名：`Asian American DA Vote Guide`，写在 `i18n/en/ui.json` 的 `site.name`。英文首页的说明文字第一次出现 DA 时写全称 “District Attorney (DA)”。
- 译名规则：表达的意思是“面向亚裔选民的地方检察官选举投票指南”。“DA” 一律展开为该语言在 `i18n/glossary.json` 里已有的 District Attorney 用词，“Asian American” 用术语表里已有的用词。译名不能读成“亚裔检察官的指南”，必要时加上“选民”一词。简体中文的参考写法是“亚裔选民地区检察官选举投票指南”，执行者可以在不改变意思的前提下缩短。
- `i18n/glossary.json` 新增一条 `Asian American DA Vote Guide`，`note` 写明上面的规则，各语言的值与该语言 `site.name` 完全一致。
- 各译文的 about 页在第一次出现译名时括注英文站名，方便读者按英文名搜索。
- 版权方：`LICENSE` 和 `LICENSE-CONTENT.md` 写 “Asian American DA Vote Guide contributors”，署名要求里的项目名同步修改。
- 面向读者的文字里不留旧名。`docs/review-phase1.md` 和 `docs/plan.md` 是历史记录，不改。

### 2.2 网址与配置

- 所有者将注册 GitHub 账号 `aadavote`，建用户站点仓库 `aadavote.github.io`。站点地址是 `https://aadavote.github.io/`，基路径是 `/`。lead 在 2026-12-13 请求 `https://github.com/aadavote` 得到 404，账号名当时无人使用，注册时仍要再确认。
- `config/site.json` 的默认值改为 `"base_url": "https://aadavote.github.io/"`、`"repo_url": "https://github.com/aadavote/aadavote.github.io"`。环境变量 `SITE_BASE_URL` 和 `GITHUB_REPOSITORY` 照旧覆盖配置，站内链接照旧全部用相对路径，所以站点仍可部署到任意地址。`deploy-pages` workflow 用实际仓库的值构建，账号名即使有变，线上输出也不会错。
- `docs/plan.md` 第 5.10 节说“账号名不必写进任何文件”，那是为了不暴露个人账号。`aadavote` 是项目自己的公开名称，可以写进配置和文档。
- 下列内部标识不改，因为它们不面向读者，改动只有风险：`config/site.json` 的 `uid_suffix`（日历事件的 UID 必须保持不变）、`package.json` 的 `name`、Worker 和 D1 的名称 `da-guide-analytics`、抓取脚本的 User-Agent、临时目录前缀。`package.json` 的 `description` 要改。
- Worker 的 `ALLOWED_ORIGINS` 默认取 `https://<owner>.github.io`，对用户站点正好是 `https://aadavote.github.io`，不需要改代码。

### 2.3 About 页的新增说明

`i18n/en/pages/about.md` 增加一小节，说明三点：本指南以亚裔选民为主要读者，覆盖亚裔居民占比较高的选区，分析里用的是亚裔合资格选民（年满 18 岁的公民）人数；在这些选区投票的任何人都可以使用本指南；本指南保持无党派，不背书、不推荐、不给候选人或政党排名。同一页里列举语言的那句话改用占位符 `{{translation_count}}` 和 `{{language_list}}`，由构建时按 `config/languages.json` 生成，以后增减语言不必再改各语言的 about 页。

## 3. 六种新语言

### 3.1 语言清单

`config/languages.json` 的最终顺序（共 22 项）：`en`、`es`、`zh-hans`、`zh-hant`、`ko`、`ja`、`vi`、`fil`、`ilo`、`hmn`、`km`、`th`、`hi`、`bn`、`pa`、`gu`、`te`、`ta`、`ur`、`ar`、`fa`、`pt-br`。

| code | bcp47 | endonym | dir | 说明 |
|---|---|---|---|---|
| `hmn` | `hmn` | Hmoob | ltr | White Hmong（Hmoob Dawb），RPA 拉丁字母写法 |
| `km` | `km` | ខ្មែរ | ltr | |
| `ilo` | `ilo` | Ilokano | ltr | |
| `te` | `te` | తెలుగు | ltr | |
| `ta` | `ta` | தமிழ் | ltr | |
| `th` | `th` | ไทย | ltr | |

每种新语言要交付的文件与现有译文相同：`i18n/<code>/ui.json`、`i18n/<code>/rubric.json`、`i18n/<code>/pages/{about,methodology,privacy,not-covered}.md`、`i18n/<code>/state.json`（由 `node build/tools/i18n-check.mjs --lang <code> --write-state` 生成），`i18n/glossary.json` 里每个术语的该语言译法，以及 `config/languages.json` 的一项。

**语言条目最后加。** 一种语言的全部文件写完、自查通过之后，才把它加进 `config/languages.json`，加完立刻跑该语言的严格检查。这样别的包同时在跑严格构建时不会因为半成品而失败。

### 3.2 日期、数字和复数（lead 实测发现的三个问题）

lead 在 Node 23 上实测 `Intl`：

- `hmn` 和 `ilo` 没有 ICU 数据，`Intl.DateTimeFormat.supportedLocalesOf` 返回空数组，格式化会悄悄退回构建机器的默认语言。构建结果因此随机器而变。
- `th` 默认用佛历，2027-11-02 显示为 “2 พฤศจิกายน 2570”。
- 现有的 `fa` 默认用波斯历，2027-11-02 显示为 “۱۱ آبان ۱۴۰۶”。这是第一轮遗留的问题。美国的官方选举材料只印公历日期，读者要拿页面上的日期去对照官方通知。

决定：

1. 所有语言的日期都固定用公历（locale 加 `-u-ca-gregory`）。`fa` 显示为 “۲ نوامبر ۲۰۲۷”，`th` 的年份显示为 2027。
2. `config/languages.json` 的条目可以带可选字段 `intl`：

```json
{"code": "ilo", "bcp47": "ilo", "endonym": "Ilokano", "dir": "ltr",
 "intl": {"format_locale": "en-US",
          "months": ["…12 个月份名…"],
          "weekdays_short": ["…7 个星期名缩写，从星期日起…"],
          "date_pattern": "{month} {day}, {year}",
          "date_weekday_pattern": "{weekday}, {month} {day}, {year}"}}
```

   有 `format_locale` 时，数字、百分比、时间、复数规则和语言名称都用它指定的 locale，不看机器默认值。有 `months`、`weekdays_short` 和两个 pattern 时，日期由这些值拼出。`hmn` 和 `ilo` 必须带完整的 `intl`，月份名和星期名由翻译包按该语言的通行写法填写。其余语言不带 `intl`。
3. `hmn` 和 `ilo` 的复数类别按 `en-US` 取 `one` 和 `other`。Hmong 没有单复数变化，两种形式可以写成一样。
4. 各语言页面上的数字一律用 `Intl` 的默认输出，译文里手写的数字用阿拉伯数字（0–9），不用高棉、泰、泰米尔或泰卢固数字，与美国官方多语言材料一致。

### 3.3 字体与断行

只用系统字体栈，不加载任何外部字体，CSS 里不出现 `@font-face`、`@import` 或 `url()`。起始取值如下，执行者可以调整：

| 语言 | `--font` | `line-height` |
|---|---|---|
| `km` | "Khmer Sangam MN", "Khmer MN", "Leelawadee UI", "Khmer UI", "Noto Sans Khmer", sans-serif | 约 1.9 |
| `th` | "Thonburi", "Sukhumvit Set", "Leelawadee UI", "Tahoma", "Noto Sans Thai", sans-serif | 约 1.75 |
| `te` | "Kohinoor Telugu", "Telugu Sangam MN", "Nirmala UI", "Gautami", "Noto Sans Telugu", sans-serif | 约 1.75 |
| `ta` | "Tamil Sangam MN", "Nirmala UI", "Latha", "Noto Sans Tamil", sans-serif | 约 1.7 |
| `hmn`、`ilo` | 沿用默认的拉丁字体栈 | 默认 |

Thai 和 Khmer 词与词之间不加空格，换行靠浏览器自带的分词。规则：

- 不用 `word-break: break-all`，它会在词中间甚至字符组合中间断开。表格单元格、卡片和页眉里加 `overflow-wrap: anywhere` 兜底，保证 375 像素宽的视口没有横向滚动。
- 译文里默认不手工插入零宽空格（U+200B）。检查时发现某个字符串撑破版面，才允许在词组边界插入，并在研究记录里列出改过的 key。
- 翻译包在 375×812 视口下检查首页、选区名单、一个数据完整的选区页（`ca-los-angeles`）、方法页（含 rubric 表格）和展开的语言切换器。判据：`document.documentElement.scrollWidth <= clientWidth`，表格没有被截断的文字。`km` 和 `th` 必查，`te` 和 `ta` 的词很长，也要查。
- 语言切换器从 16 项变成 22 项。在 375 像素宽的手机上，展开后要能完整滚动，不能遮住无法关闭。

### 3.4 其他要跟着改的地方

- 根路径跳转的语言映射：`hmn`、`mww`、`hnj` 都映射到 `hmn`；`ilo`、`km`、`te`、`ta`、`th` 按主语言子标签匹配。
- 选区页“官方提供你所用语言的材料”的判断现在只比较主语言子标签，`fil` 站点语言对不上数据里的 `tl`。改成按别名表比较：`fil` 对 `tl` 和 `fil`，`hmn` 对 `hmn`、`mww`、`hnj`，`zh-hans` 和 `zh-hant` 对 `zh`。
- `.github/ISSUE_TEMPLATE/translation-error.yml` 的语言下拉列表加上六种新语言。
- 测试里写死的 “16 种语言” 改成从 `config/languages.json` 读取。

### 3.5 翻译规则

`docs/plan.md` 第 9.5 节继续有效。补充：

- 六种新语言都是机器翻译，每页页脚照常显示机器翻译声明。
- **把握最低的三种是 Hmong、Khmer、Ilocano。** 可供模型参考的官方选举材料很少，Hmong 和 Ilocano 的书面选举用语也没有统一标准。`README.md` 和 `docs/operations.md` 要写明这三种最先需要社区里的母语者审校，其次是 Telugu、Tamil、Thai。
- 术语先定后译：先把 `i18n/glossary.json` 里全部术语的该语言译法定下来，再翻译界面和长文，全站用词一致。能找到官方多语言选举术语表或官方译文时照它用词（例如加州州务卿的 Khmer、Thai 材料，夏威夷选举办公室的 Ilocano 材料，明尼苏达州务卿的 Hmong 材料；这些是 lead 的记忆，执行者要自己确认页面存在）。每种语言查找官方用词最多 6 次抓取，找不到就按模型的最佳判断翻译，并在研究记录里注明该语言的术语没有对照过官方材料。
- 候选人姓名、官方机构名、网址不翻译。职位名称用该语言的通行译法，在长文里第一次出现时括注英文。
- 量表两端 “more lenient approach” 和 “stricter approach” 的译法必须中性，不带褒贬。
- 占位符 `{name}` 和 `{{name}}` 原样保留。Markdown 只用 `docs/plan.md` 第 5.11 节允许的子集。

## 4. 覆盖层级：light pass 选区在网站上怎么显示

### 4.1 决定

网站把选区分成三档，读者一眼能看出一个页面做到了什么程度：

| 档 | 判定 | 名单页的状态标签（英文） | 选区页 |
|---|---|---|---|
| 完整 | 有 `elections` 文件，且没有 `"coverage": "basic"` | Full guide | 与现在相同 |
| 基础 | `elections` 文件带 `"coverage": "basic"` | Basic information | 页首有一条说明；`candidates` 和 `index` 两节在没有候选人数据时显示“本选区的候选人和立场尚未研究”，不显示 “no candidates known yet”；其余各节照常按数据渲染，包括“所需票数” |
| 待补 | 没有 `elections` 文件 | Pending | 与现在相同 |

理由：light pass 没有查候选人，如果沿用 “no candidates known yet”，读者会以为查过而没有人参选。用数据文件里的一个显式字段区分，比用 `priority.phase1` 推断更直接：以后把某个选区升级为完整研究时，补齐数据后删掉这一行即可，不必动 Census 流水线生成的 `data/jurisdictions.json`。

### 4.2 数据契约

- `data/elections/<id>.json` 顶层可选字段 `coverage`，取值 `"full"` 或 `"basic"`，缺省为 `"full"`。`priority.phase1` 为 `true` 的选区不得写 `"basic"`（校验器报错）。
- 一个选区的 `elections`、`voting`、`candidates` 三个文件要么都有，要么都没有（严格模式下缺一报错）。
- `data/candidates/<id>.json` 的 `cycle` 在对应 `elections` 文件的 `next_election.cycle.v` 为 `null` 时可以写 `null`。模板和流水线都要能处理 `null`。
- 基础档文件的最低内容见第 6.3 节。达不到最低内容的选区不写任何文件，保持待补。

### 4.3 站点其他位置

- 名单页的状态筛选有三个值。如果统计事件里带这个状态值，客户端白名单、Worker 白名单和隐私页的字段表都要加上 `basic`；不带就不动 Worker。
- 方法页加一小节说明两档的区别：基础档只含最近一次有竞争的选举、现任者和官方投票链接。
- 月度更新流水线对基础档选区只跑日期核实这一步，不查候选人、证据，也不起草分数。所有者想让某个选区进入完整流程时，先把它升级为完整档。
- `README.md` 不写各档的选区数，数字以数据文件为准。

## 5. 32 个选区的核实

### 5.1 范围

现状：32 个选区的 `elections` 文件 562 个值已核实、226 个未核实；`voting` 文件 415 个已核实、129 个未核实；`data/states.json` 102 个已核实、106 个未核实。

未核实的值里，有一部分本来就不该现在填：`next_election.contests[].date` 61 个和 `key_dates[].date` 24 个多数是官方还没公布的未来日期；`history` 里的 `total_votes` 25 个是官方报告没有印出总数，页面已按 `docs/plan.md` 第 21 节第 3 条用候选人得票之和代替。这些保持 `unverified`，这是设计，不是缺口。

要补的字段，按下面的顺序做，预算不够时后面的顺延：

1. **2027 年的日期。** 弗吉尼亚四个选区（`va-fairfax`、`va-loudoun`、`va-arlington`、`va-prince-william`）的登记截止、提前投票起止、邮寄选票申请截止；纽约两个选区（`ny-queens`、`ny-richmond`）的全部日期。纽约州选举委员会的 2027 年政治日历可能已经公布，要重新查。只有官方页面上印出的日期才能写入，不按法条推算。
2. **投票方式和官方链接**（`voting` 文件）：`methods` 各项、`links` 各项、`election_office.phone` 和 `url`、`official_languages`。缺口集中在 `ga-gwinnett`、`ma-middlesex`、`mn-ramsey`、`tx-collin`、`tx-fort-bend`（州选举网站拒绝脚本访问），纽约四个选区的 drop box 和当日登记，`nv-clark`，马里兰两个选区的证件规则，夏威夷三个选区的登记查询链接，以及加州几个县的个别链接。
3. **职位事实**（`elections` 文件的 `office` 和 `incumbent`）：`term_years`（15 个，其中加州 12 个县可以用同一条州法）、`term_limit_code`（31 个）、`primary_access`（7 个）、`election_system`（2 个）、`incumbent.since`（20 个）、`incumbent.how`（7 个）。
4. **`data/states.json`** 里这 11 个州的 17 个未核实字段（CA、GA、HI、MA、NV、TX、VA、WA），多数与第 2、3 步用的是同一批来源。
5. **历史结果的缺口**：`tx-fort-bend` 2026 年的认证结果，`nv-clark` 2022 年的官方票数，`hi-kauai` 特别选举，`va-arlington` 2023 年大选，`ca-san-diego`、`tx-collin` 的个别票数，马里兰两个选区的场次日期，`ca-santa-clara` 2026 年初选票数复核。
6. **`next_election.cycle`**：18 个按任期推算的年份里，能找到法条或官方日历写明年份的，改为 `verified`。

### 5.2 规则

- 来源等级照 `docs/plan.md` 第 5.1 节。`verified` 只给官方来源：州或县的选举机构、法规或宪章原文、官方认证结果、联邦公报。
- **任期限制写 `none` 的条件。** 满足其一才能标 `verified`：官方来源明说没有任期限制；或者读了设立该职位并规定任期的条文全文（州宪法或州法，charter county 另加县宪章的相应条款），其中没有任期限制。后一种情况引用该条文，并在研究记录里注明这是对条文的解读。两者都做不到就保持 `unverified`。
- **`official_languages`** 优先用县选举机构自己列出语言的页面。找不到时，可以用 Census Bureau 的 Section 203 认定（联邦公报）和州一级的官方语言认定文件（例如加州州务卿按 Elections Code §14201 发布的各县语言清单；这是 lead 的记忆，执行者要确认文件存在）。
- 2026 年 11 月有选举的选区（`wa-king`、`tx-collin`、`tx-fort-bend`、`mn-ramsey`、`nv-clark`、`ma-middlesex`、`md-montgomery`、`md-howard` 等）：新当选者一般在 2027 年 1 月就任。就任之前不改 `incumbent`，在研究记录里列出“就任后要更新”的选区，交给月度流水线。
- 取页面的顺序：先 `curl`，再 WebFetch，最后用内置浏览器面板（工具名以 `mcp__Claude_Browser__` 开头，用 ToolSearch 加载）。用浏览器时自己用 `tabs_create` 开一个标签页，用完关闭；任何网站都不登录；不在投票地点查询之类的表单里填任何个人信息；cookie 提示选最少的选项。
- 每改一个文件，把它的 `last_reviewed` 改为当天日期，新来源的 `retrieved` 写实际取得日期。

## 6. 其余 70 个选区的 light pass

### 6.1 分组

70 个选区分布在 24 个州，按州分成三个包，州不重叠，所以文件归属不重叠。每组内按下面的顺序做。

| 包 | 州 | 选区数 | 处理顺序（括号里是 `priority.rank`） |
|---|---|---|---|
| `r2-light-west` | CA、WA、OR、AZ、UT、TX | 23 | `wa-snohomish`(32)、`ca-yolo`(36)、`tx-denton`(37)、`ca-sutter`(38)、`or-washington`(39)、`tx-williamson`(40)、`az-maricopa`(44)、`tx-dallas`(45)、`ca-riverside`(48)、`ca-san-bernardino`(49)、`tx-tarrant`(50)、`wa-pierce`(54)、`ca-ventura`(57)、`ca-kern`(64)、`ut-salt-lake`(66)、`ca-placer`(70)、`ca-stanislaus`(73)、`wa-clark`(75)、`tx-brazoria`(76)、`ca-santa-barbara`(78)、`or-clackamas`(80)、`ca-santa-cruz`(87)、`ca-el-dorado`(91) |
| `r2-light-east` | NY、MA、MD、VA、PA、GA、NC、FL、TN | 22 | 先做 `va-henrico`(79)、`va-montgomery`(101)，再按名次：`ny-nassau`(31)、`ga-forsyth`(34)、`ma-norfolk`(35)、`ny-tompkins`(43)、`ma-suffolk`(46)、`nc-wake`(53)、`ny-suffolk`(55)、`ga-fulton`(56)、`pa-montgomery`(58)、`fl-sixth-circuit`(60)、`md-baltimore`(65)、`ga-dekalb`(69)、`md-prince-george-s`(72)、`ny-monroe`(77)、`ny-rockland`(81)、`tn-shelby`(82)、`md-frederick`(86)、`nc-district-18`(89)、`ma-northwestern`(95)、`ny-oneida`(98) |
| `r2-light-central` | IL、MN、MI、OH、IN、WI、MO、OK、AR | 25 | `il-dupage`(33)、`il-champaign`(42)、`il-cook`(47)、`mn-hennepin`(51)、`mi-oakland`(52)、`oh-franklin`(59)、`mi-wayne`(61)、`il-lake`(62)、`il-will`(67)、`mi-macomb`(68)、`mo-st-louis`(71)、`mi-washtenaw`(74)、`ok-tulsa`(83)、`mn-washington`(84)、`in-hamilton`(85)、`wi-waukesha`(88)、`mi-ingham`(90)、`oh-warren`(92)、`in-tippecanoe`(93)、`mn-scott`(94)、`ar-benton`(96)、`wi-marathon`(97)、`in-monroe`(99)、`wi-sheboygan`(100)、`in-bartholomew`(102) |

弗吉尼亚的两个选区排在最前，是因为那里的 Commonwealth's Attorney 在 2027-11-02 改选，官方五年日历已经写明（`data/elections/va-fairfax.json` 引用了它），日历提醒马上用得上。这与 `docs/plan.md` 第 6.3 节对 `va-arlington` 和 `va-prince-william` 的处理一致。

### 6.2 软上限

- 每个包先做顺序里的前 12 个。每个选区最多 6 次抓取，用完还达不到第 6.3 节的最低内容就放弃，记入研究记录，做下一个。
- 做完 12 个时，如果累计抓取不到 60 次，可以按顺序继续，累计到 90 次抓取时停止。
- 没做的和放弃的选区不写任何文件，网站继续显示 “data pending”。三个包合计预计完成 36 到 45 个选区，其余留给下一轮或月度流水线。

### 6.3 每个选区写什么

**`data/elections/<id>.json`**（带 `"coverage": "basic"`）

- `office`：`term_years`、`partisan`、`election_system`、`primary_access` 照抄 `data/states.json` 里该州状态为 `verified` 的值，把它引用的来源对象原样复制到本文件的 `sources`。州表里未核实的，写 `{"v": null, "src": [], "status": "unverified"}`。`term_limit_code` 一律写未核实，除非顺手看到了官方说明。
- `incumbent.name`：来自该办公室或县政府的官方页面，或者官方认证结果加上办公室页面的印证。`since` 和 `how` 只在同一页面写明时填，否则未核实。
- `next_election.cycle`：只有官方来源或法条写明年份时才填，并标 `verified`，例如州宪法或州法规定“某年起每四年改选”，或者官方选举日历列出该职位。不按任期长度推算。找不到就写 `{"v": null, "src": [], "status": "unverified"}`，`contests` 和 `key_dates` 留空数组。年份已核实、且官方来源印出了大选日时，加一个 `general` 场次和一条 `election_day` 关键日期（格式见 `docs/plan.md` 第 5.4 节）。
- `history`：最近一个常规周期里决定该职位的那一场（通常是大选），数字取自官方认证结果或最终报告，每位候选人的得票都要有。如果大选无竞争而当选人所在政党的初选有竞争，改记那场初选，同时记下无竞争的大选。如果最近一个周期完全无竞争，记下它（`uncontested: true`），再往前找最近一次有竞争的场次，最多回溯三个周期。字段格式和 `decided_office`、`system` 等的含义见 `docs/plan.md` 第 5.4 节和第 21 节。
- 不做证据和候选人研究。

**`data/voting/<id>.json`**

- `election_office`：县选举机构的名称、网址和电话，来自县的官方页面。
- `links`：州一级的链接（`register`、`check_registration`、`polling_place_lookup`）照抄 `data/states.json` 里已核实的值；县页面上顺手能看到的链接一并填上；其余写未核实。
- `methods`：同一个州如果有第一阶段选区，照抄它的 `voting` 文件里属于全州统一规则、且已核实的项（`mail`、`early_in_person`、`election_day_in_person`、`online_registration`、`same_day_registration`、`id_rule_code`），引用同一个州级来源。`drop_boxes` 各县不一，只有州级来源说明全州都有时才照抄。没有第一阶段选区的州，每个州最多用 2 次抓取读州选举机构的官方投票说明页，据此填写并引用；这 2 次不计入单个选区的 6 次。
- `official_languages`：县页面写明时填，否则未核实。

**`data/candidates/<id>.json`**：`none_yet` 骨架，即 `"list_status": {"v": "none_yet", "src": [], "status": "unverified"}`、`"candidates": []`、`"sources": []`，`cycle` 与 `elections` 文件一致（未知时为 `null`）。

**最低内容。** 同时满足三条才写文件：现任者姓名有官方来源；`history` 里至少有一场符合上面要求的场次；县选举机构的网址已核实。

### 6.4 `data/states.json` 里其余 15 个州

AR、AZ、FL、IL、IN、MI、MO、NC、OH、OK、OR、PA、TN、UT、WI 在州表里还有 89 个未核实字段。本轮不单独为它们立项。light 包在自己的选区文件里核实到的州级事实（任期、是否政党提名、选举制度、州级链接），在各自的研究记录末尾用一个 JSON 代码块列出，格式为 `{"<州>": {"<字段路径>": {"v": …, "source": {…}}}}`。lead 在评审时把同一个州内各文件一致的值回填到 `data/states.json`。`data/states.json` 在执行阶段只归 `r2-verify` 一个包。

## 7. 工作包

| id | 内容 | 模型 | 依赖 | 归属路径 |
|---|---|---|---|---|
| `r2-site` | 改名、网址默认值、About 新增说明、六种新语言的代码支持（`intl`、字体、断行、跳转、别名）、公历修正、覆盖层级（校验器、模板、流水线）、相关英文文字、现有 15 种译文的增量、文档 | opus | 无 | `build/`、`src/`、`tests/`、`scripts/validate_data.py`、`scripts/test_validate_data.py`、`scripts/update/`、`worker/`、`.github/`、`config/site.json`、`config/languages.json`（只改字段规范，不加新语言）、`i18n/en/`、`i18n/<现有 15 种>/`、`i18n/glossary.json`（只加站名条目）、`README.md`、`LICENSE`、`LICENSE-CONTENT.md`、`package.json`、`docs/operations.md` |
| `r2-verify` | 第 5 节：32 个选区的核实和州表 | opus | `r2-site` | 第一阶段 32 个 id 的 `data/elections/`、`data/voting/` 文件，`data/states.json`，`docs/data-notes/round2-verification.md` |
| `r2-i18n-a` | Khmer、Thai、Hmong 三种译文，术语表里这三种语言的条目，375 像素检查 | sonnet | `r2-site` | `i18n/km/`、`i18n/th/`、`i18n/hmn/`、`i18n/glossary.json`、`config/languages.json`（只加这三项）、`src/assets/site.css`（只限 `:lang(km)`、`:lang(th)` 规则的微调）、`docs/data-notes/round2-i18n-a.md` |
| `r2-i18n-b` | Telugu、Tamil、Ilocano 三种译文，术语表条目，375 像素检查 | sonnet | `r2-i18n-a` | `i18n/te/`、`i18n/ta/`、`i18n/ilo/`、`i18n/glossary.json`、`config/languages.json`（只加这三项）、`src/assets/site.css`（只限 `:lang(te)`、`:lang(ta)` 规则的微调）、`docs/data-notes/round2-i18n-b.md` |
| `r2-light-west` | 第 6 节，西部和得州 | sonnet | `r2-verify` | 第 6.1 节所列 23 个 id 的 `data/elections/`、`data/voting/`、`data/candidates/` 文件，`docs/data-notes/round2-light-west.md` |
| `r2-light-east` | 第 6 节，东部和南部 | sonnet | `r2-verify` | 所列 22 个 id 的同类文件，`docs/data-notes/round2-light-east.md` |
| `r2-light-central` | 第 6 节，中西部 | sonnet | `r2-verify` | 所列 25 个 id 的同类文件，`docs/data-notes/round2-light-central.md` |

执行顺序：`r2-site` 先做。之后 `r2-verify` 和 `r2-i18n-a` 并行。`r2-i18n-b` 接在 `r2-i18n-a` 后面，因为两个包都要写 `i18n/glossary.json` 和 `config/languages.json`。三个 light 包接在 `r2-verify` 后面并行，这样能直接用刚核实的州级事实，也不必各自再去碰拒绝脚本访问的州选举网站。

几点说明：

- 现有 15 种译文的增量（站名、新增和改动的界面文字、about 和 methodology 的改动段落）量很小，交给 `r2-site` 一并完成。这样 `r2-site` 结束时仓库仍然通过全部严格检查，后面并行的包不会被过期译文挡住。
- `data/jurisdictions.json`、`data/excluded.json`、`data/rubric.json`、`data/evidence/`、`data/scores/`、`scripts/census/` 本轮没有包可以改。
- `docs/plan.md` 和本文件只归 lead。

## 8. 所有包共同遵守的规则

### 8.1 验收命令

在项目根目录运行。构建输出写到项目之外的系统临时目录，因为项目在同步盘里。

```sh
export PYTHONDONTWRITEBYTECODE=1
python scripts/validate_data.py --strict
python -m unittest discover -s scripts -p "test_*.py"
node --test tests/
node --test worker/test/
node build/tools/i18n-check.mjs --strict
T=$(mktemp -d) && node build/build.mjs --strict --out "$T/dist" && rm -rf "$T"
```

数据包（`r2-verify` 和三个 light 包）另外跑一次 `python scripts/census/build_jurisdictions.py --vintage 2024 --check`，确认没有误改名单。

### 8.2 环境

- Windows 加 Git Bash。项目路径含空格，命令里的路径要加引号。
- 不安装任何 npm 或 pip 包，项目里不出现 `node_modules`。结束前确认项目里没有 `__pycache__`、临时文件或构建输出。
- 写进项目文件的路径都是相对路径。`tests/privacy-scan.test.mjs` 会扫描本机路径和个人信息。
- 不做任何 git 操作。项目目录目前不是 git 仓库，首次提交由 lead 处理。

### 8.3 并行时的失败

别的包可能正在写自己的文件。严格检查失败、而原因只在别的包名下的路径时，过几分钟重跑一次；仍然失败就在报告里写明是哪个文件，不要去改别人的文件。

### 8.4 不编造

`docs/plan.md` 第 5.1 节的规则不变：数字、日期、人名都必须能在来源页面上找到，找不到就写 `null` 加 `unverified`。官方还没公布的未来日期保持未核实。

### 8.5 文字

写给人读的英文和中文（`README.md`、about 页、`docs/operations.md`、研究记录）动笔前加载 `natural-prose` skill 并照它写。网站文字保持中性、平实，用官方选民材料的语气。

### 8.6 报告

每个包结束时报告：改了哪些文件，验收命令的结果，没做完的项目和原因，需要 lead 或所有者决定的问题。数据包和翻译包另外把研究记录写进各自的 `docs/data-notes/round2-*.md`。

## 9. 预算

第一轮约用 270 万 token。第二轮的目标是总计不超过约 180 万，分配如下（软指标）：

| 项目 | 约计 |
|---|---|
| lead 规划 | 13 万 |
| `r2-site` | 28 万 |
| `r2-verify` | 38 万 |
| `r2-i18n-a`、`r2-i18n-b` | 各约 24 万 |
| 三个 light 包 | 各约 12 万 |
| lead 评审和回填州表 | 15 万 |

六种新语言的翻译量是固定的（每种约 55 KB 的源文本），所以可调的只有核实的深度和 light pass 的选区数。超支时先收紧 light 包的上限，再砍第 5.1 节的第 5、6 步。

## 10. 本轮给所有者增加的事

1. 用项目专用邮箱注册 GitHub 账号 `aadavote`，按 `docs/operations.md` 第 1.1 节打开邮箱隐私的两个选项，建公开的空仓库 `aadavote.github.io`（用户站点的仓库名必须与账号名一致），Pages 来源设为 GitHub Actions。账号名被占用的话告诉 lead，构建配置可以改。
2. 过目各语言的站名译法，至少亲自看简体和繁体中文。“AADA” 这个缩写也有别的机构在用，所以页眉始终显示全名。
3. 过目 about 页新增的那一小节英文。
4. 知悉一项改动：波斯语页面的日期由波斯历改为公历，泰语页面的年份用公历。不同意就告诉 lead。
5. 为新语言找母语者审校，顺序是 Hmong、Khmer、Ilocano，然后 Telugu、Tamil、Thai。审校者用 “Report a translation error” 表单或直接改 `i18n/<code>/` 下的文件。
6. light pass 做完后，决定哪些基础档选区值得升级为完整研究，以及剩下的待补选区是否放到下一轮。
7. 如果纽约州 2027 年政治日历在本轮核实时仍未公布，继续每月查看一次。
8. 第一轮评审记录第 8 节的其余事项照旧（`PRIVACY_DENYLIST`、Anthropic Console、IRB、日历订阅实测等）。首次提交时 git 的 `user.name` 用 `aadavote`，邮箱用该账号的 noreply 地址。

## 11. 本轮不做

- 市检察官（`docs/plan.md` 第 17 节的说明保持原样）。
- 候选人研究、证据和分数。这些等所有者发布站点、运行首次月度更新后再做。
- 自定义域名，以及统计收集端的部署。
- 70 个选区里超出 light 包上限的部分。

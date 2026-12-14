# r2-i18n-a 研究记录：高棉语、泰语、Hmong 语

日期：2026-12-13。三种语言的译文全部由模型机器翻译，没有母语者审校。每页页脚照常显示机器翻译声明。

## 1. 交付内容

- `i18n/km/`、`i18n/th/`、`i18n/hmn/`：`ui.json`（404 个英文 key 对应的译文；km 和 th 只有 `.other` 复数形式，hmn 的 `.one` 和 `.other` 相同）、`rubric.json`、`pages/` 下四篇长文、`state.json`。
- `i18n/glossary.json`：59 个术语（含站名条目）都加了 km、th、hmn 的值，其他语言的值没有动。
- `config/languages.json`：按 plan-round2 第 3.1 节的顺序加入 `hmn`、`km`、`th`（排在 `fil` 之后，`hi` 之前）。只有 `hmn` 带 `intl`。
- `src/assets/site.css`：没有改动。字体栈和断行规则 r2-site 已经写好，375 像素检查没有发现需要调整的地方。

## 2. 站名译法

| 语言 | 站名 |
|---|---|
| Khmer | សៀវភៅណែនាំការបោះឆ្នោតជ្រើសរើសព្រះរាជអាជ្ញាស្រុក សម្រាប់អ្នកបោះឆ្នោតជនជាតិអាមេរិកាំងអាស៊ី |
| Thai | คู่มือการลงคะแนนเสียงเลือกตั้งอัยการเขตสำหรับผู้ลงคะแนนชาวอเมริกันเชื้อสายเอเชีย |
| Hmong | Phau Qhia Pov Npav Xaiv Tus Kws Lij Choj Hauv Cheeb Tsam Rau Cov Neeg Pov Npav Es Xias Meskas |

三个站名的意思都是“面向亚裔选民的地方检察官选举投票指南”，“选民”一词放在“为……”的对象位置，不会读成“亚裔检察官的指南”。About 页第一次出现译名时都括注了英文站名。

## 3. 术语依据

查找官方用词的抓取次数：Khmer 1 次、Thai 1 次、Hmong 3 次（含一次被拦截），都没有超过每种语言 6 次的上限。

### 3.1 Khmer 和 Thai

对照的是加州州务卿的新选民页面（`https://www.sos.ca.gov/elections/voting-resources/voting-california/khmer` 和 `.../thai`，2026-12-13 读取）。从中确认的用词：

- Khmer：អ្នកបោះឆ្នោត（选民）、ការចុះឈ្មោះបោះឆ្នោត（选民登记）、កន្លែងបោះឆ្នោត（投票站）、ការិយាល័យបោះឆ្នោតខោនធី（县选举办公室）、បោះឆ្នោតតាមសំបុត្រ（邮寄投票）、ខោនធី（county，音译）。
- Thai：ผู้ลงคะแนนเสียง（选民）、ขึ้นทะเบียนเพื่อลงคะแนนเสียง（登记）、หน่วยเลือกตั้ง（投票站）、สำนักงานการเลือกตั้งประจำเทศมณฑล（县选举办公室）、ลงคะแนนเสียงทางไปรษณีย์（邮寄投票）、เทศมณฑล（county）、ผู้มีสิทธิเลือกตั้ง、วันเลือกตั้ง。

该页面只覆盖选民登记和投票的基本词汇。检察官职位名称、保释、分流、量刑等刑事司法术语，以及初选、决选等选举制度术语，这两种语言都没有对照过官方材料，是按最佳判断翻译的。

### 3.2 Hmong

对照了两份文件：

- 明尼苏达州务卿的语言服务说明（`https://www.sos.mn.gov/media/6265/2024_voter-language-access_v1_hmong-1.pdf`，2026-12-13 读取）。从中确认的用词：xaiv tsa（选举）、pov npav（投票）、Hnub Xaiv Tsa（选举日）、chaw pov npav（投票站）、cheeb tsam（district）。
- Hennepin County 的 Hmong 选民指南（`https://www.hennepin.us/-/media/hennepinus/residents/elections/voter-outreach/elections-voter-guide-hmong.pdf`，2026-12-13 读取）。它的拼写不是标准 RPA（xaivtsa 连写），只借用词汇：daim ntawv pov npav（选票）、teev npe（登记）、tus kws li choj（律师）、County attorney 译作“tus kws li choj rau county”。
- 明尼苏达州务卿网站的选民信息页面（`sos.state.mn.us`）对 curl 返回了人机验证页，我没有尝试绕过。萨克拉门托县的 Hmong 选票翻译指南链接返回 404。

“District Attorney” 译作 tus kws lij choj hauv cheeb tsam，是用上面两份文件里的“律师”和“cheeb tsam”拼出来的，不是在官方材料里看到的现成译法。

## 4. 没把握的术语和段落（供母语者优先审校）

优先级：Hmong 最先，Khmer 其次，Thai 最后。

### 4.1 Hmong（把握最低）

1. 所有检察官职位名称。“tus kws lij choj”在 Hmong 语里指一般的律师，没有找到专指“公诉人”的通行词，我用“tus kws lij choj foob neeg”（起诉人的律师）表示 prosecutor。`office.*` 和 glossary 前 10 条都要审。State's Attorney 和 State Attorney 在 Hmong 里只能靠“ntawm lub xeev”和“hauv xeev”区分，读者很可能分不出来。
2. 星期名缩写。我不确定 Hmong 语星期名的通行写法，所以 `config/languages.json` 里 `weekdays_short` 用的是英文 Sun 到 Sat，没有硬编造。如果母语者能给出通行写法，应当替换。月份名用的是“Lub Ib Hlis”到“Lub Kaum Ob Hlis”（按数字排序），把握比星期名高。
3. 日期格式。`date_pattern` 是“{month} {day}, {year}”，沿用英文的语序，不一定是 Hmong 读者习惯的写法。
4. 刑事司法术语：cash bail（nyiaj ntsuab cog lus tso tawm）、diversion（kev hloov txoj kev tsis foob）、sentencing enhancement（kev ntxiv txim）、mandatory minimum、transfer to adult court、hate crime、police misconduct。这些都是描述性的意译。
5. 选举制度术语：primary（kev xaiv tsa thawj zaug）、top-two primary、ranked-choice voting、runoff、closed primary、provisional ballot、absentee ballot。没有对照过官方材料。
6. 保留英文的词：county、Commonwealth、Census Bureau、American Community Survey、政党名、Ballotpedia、Brady。county 的保留参照了明尼苏达的做法。
7. “Es Xias Meskas”（Asian American）。Es Xias 是 Asia 的借音，Meskas 取自明尼苏达材料里的“Lus Meskas”，两者合并是我的做法，没有见到现成用例。
8. RPA 拼写和声调字母。我已尽量检查，但长句里可能有声调字母错误。
9. 站名较长。意思没问题，但自然程度需要母语者判断。
10. 表示“6”的 rau 与介词 rau 同形，所以方法页里的数字写成阿拉伯数字 6。

### 4.2 Khmer

1. 检察官职位名称。柬埔寨用 ព្រះរាជអាជ្ញា 指检察官，我把它和“ស្រុក”（district）、“រដ្ឋ”（state）组合。Commonwealth's Attorney 用了英文 Commonwealth 与 Khmer 词混写。State's Attorney（ព្រះរាជអាជ្ញារដ្ឋ）和 State Attorney（ព្រះរាជអាជ្ញាប្រចាំរដ្ឋ）几乎无法区分。
2. 选举制度术语：初选（ការបោះឆ្នោតបឋម）、决选、前两名初选、排序选择投票（ការបោះឆ្នោតតាមលំដាប់ចំណូលចិត្ត）。
3. 刑事司法术语：保释（ប្រាក់ធានាដោះលែងជាសាច់ប្រាក់）、分流（ការបង្វែរសំណុំរឿង）、量刑加重情节、强制最低刑期、仇恨犯罪（ឧក្រិដ្ឋកម្មដោយសារគំនុំគុំកួន）。
4. “Asian American”译作 ជនជាតិអាមេរិកាំងអាស៊ី，“Asian alone”译作 អាស៊ីតែមួយ，后者读起来较生硬。
5. 政党名我在译名后括注了英文，Khmer 读者对这些译名是否熟悉没有把握。
6. 语气：全篇用不带敬语等级的书面语，官方选民材料可能用更正式的敬语。

### 4.3 Thai

1. 职位名称：อัยการเขต（District Attorney）把握较高，因为泰国也有“อัยการ”。Commonwealth's Attorney（อัยการเครือรัฐ）、State Attorney（อัยการแห่งรัฐ）和 Prosecuting Attorney（อัยการผู้ดำเนินคดี）是我拟的，没有官方对照。
2. 人称：全篇尽量避免第二人称，个别地方用了“ท่าน”，与加州州务卿页面的语气一致。
3. 刑事司法术语：การเบี่ยงเบนคดี（diversion）、เหตุเพิ่มโทษ（enhancement）、โทษขั้นต่ำที่กำหนดไว้ตายตัว（mandatory minimum）。泰国法律里有对应概念，但用词可能与美国语境不完全一致。
4. “nonpartisan”译作 ไม่ฝักใฝ่พรรคการเมืองใด，比较长。
5. 日期使用公历，年份显示为 2026，没有佛历。构建输出已核对。

### 4.4 三种语言共有

- 量表两端的译法（`rubric.json` 的 `label_min`、`label_max`）：Khmer“វិធីសាស្ត្រដែលអនុគ្រោះជាង / វិធីសាស្ត្រដែលតឹងរ៉ឹងជាង”，Thai“แนวทางที่ผ่อนปรนกว่า / แนวทางที่เข้มงวดกว่า”，Hmong“Txoj kev uas mos dua / Txoj kev uas hnyav dua”。我选的是比较级、不带褒贬的词，但“mos / hnyav”（软 / 重）和 Khmer 的“អនុគ្រោះ”（宽容）是否真正中性，需要母语者判断。
- rubric 里的 anchors 篇幅最长，每段都是描述性长句，出错的可能性最高。

## 5. 零宽空格

没有在任何字符串里插入 U+200B。375 像素检查没有发现需要插入的位置。

## 6. 375 像素检查

构建：`node build/build.mjs --strict` 输出到项目外的临时目录，2054 个 HTML 页面；用 `python -m http.server` 绑定 127.0.0.1 提供，内置浏览器面板开自己的标签页，视口设为 375×812。

检查方法：对 km、th、hmn 三种语言的首页、`places/`、`j/ca-los-angeles/`、`methodology/`、`about/`、`privacy/`、`not-covered/` 各取一次，比较 `document.documentElement.scrollWidth` 和 `clientWidth`，再逐个检查表格单元格、列表项、段落、标题和链接是否出现 `scrollWidth > clientWidth` 的截断。

结果：

| 页面 | km | th | hmn |
|---|---|---|---|
| 首页 | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |
| 名单页 | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |
| ca-los-angeles | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |
| 方法页 | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |
| about、privacy、not-covered | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |

语言切换器展开后，面板有 `max-height` 和 `overflow-y: auto`，Khmer 页面上列出了全部语言，滚动正常，页面没有横向溢出。截图里 Khmer 文字用系统字体正常显示，组合字符没有被拆开。

没有修改 `src/assets/site.css`。没有用肉眼逐行核对换行是否落在字符组合中间，只靠浏览器自带的分词，这一项没有量化的判据。

检查完成后，标签页已关闭，服务器已停止，临时目录已删除。

## 7. 验收命令结果

- `node build/tools/i18n-check.mjs --strict`：km、th、hmn 都是 0 missing、0 stale、0 errors，其余 16 种语言不变。
- `node --test tests/`：104 项通过。`node --test worker/test/`：18 项通过。
- `python scripts/validate_data.py --strict`：0 错误 0 警告。`python -m unittest discover -s scripts -p "test_*.py"`：165 项通过。
- 严格构建通过。hmn 页面日期显示为 Hmong 月份名（例如“Lub Kaum Ob Hlis 13, 2026”），th 页面年份为公历（“13 ธันวาคม 2026”）；`cal/` 下有 km、th、hmn 的 .ics。
- CSS 里没有 `@font-face`、`@import`、`url(`。项目里没有临时文件、构建输出或 `__pycache__`。

## 8. 给 lead 的提醒

- `config/languages.json` 目前只有我加的三项；`ilo`、`te`、`ta` 由 r2-i18n-b 加入。我写入时按 plan-round2 第 3.1 节的目标顺序插入，所以两个包的写入不会打乱顺序。
- glossary 里 Hmong 的值全部小写开头（站名除外），因为 Hmong 语没有职位名称首字母大写的惯例。

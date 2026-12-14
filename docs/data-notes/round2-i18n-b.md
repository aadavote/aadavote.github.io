# r2-i18n-b 研究记录：泰卢固语、泰米尔语、伊洛卡诺语

日期：2026-12-13。三种语言的译文全部由模型机器翻译，没有母语者审校。每页页脚照常显示机器翻译声明。把握从低到高依次是 Ilocano、Tamil、Telugu；Ilocano 是本轮六种新语言里最需要先审校的之一。

## 1. 交付内容

- `i18n/te/`、`i18n/ta/`、`i18n/ilo/`：`ui.json`（各 404 个 key，顺序与英文一致；plural 键同时给了 `.one` 和 `.other`，写法相同）、`rubric.json`、`pages/` 下四篇长文、`state.json`（由工具生成）。
- `i18n/glossary.json`：59 个术语（含站名条目）都加了 te、ta、ilo 的值，其他语言的值没有动。站名条目的值与三种语言的 `site.name` 逐字相同。
- `config/languages.json`：`ilo` 插在 `fil` 和 `hmn` 之间，`te`、`ta` 依次排在 `gu` 之后，共 22 项，顺序与 plan-round2 第 3.1 节一致。只有 `ilo` 带 `intl`（`en-US`、12 个月份名、7 个星期名缩写、两个日期 pattern）。
- `src/assets/site.css`：没有改动。`:lang(te)`、`:lang(ta)` 的字体栈和行高 r2-site 已经写好，375 像素检查没有发现需要调整的地方。没有插入任何 U+200B。

## 2. 站名译法

| 语言 | 站名 |
|---|---|
| Telugu | ఆసియా అమెరికన్ ఓటర్ల కోసం జిల్లా అటార్నీ ఎన్నికల ఓటింగ్ మార్గదర్శి |
| Tamil | ஆசிய அமெரிக்க வாக்காளர்களுக்கான மாவட்ட அட்டர்னி தேர்தல் வாக்களிப்பு வழிகாட்டி |
| Ilocano | Giya iti Panagbotos para kadagiti Botante nga Asian American iti Eleksion ti District Attorney |

三个站名的意思都是“面向亚裔选民的地方检察官选举投票指南”。“选民”放在“为……”的对象位置（Telugu 的 ఓటర్ల కోసం、Tamil 的 வாக்காளர்களுக்கான、Ilocano 的 para kadagiti Botante），不会读成“亚裔检察官的指南”。About 页第一次出现译名时都括注了英文站名。

## 3. 术语依据

查找官方用词的抓取次数：Telugu 3 次（其中 1 次 404、1 次下载失败的目录页）、Tamil 1 次、Ilocano 3 次，都没有超过每种语言 6 次的上限。

### 3.1 找到的官方材料

- 加州州务卿的《选民权利法案》（Voter Bill of Rights）有三种语言的版本：`https://elections.cdn.sos.ca.gov/voter-bill-of-rights/telugu.pdf`、`.../tamil.pdf`、`.../ilocano.pdf`（2026-12-13 下载并用 pdftotext 提取）。州务卿网站上没有这三种语言的“新选民”页面（`voting-california/telugu` 等返回 404），所以只能对照这一份文件。Telugu 和 Tamil 的 PDF 文字提取后字符有错位，只能确认词形，不能逐句核对。
- 夏威夷选举办公室的 Ilocano 邮寄投票手册（`https://elections.hawaii.gov/wp-content/uploads/Vote-by-Mail-Brochure-2026-Elections-Ilocano.pdf`，2026-12-13 读取）。
- 萨克拉门托县 Telugu 选票翻译指南（2024 年版和 2020 年版）两个链接都 404 或损坏，没有读到。檀香山选举处的 Ilocano 语言包链接返回 301，没有跟进。

### 3.2 从官方材料确认的用词

- Telugu：ఓటరు（选民）、రిజిస్టర్డ్ ఓటరు（登记选民）、ఓటు వేయడం（投票）、ఎన్నికల అధికారులు（选举官员）、బ్యాలెట్（选票，英语借词）、ప్రొవిజనల్ బ్యాలెట్（临时选票）、సీక్రెట్ బ్యాలెట్（秘密选票）。可见官方 Telugu 材料用“బ్యాలెట్”而不是本语言词，所以 `ballot` 也取了 బ్యాలెట్。
- Tamil：வாக்காளர்（选民）、பதிவு செய்யப்பட்ட வாக்காளர்（登记选民）、வாக்களிக்கும் உரிமை（投票权）、வாக்குச்சீட்டு（选票）、தற்காலிக வாக்குச்சீட்டு（临时选票）、தேர்தல் அதிகாரி（选举官员）、மாவட்ட வாக்காளர் தகவல் வழிகாட்டி（县选民信息指南）。
- Ilocano：botante（选民）、agbotos / panagbotos（投票）、balota（选票）、eleksion、opisial ti eleksion / opisina ti eleksion（选举官员 / 办公室）、nakarehistro（已登记）、provisional a balota、lugar a pagbotosan（投票站）、panagbotos-babaen-iti-koreo（邮寄投票）、county。夏威夷手册另有 Eleksion Primaria、Eleksion Heneral、Aldaw ti Eleksion、rehistrasion ti botante、maikoreo a balota、absentee a balota、Maudi nga aldaw（截止日）、Opisina Dagiti Eleksion，我照用。夏威夷手册把 county 写作 Ili，加州材料用 county，本站统一用 county，因为美国本土多数选区是 county。

### 3.3 没有对照过官方材料的术语

上面两节没有覆盖的词，全是按模型最佳判断翻译的：所有检察官职位名称、保释、分流、量刑、强制最低刑期、移送成人法庭、死刑、仇恨犯罪、警察不当行为，以及 primary、top-two、ranked-choice、runoff 等选举制度术语。其中 Telugu 和 Tamil 的“初选”“普选”用的是印度选举材料里的通行词（ప్రాథమిక ఎన్నిక / సాధారణ ఎన్నిక，முதன்மைத் தேர்தல் / பொதுத் தேர்தல்），不一定与加州印刷品一致。

## 4. 没把握的术语清单（供母语者优先审校）

优先级：Ilocano 最先，Tamil 其次，Telugu 最后。

### 4.1 Ilocano（把握最低）

1. 全部检察官职位名称保留了英文（District Attorney、State's Attorney 等），没有 Ilocano 形式。`prosecutor` 译作 piskal（菲律宾语里 fiscal 的 Ilocano 写法），菲律宾的 piskal 指本国的公诉人，美国的 DA 是否也这样称呼没有把握。母语者要判断保留英文是否合适，以及 piskal 是否可用。
2. 书写规范。Ilocano 没有统一的选举拼写标准。我用了 botos（加州材料）而不是 butos；apelyido、hurisdiksion、limitasion、rehistrasion 等词取自西班牙语借词的常见拼法。
3. 日期。月份名用 Enero 到 Disiembre（夏威夷手册里是 Hul、Agos、Okt、Nob 缩写，我据此取 Hulio、Agosto、Oktubre、Nobiembre，其余月份按西班牙语借词补全，未见印刷用例）。星期名缩写 Dom、Lun、Mar、Mye、Hue、Bye、Sab 是我按西班牙语借词拟的，没有见到官方写法，把握最低。日期格式沿用英文语序“{month} {day}, {year}”。
4. 刑事司法术语。cash bail（pyansa a cash）、pretrial detention（pannakabalud sakbay ti pannakaukom）、diversion（保留英文）、sentencing enhancement（panangnayon iti sentensia）、mandatory minimum（kasapulan a kaababaan a sentensia）、transfer to adult court（panangiyalis iti kaso iti korte dagiti nataengan）、death penalty（dusa a patay）、hate crime（krimen gapu iti gura）、police misconduct（saan a umno nga aramid ti pulis）。都是描述性意译，其中 gura 作“仇恨”是否自然需要核对。
5. 选举制度术语。nonpartisan 译作 saan a mainaig iti partido（与政党无关），较长；top-two、ranked-choice、runoff 保留英文。
6. 量表两端 `label_min`、`label_max`：Ad-adda a nalag-an a wagas / Ad-adda a nasarut a wagas。nalag-an 本义是“轻”，nasarut 是“严厉”，是否真正中性需要母语者判断。
7. rubric 里的 anchors 篇幅最长，是错误风险最高的段落。我在定稿前改过几处明显不通的句子，但仍有生硬处，尤其是 evidence_rules 第 1、2 条和 confidence_rules。
8. 站名较长，且“Giya iti Panagbotos”（giya 取自 Tagalog gabay 的 Ilocano 化写法）是否自然没有把握。
9. 方法页的公式说明和 about 页用词都比较书面，语气是否贴近社区读者需要判断。

### 4.2 Tamil

1. 检察官职位。DA 译作 மாவட்ட அட்டர்னி（音译加“மாவட்ட”），State's Attorney 与 State Attorney 只能靠音译的 ஸ்டேட்ஸ் / ஸ்டேட் 区分，读者很难分辨。`prosecutor` 译作 அரசு வழக்கறிஞர்（印度语境里的“政府律师”），在美国语境下是否合适没有把握。Prosecuting Attorney 译作 வழக்கு தொடுக்கும் அட்டர்னி 是我拟的描述性译法。
2. 选举制度术语：முதன்மைத் தேர்தல்（初选）、ரன்ஆஃப் தேர்தல்（决选，音译）、முன்னுரிமை வரிசை வாக்களிப்பு（排序选择投票）、மூடிய முதன்மைத் தேர்தல்（封闭初选）、வராதோர் வாக்குச்சீட்டு（absentee ballot，生硬）。
3. 刑事司法术语：ரொக்க ஜாமீன்、வழக்குத் திசைமாற்றம் (டைவர்ஷன்)、தண்டனை அதிகரிப்பு விதி、கட்டாய குறைந்தபட்ச தண்டனை、வெறுப்புக் குற்றம்。
4. Census Bureau 译作 மக்கள்தொகைக் கணக்கெடுப்புப் பணியகம்，印度的 Census 机构译法与此类似，但美国材料可能直接用 சென்சஸ்。
5. 量表两端：கூடுதல் தளர்வான அணுகுமுறை（较宽松的做法）/ கூடுதல் கடுமையான அணுகுமுறை（较严格的做法）。选了比较级且不带褒贬的词，是否真正中性需要母语者确认。
6. Tamil 的文字很长，已通过 375 像素检查，但行文是否过于书面没有把握。官方 PDF 提取的字符有错位，只能确认词形。

### 4.3 Telugu

1. 检察官职位。DA 译作 జిల్లా అటార్నీ；State's Attorney 与 State Attorney 只差 స్టేట్స్ / స్టేట్ 一个 స，读者很难分辨。`prosecutor` 取英语借词 ప్రాసిక్యూటర్，没有用 ప్రభుత్వ న్యాయవాది（政府律师）。
2. 选举制度术语：ప్రాథమిక ఎన్నిక、రన్‌ఆఫ్ ఎన్నిక、క్లోజ్డ్ ప్రాథమిక ఎన్నిక（封闭初选，半音译）、ప్రాధాన్యతా క్రమ ఓటింగ్（排序选择投票）、గైర్హాజరు బ్యాలెట్（absentee ballot）。
3. 刑事司法术语：నగదు బెయిల్、కేసు మళ్లింపు (డైవర్షన్)、శిక్ష పెంపు నిబంధన、తప్పనిసరి కనీస శిక్ష、విద్వేష నేరం。
4. “Asian alone”译作 ఆసియన్ మాత్రమే，而“Asian American”译作 ఆసియా అమెరికన్，两处“ఆసియన్ / ఆసియా”并用，是我为了读起来通顺做的取舍，需要母语者判断是否应统一。
5. 站名用了“మార్గదర్శి”（指南），英文借词“గైడ్”更口语，读者习惯哪个没有把握。
6. 量表两端：మరింత సడలింపు ధోరణి / మరింత కఠిన ధోరణి。“సడలింపు”（放宽）是否中性需要确认。
7. 官方 PDF 提取的字符有错位，只能确认词形，不能核对整句。

### 4.4 三种语言共有

- `home.title`、`home.intro` 里把 DA 展开后紧跟括注英文；长文里职位名称第一次出现时括注英文，之后不再括注。
- 数字一律用阿拉伯数字 0–9，没有用 Telugu、Tamil 数字。
- 公式、表格里的字母和字段名（v、n、sid、seq、W、R、T、B、A、CV、ρ 等）保持原样。

## 5. 零宽空格

没有在任何字符串里插入 U+200B。

## 6. 375 像素检查

构建：`node build/build.mjs --strict` 输出到项目外的临时目录，2378 个 HTML 页面（含 22 套页面）。用 `python -m http.server` 绑定 127.0.0.1:8793 提供，内置浏览器面板开自己的标签页，视口设为 375×812，用 iframe（375 像素宽）逐页加载并量取。

检查方法：对 te、ta、ilo 的首页、`places/`、`j/ca-los-angeles/`、`methodology/` 各取一次，比较 `document.documentElement.scrollWidth` 和 `clientWidth`，再检查表格单元格、列表项、段落、标题、链接、摘要等是否出现 `scrollWidth > clientWidth` 的截断。

结果：

| 页面 | te | ta | ilo |
|---|---|---|---|
| 首页 | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |
| 名单页 | 375/375 | 375/375 | 375/375 |
| ca-los-angeles | 375/375 | 375/375 | 375/375 |
| 方法页 | 375/375，无截断 | 375/375，无截断 | 375/375，无截断 |

补充说明：

- 名单页的表格在 `.table-wrap` 容器里（`overflow-x: auto`），页面本身没有横向溢出。te 的表格宽度 343，与容器相同；ta 的表格宽度 346，比容器宽 3 像素，只在容器内部滚动，页面不受影响，文字没有被裁掉。
- ca-los-angeles 页每种语言各有一个 `<caption>`（“人口普查数字”那张表）被报告为 `scrollWidth > clientWidth`。Ilocano 的短标题也出现同样结果，所以这是表格标题宽度小于表格的量取假象，不是文字被截断。
- 展开的语言切换器：22 项，`ul` 有 `max-height` 且 `overflow-y: auto`（te、ta、en 的内容高度分别为 843、825、773，面板高度固定为 568 像素），可以在面板内滚动，页面没有横向溢出；点击摘要行（summary）可以收起。
- 没有逐字核对换行是否落在字符组合中间，这一项没有量化的判据。
- 没有修改 `src/assets/site.css`。
- 检查完成后，标签页已关闭，服务器已停止，临时目录已删除。

## 7. 验收命令结果

- `node build/tools/i18n-check.mjs --strict`：22 种语言全部 0 missing、0 stale、0 errors。
- `node --test tests/`：104 项通过。`node --test worker/test/`：18 项通过。
- `python scripts/validate_data.py --strict`：0 错误 0 警告。`python -m unittest discover -s scripts -p "test_*.py"`：165 项通过。
- 严格构建通过，输出 2378 个 HTML 页面；`cal/` 下有 ilo、te、ta 的 .ics；ilo 页面日期显示为 Ilocano 月份名（例如“Disiembre 14, 2026”）。
- CSS 里没有 `@font-face`、`@import`、`url(`。项目里没有临时文件、构建输出或 `__pycache__`。

## 8. 给 lead 的提醒

- 本包的 Telugu、Tamil 材料是只读到了加州州务卿的《选民权利法案》一份文件，所以第 3.3 节列出的术语都是模型判断，不是官方用词。如果 lead 能联系到洛杉矶县或萨克拉门托县的 Telugu、Tamil 样本选票，可以用来核对职位名称和初选、决选等词。
- `docs/operations.md` 第 10 节的审校顺序建议写作：Hmong、Khmer、Ilocano 最先，其次 Tamil、Telugu、Thai。

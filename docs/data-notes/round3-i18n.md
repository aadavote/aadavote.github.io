# 第三轮翻译记录（r3-i18n）

日期：2026-12-14。范围：`i18n/glossary.json` 新增四条术语，`i18n/en/ui.json` 新增 25 个 key，方法页新增“City prosecutors”小节及两处改动，21 种译文同步更新。

## 1. 做法与依据

- 英文原文照 `docs/plan-round3.md` 附录 B 写入，方法页措辞没有改动。
- 术语先定后译。City Attorney 和 City Prosecutor 沿用该语言已有 District Attorney、County Attorney 译法的构词方式：前者用“律师/Attorney”一类的词，后者用“检察官/Prosecutor”一类的词，再加该语言里“市”的词。两者之间、以及与 District Attorney、County Attorney 之间，都能从词形上分开。
- Filipino 和 Ilokano 的现有术语表把 District Attorney、County Attorney 保留英文，所以这两种语言的 City Attorney、City Prosecutor 也保留英文，与已有做法一致。
- 方法页新小节第一次出现职位名时括注英文（Filipino 和 Ilokano 本来就是英文，不加括注）。界面字符串里不加括注。
- 所有译文都是机器翻译，没有母语者审校。占位符、数字（阿拉伯数字）、中性语气按规则处理，没有手工插入零宽空格。
- 方法页每种语言只改了三处：第一段末句、新增小节、列表末尾新增一条。其余译文没有动。

## 2. 抓取记录

共使用 5 次（上限 8 次）：2 次搜索，3 次抓取。

1. 搜索加州法院多语言术语表：找到加州司法委员会语言服务页面（简体和繁体中文法律术语表）、萨克拉门托高等法院的越南语术语表，没有找到可读的韩语或他加禄语术语表。
2. 抓取中文术语表页面：返回 404。
3. 抓取萨克拉门托法院越南语术语表 PDF：被重定向到维护页面，未取得内容。
4. 再次搜索：找到中文术语表 PDF。
5. 抓取该 PDF：下载成功，但中文字形无法提取，只能看到英文词条，读不到对应译文。

结论：misdemeanor 和 felony 的译法没有对照到任何官方多语言材料，City Attorney 和 City Prosecutor 也没有找到官方译法。全部按模型的最佳判断，参照美国法院和选举材料里常见的说法。没有用到剩下的 3 次抓取，因为已有的检索说明这条路径在本次会话里读不到译文。

## 3. 各语言译法

| 语言 | City Attorney | City Prosecutor | misdemeanor | felony |
|---|---|---|---|---|
| es | Abogado de la Ciudad | Fiscal de la Ciudad | delito menor | delito grave |
| zh-hans | 市政律师 | 市检察官 | 轻罪 | 重罪 |
| zh-hant | 市政律師 | 市檢察官 | 輕罪 | 重罪 |
| ko | 시 법무관 | 시 검사 | 경범죄 | 중범죄 |
| ja | 市法務官 | 市検察官 | 軽罪 | 重罪 |
| vi | Luật sư Thành phố | Công tố viên Thành phố | tội nhẹ | trọng tội |
| fil | City Attorney | City Prosecutor | misdemeanor | felony |
| ilo | City Attorney | City Prosecutor | misdemeanor | felony |
| hmn | tus kws lij choj hauv nroog | tus kws lij choj foob neeg hauv nroog | kev ua txhaum me | kev ua txhaum loj |
| km | មេធាវីទីក្រុង | ព្រះរាជអាជ្ញាទីក្រុង | បទមជ្ឈិម | បទឧក្រិដ្ឋ |
| th | ทนายความเมือง | อัยการเมือง | ความผิดอาญาไม่ร้ายแรง | ความผิดอาญาร้ายแรง |
| hi | शहर अटॉर्नी | शहर अभियोजक | लघु अपराध | गंभीर अपराध |
| bn | শহর অ্যাটর্নি | শহর প্রসিকিউটর | লঘু অপরাধ | গুরুতর অপরাধ |
| pa | ਸ਼ਹਿਰ ਅਟਾਰਨੀ | ਸ਼ਹਿਰ ਪ੍ਰੌਸੀਕਿਊਟਰ | ਛੋਟਾ ਜੁਰਮ | ਗੰਭੀਰ ਜੁਰਮ |
| gu | શહેર એટર્ની | શહેર પ્રોસિક્યુટર | નાનો ગુનો | ગંભીર ગુનો |
| te | నగర అటార్నీ | నగర ప్రాసిక్యూటర్ | చిన్న నేరం | తీవ్రమైన నేరం |
| ta | நகர அட்டர்னி | நகர அரசு வழக்கறிஞர் | சிறு குற்றம் | கடுங்குற்றம் |
| ur | سٹی اٹارنی | سٹی پراسیکیوٹر | معمولی جرم | سنگین جرم |
| ar | محامي المدينة | المدعي العام للمدينة | جنحة | جناية |
| fa | وکیل شهر | دادستان شهر | جنحه | جنایت |
| pt-br | Advogado da Cidade | Promotor da Cidade | delito menor | crime grave |

依据：每一项都是按上面的构词规则和模型判断得出，没有对照官方材料。已有的 District Attorney 和 County Attorney 译法同样标注为“待母语者审校”。

## 4. 没有把握的词语（请母语者审校）

最需要看的是前六项。

1. Hmong（hmn）：全部四条术语。“kev ua txhaum me / loj”（小的、大的违法）是按字面造的说法，没有已知的通行译法；“foob”（起诉）用作 prosecute 是否自然也要确认。
2. Ilokano（ilo）：动词 prosecute 用了“mangidarum / idarum”（提起诉讼），不确定是否是法律语境里的通行说法。City Attorney、City Prosecutor、misdemeanor、felony 保留英文，是否应加本地说法需要确认。
3. Khmer（km）：misdemeanor 用“បទមជ្ឈិម”，felony 用“បទឧក្រិដ្ឋ”，来自柬埔寨刑法的三级分类，但美国语境里 felony 和 misdemeanor 与它不完全对应。“មេធាវីទីក្រុង”（市律师）也需确认。
4. Thai（th）：misdemeanor 和 felony 用了“ความผิดอาญาไม่ร้ายแรง”和“ความผิดอาญาร้ายแรง”，是描述性说法，不是固定术语。泰国刑法的“ลหุโทษ”含义不同，没有采用。
5. Telugu（te）、Tamil（ta）：四条术语都是构造出来的合成词（如 ta 的“கடுங்குற்றம்”），没有官方对照。
6. Filipino（fil）：misdemeanor 和 felony 保留英文。如果选举材料里有通行的他加禄语说法，应替换。
7. Persian（fa）：“شهر”（市）和“شهرستان”（县）只差一个后缀，“دادستان شهر”和现有的“دادستان شهرستان”（County Attorney）容易混淆。“جنحه”“جنایت”是伊朗旧刑法的分类，与美国的 misdemeanor、felony 不完全对应。
8. Urdu（ur）：City Attorney、City Prosecutor 用音译加“سٹی”，与现有 District Attorney 的音译一致，但可能不如“شہر”自然。
9. Arabic（ar）：“جنحة”“جناية”是阿拉伯语国家法律里的通行分类，但各国的刑期界线与美国不同。“محامي المدينة”（City Attorney）是意译。
10. Hindi（hi）、Bengali（bn）、Punjabi（pa）、Gujarati（gu）：“लघु/गंभीर अपराध”一类的说法是通用词，没有对照官方选举材料；市职位用“शहर”（市）加已有的音译词，与现有“काउंटी”音译风格不同，请确认可接受。
11. Vietnamese（vi）、Korean（ko）、Japanese（ja）、Chinese（zh-hans、zh-hant）、Spanish（es）、Portuguese（pt-br）：把握相对高，但仍没有对照官方术语表。ko 的 City Attorney 用“시 법무관”，ja 用“市法務官”，zh 用“市政律师/市政律師”，这三项是意译。pt-br 的 felony 用“crime grave”，misdemeanor 用“delito menor”，巴西法律里“contravenção”另有所指，所以没有采用。
12. 句子里 {office} 和 {county_office} 是职位名，没有带冠词或量词。es、pt-br、ko 的 scope_note 用“cargo de”或“은(는)/이(가)”绕开了性数问题，其他语言里职位名后的助词是否自然，需要母语者看一遍。

## 5. 给 lead 的说明

- `jur.city.county_link` 在英文里整句是链接文字，译文也按整句写。
- `jur.incumbent_elect.line` 的 {date} 是任期起始日，{election_date} 是选举日，都由站点按语言格式化后代入。Khmer 和 Thai 的译文把“on”写成 “នៅ”“เมื่อ”，后面直接接格式化后的日期。
- 增加的 key 都排在各语言 `ui.json` 末尾，没有按区域穿插。

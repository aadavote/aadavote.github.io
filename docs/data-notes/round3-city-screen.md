# 第三轮市检察官筛选（r3-city-screen）

研究日期：2026-12-14，全部来源都在这一天读取。依据是 `docs/plan-round3.md` 第 2.2 节。实际抓取 45 次，正好用完上限，其中 7 次失败（逐条记录见第 7 节）。

结论：附录 A 的 399 个 place 部分中保留 5 个城市，分别是 Los Angeles、San Diego、Seattle 的 City Attorney，Long Beach 的 City Prosecutor，以及 Redondo Beach 的 City Attorney。Huntington Beach、Oakland、Bentonville 三个城市证据不全，本轮不保留，列为未解决（第 6 节）。其余全部排除，理由按州列在第 3 节。

## 1. 保留的城市

| id | 职位 | 所属选区（`parent_id`） | place geoid | 第一条：民选 | 第二条：起诉州法轻罪 |
|---|---|---|---|---|---|
| `ca-los-angeles-city` | City Attorney | `ca-los-angeles` | 0644000 | 市检察官办公室官方页面：现任者 2022 年 11 月当选；该办公室 2026-04-30 致市议会的信：现行宪章下 City Attorney 是民选职位 | 同一官方页面：Criminal Branch 起诉在市界内发生的刑事轻罪和违警罪；县 DA 官方 FAQ：DA 在 Los Angeles 不起诉轻罪 |
| `ca-san-diego-city` | City Attorney | `ca-san-diego` | 0666000 | 市宪章第 40 条：City Attorney 由选举产生，任期四年 | 市宪章第 40.1 条：City Attorney 与县 DA 对市界内违反州法的轻罪有并行管辖权 |
| `wa-seattle-city` | City Attorney | `wa-king` | 5363000 | 市书记官的民选官员任期表：现任者 2025 年 11 月当选，任期四年；市档案馆：City Attorney 是 Law Department 的民选首长 | 市检察官办公室官方页面：Criminal Division 在 Seattle Municipal Court 起诉轻罪（misdemeanor）和重轻罪（gross misdemeanor），包括醉驾、轻罪伤害、家暴、盗窃 |
| `ca-long-beach-city` | City Prosecutor | `ca-los-angeles` | 0643000 | 市书记官选举页面上的决议文本：City Prosecutor 是全市选举的职位，2026 年只有一人获提名，由市议会依市政法规直接任命，"如同当选" | 市 FY27 预算的 City Prosecutor 一章：负责起诉违反州法和地方法的成年人轻罪和违警罪；县 DA 官方 FAQ：DA 在 Long Beach 不起诉轻罪 |
| `ca-redondo-beach-city` | City Attorney | `ca-los-angeles` | 0660018 | 市官方页面：现任 City Attorney 于 2025-03-04 当选 | 同一页面：City Attorney 起诉全部轻罪；县 DA 官方 FAQ：DA 在 Redondo Beach 不起诉轻罪 |

所有者点名的四个城市两条都有官方来源。Redondo Beach 是筛选新加的，照计划做基础档。geoid 取自 ACS 2024 的 Geos 文件（与 Census 流水线同一个文件）。

## 2. 方法和来源等级

1. **按州判断。** 先用 Census 的地理类型排除 CDP（Geos 文件 NAME 字段的后缀，例如 "Hacienda Heights CDP"）。附录 A 中有 83 个 CDP（其中 Kailua、Woodlawn 两个名称带县名括注）、280 个 city、11 个 town、25 个 village，共 399 个。麻州有 6 个、纽约有 1 个 CDP 实际对应有镇政府的 town（例如 Brookline、Lexington、Brighton），这几个不按"非建制市"排除，按所在州的规则处理。
2. **加州的全州清单。** 圣迭戈市独立预算分析办公室（IBA）2023 年第 23-28 号报告转引加州城市联盟（League of California Cities）2022 年的报告：全州 482 个建制市中，469 个由市议会直接任命 City Attorney；10 个特许市由选民选举 City Attorney，即 Compton、Chula Vista、Huntington Beach、Long Beach、Los Angeles、Oakland、Redondo Beach、San Diego、San Francisco、San Rafael；2 个特许市（Folsom、Shafter）由市经理任命。报告本身是官方文件，但这份名单对圣迭戈以外的城市是转引，所以排除时按二手来源对待。这份名单的数字加起来是 481，差 1 个城市，IBA 的脚注也说名单不完全；2022 年以后的变化本轮没有查。与附录 A 的交集是 Los Angeles、Long Beach、Redondo Beach、San Diego、Huntington Beach、Oakland、San Francisco、Chula Vista 八个，和 lead 的记忆一致，逐个核实的结果见第 1、3、6 节。
3. **华盛顿州。** 西雅图市档案馆的官方页面写明，西雅图的 Law Department 是全州唯一一个首长由选民选举的。对其他城市而言这是二手说法，用于排除。
4. **其他州。** 抓取上限只够查俄亥俄、阿肯色、威斯康星三个州里具体的城市。其余各州（亚利桑那、佛罗里达、佐治亚、伊利诺伊、印第安纳、麻州、马里兰、密歇根、明尼苏达、密苏里、北卡、纽约、俄克拉何马、俄勒冈、田纳西、得州、犹他、弗吉尼亚）的排除依据是执行者对该州制度的一般了解，本轮没有抓取任何来源，表中标为"无来源"。按照"两条都有官方来源才加入"的规则，这些城市本来就不能加入，但排除理由本身没有经过核实，lead 抽查时请注意。

## 3. 按州的筛选结果

"无来源"指本轮没有抓取到支持该理由的页面，理由来自执行者的一般了解。来源 id 见第 8 节。

| 州 | 城市（所属选区） | 结论 | 理由 | 来源 |
|---|---|---|---|---|
| AR | Bentonville（`ar-benton`） | 未解决，不保留 | 市官方页面写明由 "Staff Attorney" 起诉市内全部轻罪，第二条成立；但没有找到该职位由选举产生的证据，职称看起来是雇员职位。见第 6 节 | `ar-bentonville-legal` |
| AZ | Chandler（`az-maricopa`） | 排除 | 没有民选的证据。执行者了解：亚利桑那的城市检察官由市里任命 | 无来源 |
| CA | Los Angeles（`ca-los-angeles`） | 保留（City Attorney） | 见第 1、4 节 | `ca-la-cao-about`、`ca-la-cf-26-0489`、`ca-lada-faq`、`ca-lada-overview` |
| CA | Long Beach（`ca-los-angeles`） | City Prosecutor 保留；City Attorney 排除 | City Prosecutor 见第 1、4 节。Long Beach 的 City Attorney 也是民选的，但只处理市政法律事务，轻罪由另一个民选职位 City Prosecutor 起诉 | `ca-lb-cp-reso-2026`、`ca-lb-fy27-cp`、`ca-lada-faq`、`ca-sd-iba-23-28` |
| CA | Redondo Beach（`ca-los-angeles`） | 保留（City Attorney） | 见第 1、4 节 | `ca-rb-ca-about`、`ca-lada-faq`、`ca-sd-iba-23-28` |
| CA | San Diego（`ca-san-diego`） | 保留（City Attorney） | 见第 1、4 节 | `ca-sd-charter-2025`、`ca-sd-iba-23-28` |
| CA | Huntington Beach（`ca-orange`） | 未解决，不保留 | 民选有依据；宪章第 309 条只说起诉"本市有权起诉的州法轻罪"，没有找到本市实际起诉州法轻罪（例如县 DA 依 Government Code §41803.5 同意）的官方来源。见第 6 节 | `ca-ocvote-hb-measure-n-2022`、`ca-ocvote-hb-cs-2026`、`ca-sd-iba-23-28` |
| CA | Oakland（`ca-alameda`） | 未解决，不保留 | 民选（联盟名单）；没有找到 Oakland City Attorney 起诉州法轻罪的官方来源。见第 6 节 | `ca-sd-iba-23-28` |
| CA | San Francisco（`ca-san-francisco`） | 排除 | 民选，但只管民事。IBA 报告：旧金山是市县合一，刑事案件由民选 DA 起诉，City Attorney 处理民事 | `ca-sd-iba-23-28` |
| CA | Chula Vista（`ca-san-diego`） | 排除 | 民选（联盟名单），但县 DA 的 South Bay 分部处理发生在 Chula Vista 的全部轻罪和重罪 | `ca-sdcda-divisions`、`ca-sd-iba-23-28` |
| CA | Folsom（`ca-sacramento`） | 排除 | City Attorney 由市经理任命 | `ca-sd-iba-23-28` |
| CA | `ca-santa-clara`：Campbell, Cupertino, Los Altos, Los Gatos (town), Milpitas, Morgan Hill, Mountain View, Palo Alto, San Jose, Santa Clara, Saratoga, Sunnyvale。`ca-alameda`：Alameda, Berkeley, Dublin, Fremont, Hayward, Livermore, Newark, Pleasanton, San Leandro, Union City。`ca-orange`：Aliso Viejo, Anaheim, Brea, Buena Park, Cypress, Fountain Valley, Fullerton, Garden Grove, Irvine, La Habra, Laguna Hills, Laguna Niguel, Lake Forest, Mission Viejo, Orange, Placentia, Rancho Santa Margarita, Santa Ana, Stanton, Tustin, Westminster, Yorba Linda。`ca-san-joaquin`：Lathrop, Lodi, Manteca, Stockton, Tracy。`ca-sacramento`：Elk Grove, Rancho Cordova, Sacramento。`ca-los-angeles`：Alhambra, Arcadia, Azusa, Baldwin Park, Bellflower, Beverly Hills, Burbank, Carson, Cerritos, Claremont, Covina, Culver City, Diamond Bar, El Monte, Gardena, Glendale, Glendora, La Mirada, La Puente, La Verne, Lakewood, Lawndale, Manhattan Beach, Monrovia, Montebello, Monterey Park, Norwalk, Pasadena, Pomona, Rancho Palos Verdes, Rosemead, San Dimas, San Gabriel, Santa Clarita, Santa Monica, South Pasadena, Temple City, Torrance, Walnut, West Covina。`ca-san-diego`：Lemon Grove, National City, Poway, San Marcos。`ca-fresno`：Clovis, Fresno。`ca-san-mateo`：Belmont, Burlingame, Daly City, Foster City, Menlo Park, Pacifica, Redwood City, San Bruno, San Carlos, San Mateo, South San Francisco。`ca-contra-costa`：Antioch, Brentwood, Concord, Danville (town), El Cerrito, Hercules, Lafayette, Martinez, Pittsburg, Pleasant Hill, Richmond, San Pablo, San Ramon, Walnut Creek。`ca-solano`：Benicia, Fairfield, Suisun City, Vacaville, Vallejo。`ca-yolo`：Davis, West Sacramento。`ca-sutter`：Yuba City。`ca-riverside`：Corona, Eastvale, Temecula。`ca-san-bernardino`：Chino, Chino Hills, Loma Linda, Montclair, Rancho Cucamonga, Upland。`ca-ventura`：Camarillo, Simi Valley。`ca-kern`：Delano。`ca-placer`：Rocklin, Roseville。`ca-stanislaus`：Ceres。`ca-santa-barbara`：Goleta。`ca-santa-cruz`：Santa Cruz（共 148 个） | 排除 | 不在联盟名单的 10 个民选城市里，按名单属于市议会任命 City Attorney 的 469 个城市。其中 Burbank、Pasadena、Santa Monica、Torrance 的市检察官确实起诉本市轻罪（县 DA 的 FAQ 列出这些城市由市里起诉轻罪），但职位是任命的。另有搜索摘要提到 Alameda 市的 City Prosecutor 起诉州法轻罪，本轮没有读原页面；不论如何，Alameda 的 City Attorney 不在民选名单上 | `ca-sd-iba-23-28`、`ca-lada-faq` |
| CA | Castro Valley, San Lorenzo（`ca-alameda`）；El Dorado Hills（`ca-el-dorado`）；Hacienda Heights, Rowland Heights（`ca-los-angeles`）；North Tustin（`ca-orange`）；French Valley, Temescal Valley（`ca-riverside`）；Antelope, Arden-Arcade, Florin, Foothill Farms, Vineyard（`ca-sacramento`）；Mountain House（`ca-san-joaquin`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| FL | Pinellas Park（`fl-sixth-circuit`） | 排除 | 没有民选的证据。执行者了解：佛州的州法轻罪由 State Attorney 起诉，市律师任命 | 无来源 |
| GA | Chamblee, Dunwoody（`ga-dekalb`）；Alpharetta, Johns Creek, Milton（`ga-fulton`）；Duluth, Sugar Hill（`ga-gwinnett`） | 排除 | 没有民选的证据。执行者了解：市律师和市法院检察官由市里任命；州法轻罪多由县一级的 Solicitor-General 起诉，这是县级职位，不在本轮范围（方案第 10 节） | 无来源 |
| HI | Urban Honolulu, East Honolulu, Pearl City, Waipahu, Kailua, Kaneohe, Mililani Town, Ewa Gentry（`hi-honolulu`）；Hilo（`hi-hawaii`） | 排除 | 非建制市（CDP）。夏威夷县以下没有建制市，这些地方的检察官就是名单上的县级 Prosecuting Attorney | `us-census-geos-2024` |
| IL | `il-dupage`：Naperville, Aurora, West Chicago, Lombard, Carol Stream, Woodridge, Glendale Heights, Glen Ellyn。`il-champaign`：Champaign, Urbana。`il-cook`：Schaumburg, Arlington Heights, Palatine, Skokie, Des Plaines, Mount Prospect, Hoffman Estates, Glenview, Streamwood, Wheeling, Northbrook, Elk Grove Village, Niles, Wilmette。`il-lake`：Mundelein, Gurnee, Buffalo Grove, Vernon Hills。`il-will`：Bolingbrook, Naperville, Plainfield（Naperville 跨两个选区，出现两次） | 排除 | 没有民选的证据。执行者了解：州法轻罪由 State's Attorney 起诉；市和村的律师（corporation counsel、village attorney）由任命产生，主要处理条例违规 | 无来源 |
| IN | Carmel（`in-hamilton`）；West Lafayette（`in-tippecanoe`）；Bloomington（`in-monroe`）；Columbus（`in-bartholomew`） | 排除 | 没有民选的证据。执行者了解：轻罪由县 Prosecuting Attorney 起诉，市律师由市长任命 | 无来源 |
| MA | `ma-middlesex`：Cambridge, Lowell, Newton, Somerville, Malden, Waltham, Medford, Arlington, Watertown, Lexington, Melrose, Belmont, Burlington。`ma-norfolk`：Quincy, Brookline, Braintree Town, Randolph Town, Wellesley。`ma-suffolk`：Boston。`ma-northwestern`：Amherst Town | 排除 | 没有民选的证据。执行者了解：麻州全部刑事案件由 DA 起诉，市镇法律顾问（city solicitor、town counsel）任命。Arlington、Belmont、Burlington、Lexington、Brookline、Wellesley 在 Census 里是 CDP，但当地有镇政府，所以按州规则排除，不写"非建制市" | 无来源 |
| MD | Gaithersburg, Rockville（`md-montgomery`）；College Park（`md-prince-george-s`） | 排除 | 没有民选的证据。执行者了解：州法轻罪由县 State's Attorney 起诉，市律师任命 | 无来源 |
| MD | `md-montgomery`：Germantown, Bethesda, North Bethesda, Potomac, Olney, Montgomery Village, Clarksburg。`md-howard`：Columbia, Ellicott City, Ilchester, Elkridge, North Laurel。`md-baltimore`：Catonsville, Woodlawn, Perry Hall。`md-frederick`：Ballenger Creek | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| MI | Troy, Farmington Hills, Rochester Hills, Novi, Auburn Hills（`mi-oakland`）；Hamtramck（`mi-wayne`）；Warren（`mi-macomb`）；Ann Arbor（`mi-washtenaw`） | 排除 | 没有民选的证据。执行者了解：密歇根的市律师由任命产生 | 无来源 |
| MI | Okemos（`mi-ingham`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| MN | St. Paul, Maplewood, Shoreview（`mn-ramsey`）；Brooklyn Park, Eden Prairie, Brooklyn Center（`mn-hennepin`）；Woodbury, Oakdale（`mn-washington`）；Shakopee（`mn-scott`） | 排除 | 没有民选的证据。执行者了解：明州的市律师确实在本市起诉轻罪，但由市议会或市长任命 | 无来源 |
| MO | Chesterfield, Maryland Heights（`mo-st-louis`） | 排除 | 没有民选的证据。执行者了解：州法轻罪由县 Prosecuting Attorney 起诉，市律师任命，市法院只审条例违规 | 无来源 |
| NC | Cary, Apex, Morrisville（`nc-wake`）；Chapel Hill（`nc-district-18`） | 排除 | 没有民选的证据。执行者了解：北卡的刑事案件由 DA 起诉，镇律师任命 | 无来源 |
| NV | Enterprise, Spring Valley, Paradise, Whitney, Summerlin South（`nv-clark`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| NY | New York（`ny-queens`、`ny-richmond`、`ny-new-york`、`ny-kings`） | 排除 | IBA 报告的附表：纽约市的 Corporation Counsel 由市长任命、市议会确认，起诉由各区民选 DA 负责。各区 DA 已在名单上 | `ca-sd-iba-23-28` |
| NY | Ithaca（`ny-tompkins`）；Utica（`ny-oneida`）；Valley Stream（village，`ny-nassau`）；Brighton（`ny-monroe`，Census 为 CDP，对应有镇政府的 Town of Brighton） | 排除 | 没有民选的证据。执行者了解：纽约的刑事案件由县 DA 起诉，市、镇、村的律师任命 | 无来源 |
| NY | Levittown, Hicksville, East Meadow, Elmont, Franklin Square, Plainview（`ny-nassau`）；Bay Shore, Deer Park（`ny-suffolk`）；New City（`ny-rockland`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| OH | Dublin（`oh-franklin`） | 排除 | 市宪章规定 director of law 由市经理任命，须经市议会同意。该职位确实在 Mayor's Court 和 Franklin County Municipal Court 起诉本市案件，但不是民选 | `oh-dublin-rfp-2024` |
| OH | Mason（`oh-warren`） | 排除 | 市政府官方页面："Council appoints the clerk of council and law director." 民选的只有市议员 | `oh-mason-govt` |
| OK | Jenks（`ok-tulsa`） | 排除 | 没有民选的证据。执行者了解：州法轻罪由 DA 起诉，市律师任命 | 无来源 |
| OR | Hillsboro, Beaverton（`or-washington`）；Happy Valley（`or-clackamas`） | 排除 | 没有民选的证据。执行者了解：俄勒冈的市律师由任命产生 | 无来源 |
| OR | Aloha, Bethany（`or-washington`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| PA | King of Prussia（`pa-montgomery`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| TN | Collierville（town，`tn-shelby`） | 排除 | 没有民选的证据。执行者了解：州法轻罪由 DA 起诉，镇律师任命 | 无来源 |
| TX | `tx-collin`：Plano, McKinney, Frisco, Allen, Wylie, Dallas, Richardson, Celina, Prosper (town)。`tx-fort-bend`：Sugar Land, Missouri City, Fulshear。`tx-denton`：Lewisville, Frisco, Carrollton, Flower Mound (town), Little Elm。`tx-williamson`：Cedar Park, Austin, Leander。`tx-dallas`：Irving, Garland, Carrollton, Coppell, Farmers Branch。`tx-tarrant`：Grand Prairie, Euless, Southlake, Colleyville。`tx-brazoria`：Pearland（Frisco、Carrollton 跨两个选区，各出现两次） | 排除 | 没有民选的证据。执行者了解：A、B 级轻罪由县一级检察官起诉；只处罚金的 C 级轻罪在市法院由市律师起诉，市律师由任命产生 | 无来源 |
| UT | South Salt Lake（`ut-salt-lake`） | 排除 | 没有民选的证据。执行者了解：犹他的市检察官在本市起诉 B、C 级轻罪，但由市里任命 | 无来源 |
| VA | Fairfax（independent city，`va-fairfax`）；Leesburg（town，`va-loudoun`）；Blacksburg（town，`va-montgomery`） | 排除 | 没有民选的证据。执行者了解：州法轻罪由 Commonwealth's Attorney 起诉（Fairfax 市与 Fairfax 县共用一位，已在名单上），市镇律师任命 | 无来源 |
| VA | Arlington（`va-arlington`，Census CDP，即 Arlington 县本身）；`va-fairfax`：Centreville, Reston, McLean, Burke, Annandale, Oakton, Fair Oaks, West Falls Church, Springfield, Tysons；`va-loudoun`：Ashburn, South Riding, Sterling；`va-prince-william`：Dale City, Linton Hall, Cherry Hill；`va-henrico`：Short Pump | 排除 | 非建制市（CDP）。Arlington 由县政府管理，检察官就是名单上的县 Commonwealth's Attorney | `us-census-geos-2024` |
| WA | Seattle（`wa-king`） | 保留（City Attorney） | 见第 1、4 节 | `wa-sea-clerk-terms`、`wa-sea-archives-ca`、`wa-sea-cao-about` |
| WA | `wa-king`：Bellevue, Kent, Renton, Federal Way, Kirkland, Redmond, Auburn, Sammamish, Shoreline, Burien, Issaquah, Des Moines, SeaTac, Bothell, Maple Valley, Mercer Island。`wa-snohomish`：Everett, Edmonds, Lake Stevens, Lynnwood。`wa-pierce`：University Place。`wa-clark`：Camas | 排除 | 西雅图市档案馆：西雅图的 Law Department 是全州唯一首长由选民选举的。其他城市的市律师不是民选（二手） | `wa-sea-archives-ca` |
| WA | Mill Creek East（`wa-snohomish`） | 排除 | 非建制市（CDP） | `us-census-geos-2024` |
| WI | Brookfield（`wi-waukesha`）；Wausau（`wi-marathon`）；Sheboygan（`wi-sheboygan`） | 排除 | 第二条不成立：威斯康星法院系统官方页面写明市法院对条例违规有专属管辖权，处罚是罚金（forfeiture）。执行者了解：州法规定的犯罪（含轻罪）由县 DA 起诉（Wis. Stat. §978.05），本轮州议会法规网站两次失败，没有读到条文。这三个市的律师是否民选没有查，因为第二条已经不成立 | `wi-courts-municipal` |

## 4. 保留城市的依据

### Los Angeles（City Attorney）

- 第一条：市检察官办公室的 About 页面写现任 City Attorney Hydee Feldstein Soto "elected in November 2022 and sworn into office in December 2022"。该办公室 2026-04-30 致市议会的信（市书记官 Council File 26-0489）说，在现行宪章下 City Attorney 是民选职位，既是市政法律顾问，也是可以起诉轻罪的刑事检察官。
- 第二条：About 页面写 Criminal Branch 起诉在市界内发生的刑事轻罪和违警罪，案件包括家暴、醉驾、枪支、盗窃。县 DA 的官方 FAQ 写明，DA 在全县起诉重罪，在 Burbank、Hawthorne、Hermosa Beach、Inglewood、Long Beach、Los Angeles、Pasadena、Redondo Beach、Santa Monica、Torrance 以外的城市起诉轻罪。也就是说，在 Los Angeles 市内，轻罪由 City Attorney 起诉。
- 宪章原文：美国法典库（amlegal）的宪章页面对 `curl` 和 WebFetch 都返回 403，按规则不再访问，所以没有引用宪章条文。搜索摘要提到相关条款是第 271(c) 条，本轮没有读到原文。

### San Diego（City Attorney）

- 第一条：市书记官出版的 2025 年版市宪章（含 2024-11-05 选举为止的修正）第 40 条："A City Attorney shall be elected for a term of four years in the manner prescribed by Section 10 of this Charter."
- 第二条：同一宪章第 40.1 条：City Attorney 与 San Diego 县 DA 对发生在市界内、违反州法的轻罪有并行管辖权（1953 年加入）。IBA 报告也写明 City Attorney 的 Criminal & Community Justice 分部起诉市界内的刑事轻罪和违警罪。
- 2023 年有人提议把办公室拆成任命的 Municipal Counsel 和民选的 City Attorney（只管刑事）。2025 年版宪章第 40 条仍是原来的写法，说明 2024 年 11 月以前没有通过这项修正。

### Seattle（City Attorney）

- 第一条：市书记官的 "Terms of Office for Elected Officials" 页面列出 City Attorney Erika Evans，"Elected 11/2025"，任期四年，"Term Expires: 12/2029"。市档案馆的历史页面写明，1977 年改组后 City Attorney 成为 Law Department 的民选首长，并且西雅图是全州唯一首长由选民选举的。
- 第二条：City Attorney 办公室的 About Us 页面写明 Criminal Division 在 Seattle Municipal Court 起诉轻罪、重轻罪和交通违警，案件包括醉驾、轻罪伤害、家暴、盗窃、非法侵入。这些是刑事案件，不是罚款性质的条例违规。
- 需要说明的一点：这些案件在西雅图市法院起诉，法律上的依据（州法把市界内轻罪交给市里负责，以及市法典如何吸收州法罪名）本轮没有读到条文。lead 如果要求第二条的依据必须是州法条文，需要补一次抓取（例如 RCW 39.34.180）。

### Long Beach（City Prosecutor）

- 第一条：市书记官 2026 年选举页面上的决议文本。决议说，2026-06-02 的初选原定选出 Mayor、City Attorney、City Auditor、City Prosecutor 和五个议员席位；到 2026-03-06 提名截止时，City Prosecutor 只有 Douglas P. Haubert 一人获提名，所以依市政法规第 1.15.150 条由市议会直接任命他，任期四年，从 2026 年 12 月的第三个星期二开始，该职位的初选取消，被任命者"shall qualify and take office and serve exactly as if elected"。这份文本没有决议编号，最后一页的通过日期和表决栏是空白，所以只能证明职位由选举产生，不能证明决议已经通过。IBA 报告也写 Long Beach 的 City Prosecutor 是另一个民选职位。
- 第二条：市 FY27 预算草案 City Prosecutor 一章："The City Prosecutor is responsible for the prosecution of adult misdemeanors and infraction violations of state and local law"，每年约 1 万到 1.4 万件。县 DA 的 FAQ 也把 Long Beach 列为 DA 不起诉轻罪的城市。
- Long Beach 的 City Attorney 是民选职位，但只处理市政法律事务（IBA 报告），排除。

### Redondo Beach（City Attorney）

- 第一条：市官方页面 "About the City Attorney"："Joy Ford is the elected City Attorney for the City of Redondo Beach. She was elected on March 4, 2025"。联盟名单也列有 Redondo Beach。
- 第二条：同一页面写 City Attorney 负责全部民事诉讼，"as well as prosecutes all misdemeanors and those felony cases referred back to the City Attorney's Office from the District Attorney"。县 DA 的 FAQ 把 Redondo Beach 列为 DA 不起诉轻罪的城市，所以市内的州法轻罪由 City Attorney 起诉。
- 搜索摘要还提到该市 Prosecution Division 页面和县 DA 的 Legal Policies Manual，本轮没有读这两份文件。

## 5. 给 r3-city-data 的选举信息

只记本轮读到的内容。四个城市的选举由谁办理（市书记官还是县选举机构），本轮一份来源都没有读到，`r3-city-data` 要按方案第 2.8 节用一次抓取确认。

| 城市 | 任期 | 选举制度 | 任期起始 | 其他 | 来源 |
|---|---|---|---|---|---|
| San Diego | 四年；连续任职不超过两届，超过两年的部分任期算一届（宪章 §40） | 初选与州初选同日，大选与州大选同日；初选得票前两名进入大选，只有一名合格候选人时宣布当选（宪章 §10）。Mayor 和 City Attorney 的选举自 1984 年起每四年一次，按此推下一次是 2028 年 | 选举后的 12 月 10 日上午 10 点；遇周末或假日顺延到下一个工作日（宪章 §40） | 宪章 §8 规定选举按市议会制定的选举法规办理 | `ca-sd-charter-2025` |
| Los Angeles | 未读到 | 未读到 | 未读到。现任者 2022 年 12 月宣誓就任 | 2026 年市宪章改革委员会建议把办公室拆成任命的民事办公室和民选的刑事检察官；一次搜索没有找到这项修正被列入 2026-11-03 选票的证据，也没有排除这种可能，本轮没有确认 | `ca-la-cao-about`、`ca-la-cf-26-0489` |
| Long Beach（City Prosecutor） | 四年 | 全市选举；提名截止时只有一人获提名、且没有登记的补写候选人时，市议会可直接任命（市政法规 §1.15.150） | 2026 年 12 月的第三个星期二（按日历是 2026-12-15，这是按决议文字推出的日期，决议本身没有写具体日子） | 2026 年 City Prosecutor 没有竞争性选举，现任者 Haubert 由任命续任；`history` 需要往前找有竞争的周期 | `ca-lb-cp-reso-2026` |
| Seattle | 四年 | 未读到 | 未读到；现任者任期到 2029 年 12 月 | 现任者 2025 年 11 月当选 | `wa-sea-clerk-terms` |
| Redondo Beach | 未读到 | 未读到 | 未读到 | 现任者 2025-03-04 当选，2015 年 2 月起为该市工作 | `ca-rb-ca-about` |
| Huntington Beach（未解决） | 未读到 | 未读到 | 未读到 | 现任者 Mike Vigliotta 于 2025 年 2 月由市议会任命，是 2026 年 11 月大选的 City Attorney 候选人（县选举处的候选人声明） | `ca-ocvote-hb-cs-2026` |

## 6. 未解决的城市（本轮不保留）

| 城市 | 已有的证据 | 缺什么 | 若补齐，记录应为 |
|---|---|---|---|
| Huntington Beach（`ca-orange`，geoid 0636000） | 民选：联盟名单（经 IBA 转引）；县选举处 2026 年大选的 City Attorney 候选人声明。职权：2022 年 Measure N 选民手册里的宪章第 309(b) 条（提议修正后的写法），"Prosecute on behalf of the people any or all criminal cases arising from violation of the provisions of this Charter or of City ordinances and such state misdemeanors as the City has the power to prosecute, unless otherwise provided by the City Council" | 一份官方来源，说明本市实际起诉州法轻罪，例如 Orange 县 DA 依 Government Code §41803.5 的同意、市议会的决议或 City Attorney 办公室的官方说明。候选人声明只提到起诉露宿等"quality of life crimes"，这类案件多属市政条例。市官网的 City Attorney 页面已改版，原地址返回 404。Measure N 是否通过本轮也没有查 | `ca-huntington-beach-city`，`city_attorney`，`parent_id` 为 `ca-orange` |
| Oakland（`ca-alameda`，geoid 0653000） | 民选：联盟名单。IBA 附表把 Oakland 的民事和起诉职责标为 "Combined"，但没有说明起诉的是什么案件 | Oakland 市宪章关于 City Attorney 职权的条文，或 Alameda 县 DA 关于 Oakland 轻罪由谁起诉的说明。Alameda 县 DA 的网站返回 403 | `ca-oakland-city`，`city_attorney`，`parent_id` 为 `ca-alameda` |
| Bentonville（`ar-benton`，geoid 0505320） | 第二条：市官方页面写 Staff Attorney 起诉市内全部轻罪和违规 | 该职位如何产生。搜索摘要提到阿肯色州法（A.C.A. §16-21-115）允许检察官指定市律师起诉州法轻罪，也提到阿肯色有些城市选举市律师，这两点本轮都没有读原文。需要 Bentonville 市政法规或 Benton 县选举结果 | `ar-bentonville-city`，`office_title_code` 视职称而定，`parent_id` 为 `ar-benton` |

## 7. 抓取记录（45 次）

| # | 方式 | 地址或查询 | 结果 |
|---|---|---|---|
| 1 | 搜索 | 加州民选 City Attorney 名单 | 得到 IBA 报告等链接 |
| 2 | curl | sandiego.gov，IBA 23-28 报告 PDF | 成功 |
| 3 | 搜索 | San Diego 宪章第 40.1 条 | 得到 2025 年版宪章链接 |
| 4 | curl | sandiego.gov，2025 年版宪章 PDF | 成功 |
| 5 | 搜索 | Los Angeles 宪章第 271 条 | 得到 amlegal 链接 |
| 6 | curl | codelibrary.amlegal.com，LA 宪章 | 403 |
| 7 | WebFetch | 同上 | 403，此后不再访问该主机 |
| 8 | 搜索 | 限 lacity 域名的宪章条文 | 得到 About 页面和 CF 26-0489 |
| 9 | curl | cityclerk.lacity.org，CF 26-0489 信件 PDF | 成功 |
| 10 | 搜索 | LA 2026 年拆分 City Attorney 的宪章修正 | 没有找到 |
| 11 | curl | cityattorney.lacity.gov/about | 成功 |
| 12 | 搜索 | Long Beach City Prosecutor | 得到预算和决议链接 |
| 13 | curl | longbeach.gov，City Prosecutor 任命决议 PDF | 成功 |
| 14 | curl | longbeach.gov，FY27 预算 City Prosecutor 一章 PDF | 成功 |
| 15 | 搜索 | Seattle City Attorney Criminal Division | 得到 About Us 链接 |
| 16 | curl | seattle.gov/cityattorney/about-us | 成功 |
| 17 | 搜索 | Seattle 宪章第 XIII 条 | 得到书记官和档案馆链接 |
| 18 | curl | seattle.gov，书记官任期表 | 成功（重定向到 /city-clerk/） |
| 19 | curl | seattle.gov，市档案馆历史页面 | 成功（重定向到 /city-archives/） |
| 20 | 搜索 | Huntington Beach City Attorney | 得到 Measure N 链接 |
| 21 | curl | ocvote.org，2022 年 Measure N PDF | 成功 |
| 22 | 搜索 | Huntington Beach 社区起诉（限官方域名） | 得到市官网和候选人声明链接 |
| 23 | curl | huntingtonbeachca.gov，City Attorney 页面 | 404 |
| 24 | 搜索 | Huntington Beach 与 §41803.5 | 没有本市的结果 |
| 25 | curl | da.lacounty.gov/node/143 | 成功 |
| 26 | 搜索 | Redondo Beach City Attorney（限官方域名） | 得到市页面和县 DA FAQ 链接 |
| 27 | curl | redondo.org，About the City Attorney | 成功 |
| 28 | curl | da.lacounty.gov，Office FAQs | 成功 |
| 29 | 搜索 | Chula Vista 轻罪起诉 | 得到县 DA 分部页面链接 |
| 30 | curl | sdcda.org，Criminal Divisions | 成功 |
| 31 | 搜索 | Oakland City Attorney 与轻罪 | 没有 Oakland 的官方结果 |
| 32 | curl | da.alamedacountyca.gov/?p=1625 | 403 |
| 33 | 搜索 | Dublin（俄亥俄）Director of Law | 得到 RFP 链接 |
| 34 | curl | dublinohiousa.gov，法律服务 RFP PDF | 成功 |
| 35 | 搜索 | Mason（俄亥俄）law director | 得到市政府页面链接 |
| 36 | curl | imaginemason.org，市政府页面 | 403 |
| 37 | WebFetch | 同上 | 成功 |
| 38 | 搜索 | Bentonville 市律师 | 得到 Legal Department 链接 |
| 39 | curl | bentonvillear.com/302/Legal-Department | 成功（重定向到 bentonville.ar.gov） |
| 40 | curl | docs.legis.wisconsin.gov，第 978 章（项目数据里已有的地址） | 502 |
| 41 | WebFetch | 同上 | 502，此后不再访问该主机 |
| 42 | 搜索 | 威斯康星市法院管辖 | 得到法院系统页面链接 |
| 43 | curl | wicourts.gov，市法院 Function 页面 | 成功 |
| 44 | curl | 维基百科 City attorney 条目（搜索结果里的地址） | 成功，但没有全国名单，未使用 |
| 45 | curl | ocvote.gov，2026 年 Huntington Beach City Attorney 候选人声明 PDF | 成功 |

## 8. 来源

除 `us-census-geos-2024` 外都在 2026-12-14 通过网络读取。`us-census-geos-2024` 是 Census 流水线已下载到系统临时目录的同一个文件，本轮在本地读取，没有计入抓取次数。

| id | 标题 | 发布者 | 等级 | 说明 |
|---|---|---|---|---|
| `ca-sd-iba-23-28` | IBA Report 23-28: Initial Analysis of a Ballot Proposal to Divide the City Attorney's Office | City of San Diego, Office of the Independent Budget Analyst | official | 对圣迭戈以外城市的说法是转引，排除时按二手对待 |
| `ca-sd-charter-2025` | Charter of the City of San Diego (2025 edition) | City of San Diego, Office of the City Clerk | official | |
| `ca-la-cao-about` | About - LA City Attorney's Office | Office of the Los Angeles City Attorney | official | |
| `ca-la-cf-26-0489` | Re: Possible Charter Changes to the Structure of the City Attorney's Office (Council File 26-0489) | Office of the Los Angeles City Attorney | official | 2026-04-30 的信，存于市书记官网站 |
| `ca-lada-faq` | Office FAQs | Los Angeles County District Attorney's Office | official | |
| `ca-lada-overview` | Office Overview | Los Angeles County District Attorney's Office | official | 写明 10 个城市有市检察官处理轻罪 |
| `ca-lb-cp-reso-2026` | Resolution providing for the appointment of Douglas P. Haubert to the office of City Prosecutor | City of Long Beach, City Clerk | official | 未签署的文本，见第 4 节 |
| `ca-lb-fy27-cp` | FY 27 Proposed Budget: City Prosecutor | City of Long Beach | official | |
| `ca-rb-ca-about` | About the City Attorney | City of Redondo Beach | official | |
| `ca-ocvote-hb-measure-n-2022` | Measure N, City of Huntington Beach Charter Amendment (November 2022) | Orange County Registrar of Voters | official | 宪章条文是提议修正后的写法 |
| `ca-ocvote-hb-cs-2026` | Candidate statement of Mike Vigliotta, Huntington Beach City Attorney (November 2026) | Orange County Registrar of Voters | official | 内容是候选人自述 |
| `ca-sdcda-divisions` | Criminal Divisions | San Diego County District Attorney | official | |
| `wa-sea-cao-about` | About Us - Seattle City Attorney's Office | City of Seattle | official | |
| `wa-sea-clerk-terms` | Terms of Office for Elected Officials | City of Seattle, Office of the City Clerk | official | |
| `wa-sea-archives-ca` | History of the Office of City Attorney/Corporation Counsel | Seattle Municipal Archives | official | |
| `oh-dublin-rfp-2024` | Request for Proposals: Legal Services | City of Dublin, Ohio | official | 转述市宪章，不是宪章原文 |
| `oh-mason-govt` | Council/Manager Government | City of Mason, Ohio | official | 以 WebFetch 读取 |
| `ar-bentonville-legal` | Legal Department | City of Bentonville | official | |
| `wi-courts-municipal` | Municipal courts: Function | Wisconsin Court System | official | |
| `us-census-geos-2024` | ACS 2024 5-year Summary File geography file (Geos20245YR.txt) | U.S. Census Bureau | official | 用 NAME 字段的类型后缀判断 CDP |

完整的网址见第 9 节 JSON 里的来源对象；未保留城市用到的来源网址如下：

- `ca-ocvote-hb-measure-n-2022`：https://www.ocvote.org/fileadmin/user_upload/measures/gen2022/HB_3_N-LAYOUT.pdf
- `ca-ocvote-hb-cs-2026`：https://ocvote.gov/fileadmin/user_upload/elections/GEN2026/cs/5095-1.pdf
- `ca-sdcda-divisions`：https://www.sdcda.org/office/criminal-divisions
- `oh-dublin-rfp-2024`：https://dublinohiousa.gov/alpha/wp-content/uploads/2020/07/Legal-Services-RFP-Final.pdf
- `oh-mason-govt`：https://imaginemason.org/city-government/councilmanager-government
- `ar-bentonville-legal`：https://www.bentonville.ar.gov/302/Legal-Department
- `wi-courts-municipal`：https://www.wicourts.gov/courts/municipal/function.htm
- `us-census-geos-2024`：https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/documentation/Geos20245YR.txt

## 9. 需要 lead 或所有者决定的事

1. **Redondo Beach** 是筛选新加的城市，两条都有官方来源，照方案做基础档。如果所有者只想要点名的四个城市，请明确告知。
2. **Los Angeles 2026 年的宪章修正。** 市宪章改革委员会建议把 City Attorney 办公室拆分。本轮没有确认这项建议是否进入 2026-11-03 的选票、是否通过。不论结果如何，轻罪仍由一个民选职位起诉，加入的结论不变，但下一周期的职位名称和结构可能变化，`r3-city-data` 应当核实。
3. **Seattle 第二条的法律依据。** 官方页面证明 City Attorney 起诉醉驾、伤害、盗窃等刑事轻罪，但本轮没有读到州法条文。lead 决定是否要求补一次抓取。
4. **Long Beach 的决议文本未签署。** 它足以证明 City Prosecutor 由选举产生；现任者是否已按决议续任，`r3-city-data` 应当用官方来源确认。
5. **三个未解决的城市**（第 6 节）。Huntington Beach 最接近加入，只缺 DA 同意或市里实际起诉州法轻罪的官方说明。
6. **18 个州的排除理由没有来源**（第 2 节第 4 点）。按规则它们本来就不能加入，但如果 lead 抽查这些州，会发现没有可以对照的页面。可以接受这一点，也可以另给少量抓取补二手来源。风险较高的是明尼苏达、密歇根、犹他、得州、亚利桑那，因为这些州的市检察官确实起诉轻罪，排除只取决于"任命"这一点。
7. **加州名单的时效。** 联盟名单是 2022 年的，数字加起来差 1 个城市，2022 年以后的变化没有查。

## 10. city_offices

`place_geoid` 是方案第 2.4 节 crosswalk 需要的字段，取自 `us-census-geos-2024`，一并写入，`r3-census` 可以直接使用。

```json
{
  "city_offices": [
    {
      "id": "ca-los-angeles-city",
      "state": "CA",
      "place_geoid": "0644000",
      "name_en": "Los Angeles",
      "display_name_en": "City of Los Angeles",
      "office_title_code": "city_attorney",
      "parent_id": "ca-los-angeles",
      "src": ["ca-la-cao-about", "ca-la-cf-26-0489", "ca-lada-faq"],
      "sources": [
        {"id": "ca-la-cao-about", "url": "https://cityattorney.lacity.gov/about", "title": "About - LA City Attorney's Office", "publisher": "Office of the Los Angeles City Attorney", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-la-cf-26-0489", "url": "https://cityclerk.lacity.org/onlinedocs/2026/26-0489_misc_pc_CA_4-30-26.pdf", "title": "Re: Possible Charter Changes to the Structure of the City Attorney's Office (Council File 26-0489)", "publisher": "Office of the Los Angeles City Attorney", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-lada-faq", "url": "https://da.lacounty.gov/about/office-faqs?zoom_highlight=DO", "title": "Office FAQs", "publisher": "Los Angeles County District Attorney's Office", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
      ]
    },
    {
      "id": "ca-san-diego-city",
      "state": "CA",
      "place_geoid": "0666000",
      "name_en": "San Diego",
      "display_name_en": "City of San Diego",
      "office_title_code": "city_attorney",
      "parent_id": "ca-san-diego",
      "src": ["ca-sd-charter-2025", "ca-sd-iba-23-28"],
      "sources": [
        {"id": "ca-sd-charter-2025", "url": "https://www.sandiego.gov/sites/default/files/2025-02/city-of-san-diego-charter-2025-online.pdf", "title": "Charter of the City of San Diego (2025 edition)", "publisher": "City of San Diego, Office of the City Clerk", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-sd-iba-23-28", "url": "https://www.sandiego.gov/sites/default/files/23-28_initial_review_of_ballot_measure_to_divide_the_city_attorneys_office.pdf", "title": "IBA Report 23-28: Initial Analysis of a Ballot Proposal to Divide the City Attorney's Office", "publisher": "City of San Diego, Office of the Independent Budget Analyst", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
      ]
    },
    {
      "id": "wa-seattle-city",
      "state": "WA",
      "place_geoid": "5363000",
      "name_en": "Seattle",
      "display_name_en": "City of Seattle",
      "office_title_code": "city_attorney",
      "parent_id": "wa-king",
      "src": ["wa-sea-clerk-terms", "wa-sea-archives-ca", "wa-sea-cao-about"],
      "sources": [
        {"id": "wa-sea-clerk-terms", "url": "https://www.seattle.gov/city-clerk/agendas-and-legislative-resources/terms-of-office-for-elected-officials", "title": "Terms of Office for Elected Officials", "publisher": "City of Seattle, Office of the City Clerk", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "wa-sea-archives-ca", "url": "https://www.seattle.gov/city-archives/seattle-facts/city-officials/corporation-counselcity-attorney/history", "title": "History of the Office of City Attorney/Corporation Counsel", "publisher": "Seattle Municipal Archives", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "wa-sea-cao-about", "url": "https://www.seattle.gov/cityattorney/about-us", "title": "About Us - Seattle City Attorney's Office", "publisher": "City of Seattle", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
      ]
    },
    {
      "id": "ca-long-beach-city",
      "state": "CA",
      "place_geoid": "0643000",
      "name_en": "Long Beach",
      "display_name_en": "City of Long Beach",
      "office_title_code": "city_prosecutor",
      "parent_id": "ca-los-angeles",
      "src": ["ca-lb-cp-reso-2026", "ca-lb-fy27-cp", "ca-lada-faq", "ca-sd-iba-23-28"],
      "sources": [
        {"id": "ca-lb-cp-reso-2026", "url": "https://longbeach.gov/globalassets/city-clerk/media-library/documents/elections/2026/appointment-of-doug-haubert-to-the-office-of-city-prosecutor", "title": "Resolution providing for the appointment of Douglas P. Haubert to the office of City Prosecutor", "publisher": "City of Long Beach, City Clerk", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-lb-fy27-cp", "url": "https://www.longbeach.gov/globalassets/finance/media-library/documents/city-budget-and-finances/budget/budget-documents/fy-27-proposed-budget/16-city-prosecutor", "title": "FY 27 Proposed Budget: City Prosecutor", "publisher": "City of Long Beach", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-lada-faq", "url": "https://da.lacounty.gov/about/office-faqs?zoom_highlight=DO", "title": "Office FAQs", "publisher": "Los Angeles County District Attorney's Office", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-sd-iba-23-28", "url": "https://www.sandiego.gov/sites/default/files/23-28_initial_review_of_ballot_measure_to_divide_the_city_attorneys_office.pdf", "title": "IBA Report 23-28: Initial Analysis of a Ballot Proposal to Divide the City Attorney's Office", "publisher": "City of San Diego, Office of the Independent Budget Analyst", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
      ]
    },
    {
      "id": "ca-redondo-beach-city",
      "state": "CA",
      "place_geoid": "0660018",
      "name_en": "Redondo Beach",
      "display_name_en": "City of Redondo Beach",
      "office_title_code": "city_attorney",
      "parent_id": "ca-los-angeles",
      "src": ["ca-rb-ca-about", "ca-lada-faq", "ca-sd-iba-23-28"],
      "sources": [
        {"id": "ca-rb-ca-about", "url": "https://www.redondo.org/departments/city_attorney/about_the_city_attorney.php", "title": "About the City Attorney", "publisher": "City of Redondo Beach", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-lada-faq", "url": "https://da.lacounty.gov/about/office-faqs?zoom_highlight=DO", "title": "Office FAQs", "publisher": "Los Angeles County District Attorney's Office", "tier": "official", "retrieved": "2026-12-14", "archived_url": null},
        {"id": "ca-sd-iba-23-28", "url": "https://www.sandiego.gov/sites/default/files/23-28_initial_review_of_ballot_measure_to_divide_the_city_attorneys_office.pdf", "title": "IBA Report 23-28: Initial Analysis of a Ballot Proposal to Divide the City Attorney's Office", "publisher": "City of San Diego, Office of the Independent Budget Analyst", "tier": "official", "retrieved": "2026-12-14", "archived_url": null}
      ]
    }
  ]
}
```

`ca-lada-overview`（https://da.lacounty.gov/node/143）只在第 3 节作为补充引用，没有放进任何城市的 `src`。

# r2-light-central 研究记录

日期：2026-12-13。范围：IL、MN、MI、OH、IN、WI、MO、OK、AR 的 25 个待补选区。按 plan-round2 第 6 节做 light pass，只处理了排序里的前 12 个，累计抓取到上限后停止。

## 1. 结果

完成 9 个选区，每个都有 elections（带 `"coverage": "basic"`）、voting、candidates 三个文件，并通过 `validate_data.py --strict --ids <id>`：

il-dupage、il-cook、mn-hennepin、mi-wayne、il-lake、il-will、mi-macomb、mo-st-louis、mi-washtenaw。

放弃 3 个，不留文件：

| 选区 | 原因 |
|---|---|
| il-champaign | 县书记官网站（champaigncountyclerk.com）的历史结果页由脚本渲染，2024 年认证结果的文件地址拿不到；之前试过的 champaigncountyclerk.gov 和 .il.gov 域名都连不上。 |
| mi-oakland | 县选举网站只列 2025 和 2026 年的结果；搜索给出的 2024 年官方结果 PDF 所在域名已失效，mielections.us 对 curl 返回 403，WebFetch 连接被拒；Clarity 页面由脚本渲染。 |
| oh-franklin | 县选举委员会 2024 年认证结果的三个 PDF 地址都返回 404；俄亥俄州务卿的 2024 官方结果页返回 403（维护页）。搜索只给出得票者名单（Shayla Favor 对 John Rutan），没有票数，不能写入。 |

没有做的 13 个（ok-tulsa、mn-washington、in-hamilton、wi-waukesha、mi-ingham、oh-warren、in-tippecanoe、mn-scott、ar-benton、wi-marathon、in-monroe、wi-sheboygan、in-bartholomew）：抓取次数已超过 90 次上限，没有开始，不写文件。其中 mn-washington 和 mn-scott 的 2026 年结果已在已下载的明尼苏达州务卿文件里（Washington 的 Kevin M. Magnuson 无竞争，Scott 的 Ron Hocevar 对 Allen Andersen），只差县页面的现任者姓名和选举机构网址，可以优先补。

## 2. 抓取次数

累计约 94 次，超过 90 次的上限，原因是前几个选区试探地址时有不少失败请求（Hennepin 一个选区就用了 10 次以上，Macomb 约 12 次）。按类型：curl 69 次，网络搜索 17 次（用来找官方文件地址），WebFetch 7 次，内置浏览器 1 次（读取 St. Louis County 检察官网站，curl 和 WebFetch 都是 403）。州级抓取：伊利诺伊 4 次（三条法条加州选举委员会首页），密苏里 1 次，明尼苏达 1 次（382.01）。伊利诺伊超出每州 2 次的限额，因为前两条法条没有写明选举年份。

## 3. 各州来源和做法

**明尼苏达（Hennepin）。** 2026 年 8 月 11 日初选和 11 月 3 日大选的结果来自州务卿结果文件 `electionresultsfiles.sos.mn.gov/20260811/cntyRaces.txt` 和 `20261103/cntyRaces.txt`，curl 可用。Hennepin 的 County Attorney 在 2026 年选出了新人（Cedrick Frazier，258,056 票对 Anders Folk 的 249,380 票），他要到 2027 年 1 月才就任，所以 `incumbent.name` 写现任 Mary Moriarty（来源：hennepinattorney.org 的欢迎页，写明她 2022 年当选）。初选是不分党派的前两名制，前两名都进入大选，数据里只把得票最多的 Frazier 标为 winner（校验器要求一场只有一个 winner）。选举机构页面 hennepincounty.gov/services/elections 要由脚本渲染，用 WebFetch 读到名称，电话 612-348-5151 取自同站 election-results 页面的静态 HTML。投票方式照抄 mn-ramsey 已核实的全州规则，引用的是同一批 Ramsey County 页面，并把这些来源对象复制进文件。

**伊利诺伊。** 州表里只有 term_years 已核实，其余字段保持未核实。三条法条（55 ILCS 5/3-1001、3-9001 和 10 ILCS 5/2A-1.2）里只有 2A-1.2 与本职位相关，它写“appropriate even-numbered years”，没有年份，所以三个选区的 `next_election.cycle` 都是 null。DuPage 的 2024 年和 2020 年大选都无竞争（Robert Berlin 332,993 票和 351,749 票），结果来自县选举处的认证 PDF；2016 年没有再回溯。Cook 的 2024 年结果来自县书记官的综合汇总报告（2024-11-26 认证），三位候选人的得票之和等于报告上的合计 1,953,761。Cook 的县书记官只管郊区 Cook，芝加哥市由另一个机构负责，选举机构名称里已写明。Lake 的结果来自县书记官存档页链接的 Clarity 站点（`summary.json`，是 gzip 压缩的 JSON）。Will 的结果来自县书记官的 2024 年 Canvass Book，Glasgow 无竞争，没有往前回溯。

**密歇根。** 州表只核实了 term_years。州选举局网站 mielections.us 这次访问不了，所以没有州级链接，也没有投票方式。Wayne 的结果来自县书记官的官方结果 PDF（curl 返回 403，WebFetch 能下载，用 pdftotext 读取）。Wayne 的 Kerry Lee Morgan 属自由党，Worthy 属民主党。Macomb 的 2024 年结果来自县书记官的选举数据库，下载的是分选区 CSV，县合计是我把 308 个选区行相加得到的，候选人票数加写入票等于表上的 Total Votes Cast（490,514）。Washtenaw 的 2024 年大选无竞争，2020 年大选也无竞争，所以另记了 2020 年民主党初选（三人竞争），数据来自县书记官的选举数据库。

**密苏里。** St. Louis County 的结果来自选举委员会的 `el261103/Results.pdf`，文件头写 Official Results，运行日期 2026-11-17。Melissa Price Smith 连任，现任姓名来自检察官办公室自己的网站（stlcopa.stlouiscountymo.gov），该站对 curl 和 WebFetch 都返回 403，只能用内置浏览器读取，已关闭自己的标签页。RSMo 56.010 写明 1982 年起每四年选举，按计划第 6.3 节的做法，把 `next_election.cycle` 填为 2030 并标 verified，没有写 contests 和 key_dates。

**其他州。** OH、IN、WI、OK、AR 没有选区完成，州级抓取（条文和投票说明页）没有进行。

## 4. 需要 lead 决定或确认的事

- `next_election.cycle` 的 2030：明尼苏达的 mn-hennepin 引用 Minn. Stat. 382.01（“1918 年选举，其后每四年”），密苏里的 mo-st-louis 引用 RSMo 56.010。mn-ramsey 同样写 2030，但标的是 unverified，三者写法不一致，请统一。
- Hennepin 的 2026 年大选选出了新人，Moriarty 的任期到 2027 年 1 月为止。月度流水线在就任后要更新 `incumbent.name`。
- 各州法律没有给出 `since`（就任日期）的，一律写未核实；只有 il-dupage 的县页面写明了宣誓日期 2010-12-14，mi-washtenaw 的 `how` 取自县页面的 “elected”。
- 电话：il-cook、mi-macomb 的选举机构电话没有在页面上找到，留 null。il-will 的电话 815-740-4615 取自 Canvass Book 页眉的书记官联系方式。
- mi-macomb 的选举机构网址暂用县书记官的选举数据库 `pastelections.macombgov.org`，因为县书记官的主页地址没有找到。

## 5. 州级事实（供回填州表）

这次没有核实到可以回填 `data/states.json` 的新州级字段，只有两条选举年份的条文依据。IL 的 3 个县一致，没有给出年份。

```json
{
  "MN": {
    "next_cycle_basis": {
      "v": "elected at the general election in 1918 and every four years thereafter",
      "source": {
        "url": "https://www.revisor.mn.gov/statutes/cite/382.01",
        "title": "Minnesota Statutes, section 382.01",
        "publisher": "Minnesota Office of the Revisor of Statutes",
        "tier": "official",
        "retrieved": "2026-12-13"
      }
    }
  },
  "MO": {
    "next_cycle_basis": {
      "v": "elected at the general election in 1982 and every four years thereafter",
      "source": {
        "url": "https://revisor.mo.gov/main/OneSection.aspx?section=56.010",
        "title": "RSMo 56.010 Prosecuting attorney, election, qualifications",
        "publisher": "Missouri Revisor of Statutes",
        "tier": "official",
        "retrieved": "2026-12-13"
      }
    }
  },
  "IL": {
    "next_cycle_basis": {
      "v": null,
      "note": "10 ILCS 5/2A-1.2(a)(5) lists State's Attorney among county officers elected in the appropriate even-numbered years; no year is printed",
      "source": {
        "url": "https://www.ilga.gov/Documents/legislation/ilcs/documents/001000050K2A-1.2.htm",
        "title": "10 ILCS 5/2A-1.2 Consolidated schedule of elections",
        "publisher": "Illinois General Assembly",
        "tier": "official",
        "retrieved": "2026-12-13"
      }
    }
  }
}
```

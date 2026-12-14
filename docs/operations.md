# 所有者操作手册

本手册写给站点所有者，按 `docs/plan.md` 第 18 节的顺序列出只有所有者能做的事，并说明日常维护：审核月度 Pull Request、批准分数、切换统计同意模式和保留期、导出统计数据、制作带小单元格抑制的表格，以及重新启用被 GitHub 停用的定时任务。

文中的 `<collector-host>`、`<owner>`、`<repo>` 都是占位符，使用时换成自己的值。任何密钥都不要写进仓库文件、Issue、Pull Request 或聊天记录。

## 目录

1. 首次设置（第 18 节第 1 至 4 项）
2. 每月审核更新 Pull Request（第 5 项）
3. 批准候选人分数（第 5 项）
4. IRB 认定与统计设计（第 6 项）
5. 部署统计收集端（第 7 项）
6. 切换同意模式和保留期
7. 导出统计数据
8. 制作带小单元格抑制的表格
9. 站点名称、许可证和优先选区
10. 请母语者审校新语言
11. 把基础档选区升级为完整档
12. 市检察官页面
13. 当选但尚未就任（`incumbent_elect`）
14. 可选事项（第 10 项）
15. 重新启用被停用的定时 workflow
16. 常见问题

## 1. 首次设置

### 1.1 注册账号 `aadavote` 并建用户站点仓库

站点地址是 `https://aadavote.github.io/`，这是 GitHub 的用户站点：仓库名必须与账号名完全一致，写成 `<账号名>.github.io`，站点才会发布在根路径 `/`。`config/site.json` 的默认值已经按这个地址填好（`base_url` 为 `https://aadavote.github.io/`，`repo_url` 为 `https://github.com/aadavote/aadavote.github.io`）。

1. 用项目专用邮箱注册 GitHub 账号，账号名填 `aadavote`。注册前再确认一次这个名字仍然可用；被占用时告诉 lead，另选一个中性名称，构建配置随之修改。账号资料里不要写真实姓名、学校或单位。
2. 打开 Settings → Emails：
   - 勾选 “Keep my email addresses private”；
   - 勾选 “Block command line pushes that expose my email”。
   - 记下页面上显示的 noreply 地址（形如 `<数字>+aadavote@users.noreply.github.com`），提交代码时用这个地址，git 的 `user.name` 写 `aadavote`。
3. 新建公开仓库（Public），仓库名填 `aadavote.github.io`。不要勾选自动生成 README 或许可证，仓库保持为空。
4. 告诉 lead 仓库已建好。lead 负责首次推送，并在推送前检查所有提交的作者信息。

`deploy-pages` workflow 构建时用 GitHub 提供的实际仓库和 Pages 地址覆盖配置里的默认值（环境变量 `SITE_BASE_URL` 和 `GITHUB_REPOSITORY`），所以即使账号名最后有变，线上的 sitemap、`hreflang` 和纠错链接也会指向正确的地址。站内链接全部是相对路径。

### 1.2 Pages 来源设为 GitHub Actions

仓库 Settings → Pages → Build and deployment → Source，选 “GitHub Actions”。之后每次有提交进入 `main`，`deploy-pages` workflow 都会校验数据、运行测试、构建并发布站点。

### 1.3 允许 GitHub Actions 创建 Pull Request

仓库 Settings → Actions → General → Workflow permissions：

- 保持 “Read repository contents and packages permissions”（只读）即可，各 workflow 已经在文件里写明自己需要的权限；
- 勾选 “Allow GitHub Actions to create and approve pull requests”。

不勾选这一项，`monthly-update`、`census-refresh` 和 `approve-scores` 在最后一步开 PR 时会失败。

### 1.4 Anthropic Console 与 API key

1. 用项目邮箱注册 Anthropic Console（platform.claude.com）。
2. 在 Settings → Limits 设置月度消费上限。一次完整的月度运行大约调用几十到上百次模型并做若干次网页检索，费用随选区和候选人数量增长。建议先设一个较低的上限，看过第一次运行的 API 用量（PR 说明末尾有统计）再调整。
3. 确认组织允许 web search 工具：Console 的 Settings → Capabilities（或同类页面）里不要关闭 web search。被关闭时，月度运行会在日期、候选人、证据三步报 400 错误。
4. 新建一个 API key，复制一次。
5. 仓库 Settings → Secrets and variables → Actions → Secrets → New repository secret：名称 `ANTHROPIC_API_KEY`，值为刚才的 key。这个 secret 只在 `monthly-update.yml` 里使用，该 workflow 只由定时和手动触发，不在 fork 的 PR 上运行。

模型、检索次数和每次运行的上限在 `config/update.json` 里：

| 字段 | 含义 | 默认 |
|---|---|---|
| `model` | 起草用的模型 | `claude-opus-5-5` |
| `translation_model` | 翻译用的模型 | 同上 |
| `effort` | 推理深度（`low`、`medium`、`high`、`xhigh`、`max`） | `high` |
| `lookahead_months` | 只处理下次选举在这么多个月以内的选区 | 18 |
| `max_jurisdictions_per_run` | 每次最多处理的选区数 | 12 |
| `max_searches_per_jurisdiction` | 每个选区每一步最多检索次数 | 8 |
| `max_candidates_per_run` | 每次最多检索证据的候选人数 | 40 |
| `max_searches_per_candidate` | 每位候选人最多检索次数 | 6 |

选区先按下次选举的年份排序，年份近的在前；同一年份内按 `data/jurisdictions.json` 的优先级名次处理。所以上限不够时，先做选举最近的选区，其次是大城市所在、亚裔占比高的 Tier 1 选区，其余顺延到下个月，并在 PR 说明的 “Skipped and errors” 一节列出。

第一次运行建议手动触发并只跑一个选区：Actions → Monthly update → Run workflow，`ids` 填一个选区 id（例如 `va-fairfax`），确认结果正常后再让定时任务接手。

## 2. 每月审核更新 Pull Request

`monthly-update` 在每月 3 日 14:17（UTC）运行，结束时开一个标题为 “Monthly data update YYYY-MM” 的 PR。它只起草，不会直接改动 `main`。

### 2.1 先让校验跑起来

由 GitHub Actions 机器人开的 PR 不会自动触发 `validate` workflow（这是 GitHub 的规定，防止 workflow 互相触发）。月度运行在开 PR 之前已经跑过一遍数据校验和构建，结果写在 PR 说明的 “Validation” 一节。如果还想在 PR 上看到完整的检查，任选一种办法：

- 关闭 PR 再立即重新打开（由你本人操作，会触发 `validate`）；
- 或者在 Actions → Validate → Run workflow 里，把 “Use workflow from” 选成该 PR 的分支后运行。

### 2.2 按顺序审核

PR 说明按风险从高到低排列，建议照这个顺序看：

1. **Officeholder changes**：新任期已经开始的当选人，月度运行第一步 `promote` 已把他们写成现任者。逐条打开该办公室的官方页面，确认新任者确已就任，详见第 13 节。
2. **Dates changed**：已核实的日期被改了。逐条打开来源链接，确认新日期确实写在官方页面上，并且是这个职位、这个周期的场次。日期变更会让日历订阅里的事件序号加 1，订阅者的日历会自动更新。
3. **Dates verified on official pages**：原来未核实、这次核实通过的日期。脚本已经重新抓取页面并找到了日期字符串，但仍要人工确认它对应的是正确的场次和截止类型（例如登记截止和邮寄选票申请截止容易混淆）。
4. **Needs manual check**：没有写成 verified 的候选值，附原因。常见原因有：来源不在官方域名内、页面上找不到日期字符串、页面无法抓取（常见于扫描版 PDF）。需要采用的，请手动编辑对应的 `data/elections/<id>.json`，填好来源和取得日期，`status` 写 `verified`。截止时间（`time_local`）和 `note_code`（例如 postmarked_by）脚本不会自动写入，一律在这里列出，由你手动补。
5. **Candidates**：新增或更新的候选人。确认姓名拼写与官方名单一致，党派和状态正确。没有出现在已有场次里的候选人，`contest_ids` 会留空并列在 Needs manual check 里。
6. **Evidence items**：新证据条目。`Quote check` 为 `failed` 的条目不会用于评分，可以删掉，或者找到原文后改正引语并把 `quote_check` 改为 `passed`。对 `passed` 的条目，抽查引语在来源页面上的上下文，确认证据类型（A、B、C、D）和维度标得对。
7. **Score drafts**：分数草稿，状态一律是 `draft`，网站只显示 “assessment pending review”。草稿的审核见第 3 节，可以和本 PR 分开处理。
8. **Translations**：新增或更新的译文数量。`Rejected` 表示译文的占位符与英文不一致而被丢弃，这些条目会继续显示英文。

另外看一眼 `data/scores/search-logs/<选区 id>.json`：同一场选举的每位候选人都应检索了同一组来源类型（竞选网站、现任办公室官网、当地报纸问卷、Ballotpedia 问卷、辩论记录）和同一组域名。某位候选人的竞选网站域名不在 `allowed_domains` 里时，他的证据会被列为 “source outside the domains searched for this race”。处理办法：在 `data/candidates/<选区 id>.json` 里为该候选人补上 `campaign_url`（附来源），或者把当地报纸的域名加到 `config/update.json` 的 `evidence_domains_by_jurisdiction`，例如：

```json
"evidence_domains_by_jurisdiction": {
  "va-fairfax": ["example-newspaper.com"]
}
```

加了域名之后，同一选区所有候选人都会在这些域名里检索，保持对等。

### 2.3 修改与合并

- 小的修正可以直接在 PR 分支上编辑（GitHub 网页上打开文件，点铅笔图标，提交到同一分支）。
- 看完之后点 “Merge pull request”。合并由你本人完成，会触发 `deploy-pages`，几分钟后网站更新。
- 不想采用的 PR 直接关闭即可，下个月会重新起草。

## 3. 批准候选人分数

分数草稿只有在你逐条看过证据之后才能批准。

1. 打开 `data/scores/<候选人 id>.json`，对照 `data/evidence/<候选人 id>.json` 检查每个维度：
   - `evidence_ids` 指向的条目都是 `quote_check: passed`；
   - `rationale_en` 与证据内容相符，用语中性；
   - 置信度为 `low` 的维度要特别留意：两次独立评分在该维度相差超过 1 分，或者只有一次给了分；
   - `composite.value` 为 `null` 表示已评分的综合维度不足 3 个，网站会显示 “insufficient information”。
2. 需要修改的话，直接编辑分数文件（例如把某维度的 `score` 改为 `null`），提交到 `main` 或者通过 PR。
3. Actions → Approve scores → Run workflow，在 `candidates` 里填候选人 id，多个用英文逗号分隔，例如 `va-fairfax-2027-doe-jane,va-fairfax-2027-roe-john`。
4. workflow 运行 `python scripts/update/approve.py --candidates <id,...>`：把状态改为 `reviewed`，写入 `"reviewed": {"by": "maintainer", "date": "<当天>"}`，如果这份草稿替换的是以前已审核过的版本，就把旧版本移进 `history`。然后开一个 “Approve score drafts” PR。
5. 检查 PR 的改动后合并。合并后网站才显示数值。

同一位候选人的证据没有变化时，月度运行不会重新起草分数。证据变化后会生成新草稿，旧的已审核版本记在草稿的 `drafted.replaces_reviewed` 里，批准新草稿时移入 `history`。在批准新草稿之前，网站对这位候选人显示 “pending review”。

如果某州法律上没有死刑，可以在 `config/update.json` 里把 `death_penalty_states` 设为有死刑的州的两字母代码列表（要有法律来源，并记在 `docs/data-notes/`）。不在列表里的州，死刑维度会标为不适用。默认 `null` 表示不做这项判断。

## 4. IRB 认定与统计设计

IRB 的批准不能追溯，所以顺序很重要：

1. 网站开发期间，就把 `docs/plan.md` 第 12 节的统计设计提交给 IRB 做认定。设计要点：第一方、匿名、默认关闭；不存 IP 地址、精确位置、跨访问标识或任何自由文本；位置只到国家、州、城市；时间只到小时；会话 id 只在一个浏览器标签页内有效。这样的设计很可能被认定为 “not human subjects research” 或 exempt，但以 IRB 的书面结论为准。
2. 认定结果出来之后，才部署收集端（第 5 节）。
3. 认定之前如果因为任何原因收集到了数据，对这些数据的分析也要等批准之后才能开始。
4. 如果 IRB 要求事先告知或事先同意，按第 6 节把同意模式改成 `notice` 或 `opt-in`，不需要改代码。
5. 同时决定保留期（默认 24 个月）。

提交时可以附上隐私页（`/<lang>/privacy/`）的英文版，它逐项列出收集和不收集的内容。

## 5. 部署统计收集端（IRB 认定之后）

1. 用项目邮箱注册 Cloudflare 账号。
2. 进入 Workers & Pages，第一次使用时会让你选一个 `workers.dev` 子域名。选中性名称，不要包含姓名或单位。
3. 记下账号 ID：Cloudflare 控制台首页右侧，或 Workers & Pages 概览页的 “Account ID”。
4. 创建 API token：My Profile → API Tokens → Create Token → Create Custom Token。权限选：
   - Account → Workers Scripts → Edit
   - Account → D1 → Edit
   - Account Resources 只选这一个账号。
   复制生成的 token。
5. 自己生成一个导出用的随机串（至少 32 个字符），例如在本机终端运行：

   ```sh
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   ```

6. 仓库 Settings → Secrets and variables → Actions → Secrets，添加三个 secret：
   - `CLOUDFLARE_API_TOKEN`：第 4 步的 token；
   - `CLOUDFLARE_ACCOUNT_ID`：第 3 步的账号 ID；
   - `ANALYTICS_EXPORT_TOKEN`：第 5 步的随机串。把它另外保存在密码管理器里，导出数据时要用。
7. 如果站点用了自定义域名，在 Variables 里添加 `SITE_ORIGIN`，值为 `https://你的域名`（不带结尾斜杠）。不设时，收集端只接受 `https://<owner>.github.io` 发来的请求。
8. Actions → Deploy analytics Worker → Run workflow。它会：
   - 运行 Worker 测试；
   - 按名称查找 D1 数据库（默认名 `da-guide-analytics`，可用仓库变量 `D1_DATABASE_NAME` 改名），没有就新建；
   - 执行 `worker/schema.sql` 建表（只建一个索引）；
   - 生成临时配置并部署 Worker，`ALLOWED_ORIGINS` 取自 `SITE_ORIGIN` 或 `https://<owner>.github.io`，保留期和最小单元格取自 `config/site.json`；
   - 用 `ANALYTICS_EXPORT_TOKEN` 设置 Worker 的 `EXPORT_TOKEN` secret。
9. 在该次运行的 “Deploy the Worker” 步骤日志里找到 Worker 地址（形如 `https://da-guide-analytics.<子域名>.workers.dev`）。浏览器打开 `<Worker 地址>/health`，应显示 `ok`。
10. 仓库 Settings → Secrets and variables → Actions → Variables，添加 `ANALYTICS_COLLECTOR_URL`，值为 Worker 地址（不带结尾斜杠）。
11. Actions → Deploy site to GitHub Pages → Run workflow，重新发布站点。此后页面才会开始发送统计事件；`ANALYTICS_COLLECTOR_URL` 为空时，浏览器端不发送任何请求。

Worker 每天 04:37（UTC）自动删除早于保留期的行。D1 免费额度每天 100,000 行写入，超出后当天的写入会失败，但不影响读者浏览。

## 6. 切换同意模式和保留期

### 6.1 同意模式

三种模式：

| 值 | 行为 |
|---|---|
| `none`（默认） | 不弹提示。页脚有 Privacy 链接，隐私页上有关闭开关 |
| `notice` | 首次访问时在底部显示一条不遮挡内容的提示，按钮为 “OK” 和 “Turn off statistics” |
| `opt-in` | 同样的底部提示，按钮为 “Allow anonymous statistics” 和 “No thanks”，同意之前不发送 |

切换方法（任选其一，仓库变量优先）：

- 仓库 Settings → Secrets and variables → Actions → Variables，新建或修改 `ANALYTICS_CONSENT_MODE`，值为 `none`、`notice` 或 `opt-in`；
- 或者修改 `config/site.json` 里的 `analytics.consent_mode` 并提交。

改完后运行一次 Actions → Deploy site to GitHub Pages。浏览器的 Global Privacy Control 和 Do Not Track 在任何模式下都会被遵守。

### 6.2 保留期

1. 修改 `config/site.json` 里的 `analytics.retention_months`（整数，单位为月），提交到 `main`。隐私页上的保留期文字会随之更新。
2. 运行 Actions → Deploy analytics Worker，把新的保留期写进 Worker 的 `RETENTION_MONTHS`。下一次每日清理开始按新期限删除。

缩短保留期之后，第一次清理会删掉超出新期限的全部旧数据，无法恢复。需要保存的话，先按第 7 节导出。

## 7. 导出统计数据

导出需要 `ANALYTICS_EXPORT_TOKEN`。不要把 token 直接写在命令里（会留在命令历史中），先读进环境变量。

### 7.1 用导出端点

macOS 或 Linux 终端：

```sh
read -rs ANALYTICS_EXPORT_TOKEN && export ANALYTICS_EXPORT_TOKEN   # 粘贴 token 后回车，屏幕不显示

# 原始事件表，按日期范围，会话 id 换成本次导出内的编号（给合作者用）
curl -sS -D headers.txt \
  -H "Authorization: Bearer $ANALYTICS_EXPORT_TOKEN" \
  "https://<collector-host>/export?table=events&from=2027-01-01&to=2027-01-31&sid=pseudo" \
  -o events-2027-01.csv

# 按维度汇总的会话数，少于 10 个会话的单元格自动留空并标记 suppressed=1
curl -sS \
  -H "Authorization: Bearer $ANALYTICS_EXPORT_TOKEN" \
  "https://<collector-host>/export/aggregate?dims=region,lang&n=page_view&from=2027-01-01&to=2027-01-31" \
  -o region-lang-2027-01.csv
```

Windows PowerShell：

```powershell
$env:ANALYTICS_EXPORT_TOKEN = Read-Host -MaskInput "Export token"
$h = @{ Authorization = "Bearer $env:ANALYTICS_EXPORT_TOKEN" }
Invoke-WebRequest -Headers $h -OutFile events-2027-01.csv `
  "https://<collector-host>/export?table=events&from=2027-01-01&to=2027-01-31&sid=pseudo"
Invoke-WebRequest -Headers $h -OutFile region-lang-2027-01.csv `
  "https://<collector-host>/export/aggregate?dims=region,lang&n=page_view&from=2027-01-01&to=2027-01-31"
```

（Windows PowerShell 5.1 没有 `-MaskInput`，可以去掉这个参数，或者改用 PowerShell 7。）

参数说明：

- `/export`：`table` 只能是 `events`；`from`、`to` 为 `YYYY-MM-DD`，可省略；`sid` 取 `raw`（原样）、`omit`（去掉会话 id）或 `pseudo`（换成本次导出内的编号）。每次最多返回 `limit` 行（默认 50,000，上限 100,000）。行数达到上限时，响应头里有 `X-Next-After-Id`，把它的值作为 `after_id` 参数再请求一次，取下一批。
- `/export/aggregate`：`dims` 取一到四个维度，逗号分隔，可选 `date`、`month`、`n`、`lang`、`bl`、`dc`、`ref`、`page_type`、`jurisdiction_id`、`from_lang`、`to_lang`、`method`、`action`、`link_kind`、`section`、`country`、`region`、`city`；`n` 可限定事件名（例如 `page_view`、`calendar_action`）。输出列为各维度、`sessions`（不同会话数）、`events`（事件数）、`suppressed`。
- 没有 token 或 token 错误时返回 401。

按第 12.5 节的要求，原始事件表给合作者之前，用 `sid=omit` 或 `sid=pseudo` 导出。

### 7.2 用 wrangler

wrangler 通过 npx 临时运行，不要在项目文件夹里运行（它会在当前目录建 `.wrangler` 文件夹，而项目文件夹在同步盘里）。先进入一个临时目录，并登录 Cloudflare：

```sh
cd "$(mktemp -d)"
npx --yes wrangler@4 login          # 浏览器里授权；也可以改用环境变量 CLOUDFLARE_API_TOKEN
```

导出整张事件表为 SQL 文件：

```sh
npx --yes wrangler@4 d1 export da-guide-analytics --remote --table events --output events.sql
npx --yes wrangler@4 d1 export da-guide-analytics --remote --table events --no-schema --output events-data.sql
```

直接查询（结果为 JSON）：

```sh
npx --yes wrangler@4 d1 execute da-guide-analytics --remote --json \
  --command "SELECT substr(ts_hour,1,7) AS month, COUNT(DISTINCT sid) AS sessions FROM events GROUP BY month ORDER BY month"
```

查询写在文件里时用 `--file query.sql` 代替 `--command`。如果改过数据库名（仓库变量 `D1_DATABASE_NAME`），把命令里的 `da-guide-analytics` 换成新名称。

## 8. 制作带小单元格抑制的表格

对外发表的任何表格，会话数少于 10 的单元格都要抑制（第 12.5 节）。

最简单的办法是直接用 `/export/aggregate`：它按 `MIN_CELL`（默认 10）自动把小单元格的 `sessions` 和 `events` 留空，并标 `suppressed=1`。发表时把这些格统一写成 “suppressed” 或 “<10”，不要留空，以免读者误以为是 0。

自己写 SQL 时，用会话数而不是事件数判断，并在 SQL 里就把小单元格去掉：

```sql
SELECT region, lang, COUNT(DISTINCT sid) AS sessions
FROM events
WHERE n = 'page_view'
  AND ts_hour >= '2027-01-01T00' AND ts_hour <= '2027-03-31T23'
GROUP BY region, lang
HAVING COUNT(DISTINCT sid) >= 10
ORDER BY sessions DESC;
```

还要注意两点：

- **互补推算**：如果表格同时给出行合计或列合计，读者可以用合计减去可见单元格，算出被抑制的数。处理办法是再抑制至少一个同行（或同列）的其他单元格，或者不给合计，或者把合计四舍五入到 10 的倍数。
- **多张表交叉**：同一份数据按不同维度发表多张表时，组合起来也可能反推出小单元格。发表前把各表放在一起检查。

城市（`city`）维度的单元格往往很小，发表时优先用州（`region`）或国家（`country`）。

## 9. 站点名称、许可证和优先选区

1. **站点名称**：英文名 “Asian American DA Vote Guide”，写在 `i18n/en/ui.json` 的 `site.name`。各语言的译名写在各自的 `site.name`，并在 `i18n/glossary.json` 的 “Asian American DA Vote Guide” 条目里列出，两处必须一致。译名的意思是“面向亚裔选民的地方检察官选举投票指南”，DA 展开为该语言术语表里的 District Attorney 用词。各语言的 about 页第一次出现译名时括注英文名，方便读者按英文名搜索。改某个语言的译名时，同时改这两处和该语言 about 页的第一段。
2. **许可证**：代码用 MIT（`LICENSE`），内容（数据和文字）用 CC BY 4.0（`LICENSE-CONTENT.md`），版权方写 “Asian American DA Vote Guide contributors”。
3. **优先选区**：第一阶段的 32 个选区见 `docs/plan.md` 第 6.3 节和第 21 节。需要增减或调整顺序，告诉 lead。

## 10. 请母语者审校新语言

第二轮加入的六种语言（Hmong、Khmer、Ilocano、Telugu、Tamil、Thai）全部是机器翻译。其中 Hmong、Khmer、Ilocano 最没有把握：可供参考的官方选举材料很少，Hmong 和 Ilocano 的书面选举用语也没有统一标准。审校按下面的顺序找人：

1. Hmong（`i18n/hmn/`）
2. Khmer（`i18n/km/`）
3. Ilocano（`i18n/ilo/`）
4. Telugu（`i18n/te/`）、Tamil（`i18n/ta/`）、Thai（`i18n/th/`）

每种语言里没有把握的具体词语（检察官职位名称、保释、分流、量表两端的说法等）列在 `docs/data-notes/round2-i18n-a.md`（Hmong、Khmer、Thai）和 `docs/data-notes/round2-i18n-b.md`（Ilocano、Telugu、Tamil）里，可以直接交给审校者当清单用。

找人的途径：当地的社区组织、语言服务机构，或者县选举办公室合作过的翻译志愿者。请审校者按这个次序看：

1. `i18n/glossary.json` 里该语言的全部术语（登记、邮寄选票、提前投票、初选、大选、地方检察官等）。术语定了，其余文字才好改。
2. 首页、一个数据完整的选区页（例如 `ca-los-angeles`）和隐私页。
3. `i18n/<code>/pages/` 下的四篇长文，以及 `ui.json` 里候选人立场量表的文字。量表两端的译法要中性，不带褒贬。

审校者有两种提交方式：用 “Report a translation error” 表单逐条报告；或者熟悉 GitHub 的话，直接修改 `i18n/<code>/` 下的文件并开 Pull Request。合并前运行 `node build/tools/i18n-check.mjs --lang <code> --strict`。改动只涉及译文时不需要重写 `state.json`；`state.json` 记录的是译文对应的英文版本，只有英文原文改了、译文也跟着更新之后，才运行 `node build/tools/i18n-check.mjs --lang <code> --write-state`。

Node 没有 Hmong 和 Ilocano 的日期和数字数据，所以这两种语言加入 `config/languages.json` 时会带 `intl` 字段（由翻译工作包添加）。审校者也要看一下其中的月份名（`months`）、星期缩写（`weekdays_short`，从星期日起）和日期格式（`date_pattern`、`date_weekday_pattern`）。各语言页面上的日期一律是公历。

## 11. 把基础档选区升级为完整档

选区页分三档：完整（Full guide）、基础（Basic information）、待补（Pending）。基础档的 `data/elections/<id>.json` 顶层有一行 `"coverage": "basic"`，页面只有最近一次有竞争的选举、现任者和官方投票链接，候选人一节显示“尚未研究”。月度流水线对基础档选区只核实日期，不查候选人和证据，也不起草分数。

想让某个基础档选区进入完整流程：

1. 补齐数据：`data/elections/<id>.json` 的职位事实、`next_election`（年份和已公布的日期）和历史结果，`data/voting/<id>.json` 的投票方式和链接，`data/candidates/<id>.json` 的候选人名单（暂时没有候选人时保持 `none_yet`）。每项照常附来源和取得日期。
2. 删掉 `data/elections/<id>.json` 里的 `"coverage": "basic"` 这一行（或改为 `"full"`）。
3. 运行 `python scripts/validate_data.py --strict`。三个文件（`elections`、`voting`、`candidates`）必须同时存在。
4. 提交并合并。下一次月度运行会把这个选区当作完整档处理：核实日期、查候选人和证据、起草分数。

不需要改 `data/jurisdictions.json`，那个文件由 Census 流水线生成。第一阶段的选区（`priority.phase1` 为 `true`）不能标为基础档，校验器会报错。

## 12. 市检察官页面

少数城市的选民还要选举 City Attorney 或 City Prosecutor。这类职位只起诉本市发生的轻罪，重罪仍由所在县的 DA（或同类职位）起诉。全市居民中亚裔（Asian alone）占 10% 以上的这类城市，网站给它单独一页。

**数据。** 城市是 `data/jurisdictions.json` 里的一条记录，和县级记录一样由 Census 流水线生成，不要手工编辑。城市记录的 id 是 `<州>-<城市>-city`（例如 `ca-los-angeles-city`），排在全部县级记录之后，带以下字段：`unit_type` 为 `city`；`office_title_code` 为 `city_attorney` 或 `city_prosecutor`；`case_scope` 为 `misdemeanor_only`；`parent_id` 是城市所在县级选区的 id；`place` 是 Census 的 place 代码和名称；`priority.tier` 为 `null`，`phase1` 为 `false`。校验器检查这些字段。完整档和基础档的区分与县相同，只看 `data/elections/<id>.json` 有没有 `"coverage": "basic"`，升级做法见第 11 节。

**页面。**

- 城市页的 overview 多一行 “Cases the office prosecutes”。表格下面是县 DA 选举的摘要：县的职位名称、现任者、下次选举（已核实的日期，没有就写年份）、县页面的覆盖档，以及到县页面的链接。
- 县页面的 overview 列出 `parent_id` 指向它的城市，并链接到城市页。
- 名单页和首页把城市行放在所属县的后面，注明 “City in <县名>”。
- 城市页的职位事实（任期、是否政党提名、选举制度、初选资格、常见选举年份）只取城市自己的 `elections` 文件，不用 `data/states.json` 补。州表写的是 DA 的规则，不适用于城市。城市文件没写的项显示 “not yet verified”，常见选举年份一行不显示。补城市数据时，这几项要从市宪章或市政法规里找。
- 城市的日历订阅源包含城市已核实的关键日期，加上所属县已核实的关键日期。县的事件与县自己的订阅源里完全相同（`UID`、`SEQUENCE`、`SUMMARY` 都不变），全部按日期排序，同一天市的事件在前。同时订阅市和县两个源的人会看到县的事件出现两次；城市页的日历一节已经说明城市源包含县的日期。

**指数。** 死刑（`death_penalty`）和未成年人移送成人法院（`juvenile`）两个维度只涉及重罪案件，对只起诉轻罪的职位不适用。这条规则写在 `src/case-scope.json`，网页模板和月度流水线的评分步骤读的是同一个文件。`data/rubric.json` 不改，否则 21 种 `rubric.json` 译文都会被判为过期。城市页上这两个维度显示 “Does not apply: this office prosecutes misdemeanors only.”，评分步骤不给它们打分，也不计入综合值。按第 3 节审核城市候选人的分数草稿时，这两个维度应为 `null`。

## 13. 当选但尚未就任（`incumbent_elect`）

选举结果已经认证、当选人不是现任者、新任期还没开始时，在 `data/elections/<id>.json` 顶层写 `incumbent_elect`：

```json
"incumbent_elect": {
  "name": {"v": "Jane Roe", "src": ["s7"], "status": "verified"},
  "takes_office": {"v": "2027-01-01", "src": ["s8"], "status": "verified"},
  "contest_id": "xx-example-2026-general"
}
```

- `name` 必须已核实，写法与 `history` 里 `contest_id` 那一场的当选人完全一致。那一场的 `decided_office` 必须为 `true`，日期必须已核实，页面上的选举日期取自它。
- `takes_office` 是新任期开始的日期，来源是州宪法、州法、市宪章或官方页面。找不到就写 `{"v": null, "src": [], "status": "unverified"}`，页面会说明起始日尚未核实。
- 现任者连任时不写。研究当天新任期已经开始的，也不写这条记录，直接更新 `incumbent`。

页面在现任者几行之后加一行 “Elected, not yet in office”，例如 “Jane Roe won the election held on November 3, 2026 and takes office on January 1, 2027.”

**三道保障。** 新任期开始以后，数据文件里的 `incumbent` 仍是前任。下面三项保证页面不过时，数据也会被改正。三项都不会让构建、校验或月度运行失败。

1. **页面自己切换。** 构建日期（UTC）不早于 `takes_office`，且 `name` 和 `takes_office` 都已核实时，页面把当选人显示为现任者（任职起始日为 `takes_office`，方式为 Elected，来源沿用 `incumbent_elect` 的来源），不再显示候任那一行。网站只在部署时重新构建（合并到 `main`，或手动运行 Deploy site to GitHub Pages）。如果新任期开始后一直没有部署，页面会继续显示候任那一行，这时手动运行一次部署即可。
2. **校验器提醒。** 记录到期后，`python scripts/validate_data.py` 会多输出一行 `NOTE`，说明新任期已经开始，并指向下面的两种处理办法。提示不算警告，加 `--strict` 也不会失败。
3. **月度流水线改正数据。** 月度运行的第一步 `promote` 不调用模型，也不联网。它检查全部 `elections` 文件，不分完整档和基础档，也不受 `lookahead_months` 限制。对到期的记录，它把 `incumbent` 改为当选人，删除 `incumbent_elect`，把 `last_reviewed` 改为当天，并在 PR 说明的 “Officeholder changes” 一节逐条列出选区、原现任者、新现任者、起始日和来源链接。`takes_office` 未核实的记录不会被提升，列在 “Skipped and errors”；`name` 未核实的列在 “Needs manual check”。

**审核 “Officeholder changes”。** 对每一条，打开该办公室的官方网站或县、市政府的公告，确认新任者确实已经就任，例如官网的现任者介绍已经换人，或者有宣誓就职的公告。确认不了（例如就职被推迟）就在 PR 分支上把这个文件改回原样，并在 `docs/data-notes/` 里记下原因。

**手动提升。** 不想等月度运行时，任选一种做法：

- 在本地运行 `python scripts/update/run.py --only promote`。这一步不需要 API key，也不需要安装 anthropic 包。它直接改写 `data/elections/` 里到期的文件，再运行数据校验和构建，PR 说明写到系统临时目录。看过改动后由你提交。只想先看结果的话，加 `--dry-run --out-dir <临时目录>`，改动写到那个目录，`data/` 不变。
- 或者手动编辑 `data/elections/<id>.json`：`incumbent.name` 换成 `incumbent_elect.name`，`incumbent.since` 换成 `incumbent_elect.takes_office`，`incumbent.how` 写成 `{"v": "elected", "src": [与 name 相同的来源 id], "status": "verified"}`，删掉 `incumbent_elect`，`last_reviewed` 改为当天，然后运行 `python scripts/validate_data.py --strict`。

## 14. 可选事项

- **母语者抽查其余译文**：第一轮的 15 种译文也是机器翻译。请母语者重点看选举术语（登记、邮寄选票、提前投票、初选、大选）和隐私页，做法同第 10 节。
- **自定义域名**：注册时打开域名隐私保护。在仓库 Settings → Pages → Custom domain 填写域名，然后：
  1. 在仓库变量里设 `SITE_ORIGIN` 为 `https://你的域名`；
  2. 重新运行 Deploy site to GitHub Pages；
  3. 如果已部署统计收集端，重新运行 Deploy analytics Worker，让它接受新域名的请求。
- **Census API key**：流水线使用不需要 key 的 ACS Summary File，不必申请。
- **隐私扫描的禁用词**：在仓库 Settings → Secrets and variables → Actions 里新建 secret `PRIVACY_DENYLIST`，内容是用逗号分隔的、不该出现在仓库里的词（例如你的姓名、邮箱前缀、学校或雇主名称）。校验和发布 workflow 会用它扫描全部文件，命中就失败。这个 secret 不会写进任何文件或日志。

## 15. 重新启用被停用的定时 workflow

公开仓库连续 60 天没有任何活动（提交、PR、Issue 等）时，GitHub 会自动停用其中的定时 workflow（`monthly-update` 和 `census-refresh`），并给账号邮箱发通知。重新启用：

1. 打开仓库的 Actions 页面；
2. 在左侧列表点 “Monthly update”（或 “Census refresh”）；
3. 页面上方会有一条黄色提示 “This scheduled workflow is disabled because there hasn't been activity in this repository for at least 60 days”，点 “Enable workflow”。

也可以用命令行（需要先 `gh auth login`）：

```sh
gh workflow enable monthly-update.yml --repo <owner>/<repo>
gh workflow enable census-refresh.yml --repo <owner>/<repo>
```

每月审核合并更新 PR 本身就算仓库活动，所以只要按时处理月度 PR，一般不会被停用。启用后如果不想等到下个月 3 日，可以手动 Run workflow 补跑一次。

## 16. 常见问题

**月度运行失败了怎么办？** 打开该次运行的页面，看 “Run the update pipeline” 步骤的日志和页面底部的 Summary（运行报告也会写在那里）。常见原因：API key 失效或额度用完（日志里有 401、429 或 400）、web search 被组织关闭、数据校验失败（这时不会开 PR，Summary 的 Validation 一节有原因）。

**怎样暂停月度运行？** Actions → Monthly update → 右上角 “…” → Disable workflow。恢复时同一处点 Enable workflow。

**模型拒绝了某个请求？** PR 说明的 API usage 里 “Refusals” 会计数，对应选区或候选人会列在 “Skipped and errors”。请求已经开启服务器端回退（`server_side_fallback`），被拒绝时会自动换用 Anthropic 推荐的回退模型再试一次；仍被拒绝的条目下个月会重试，也可以手动补充。

**有人通过 issue 提交更正怎么办？** 按 issue 里的来源核实。属实的话，直接编辑对应数据文件（附来源和取得日期），提交后关闭 issue。涉及候选人分数的更正，修改证据或分数后需要重新走第 3 节的批准流程。

# AGENTS.md — cf-notebook

自托管的开源笔记服务（MIT），跑在 **Cloudflare Workers + D1** 上，只用 Cloudflare 免费额度。所有 API 由 `API_TOKEN` 保护（非公开），自带一个纯静态网页界面。

## 项目概览

- **类型**: TypeScript + Hono + Wrangler (Cloudflare Workers)
- **存储**: D1 (SQLite)，笔记的 `tags` 字段以 JSON 数组字符串存于单列
- **鉴权**: 服务端常量时间比较，Token 仅保存在浏览器 `localStorage`（页面不含数据，已加 `noindex`）
- **依赖**: `hono`（Worker 侧唯一的运行时依赖）；Markdown 渲染用的 `marked`、`dompurify` 与 `highlight.js` 全部走 unpkg CDN，**不打包进 Worker**；dev: `@cloudflare/workers-types`, `typescript`, `vitest` + `@cloudflare/vitest-pool-workers`, `wrangler`

## 目录结构

```
src/
  index.ts    Hono 路由：CORS/鉴权中间件 + 全部 /api/* 接口 + "/" 静态页面
  notes.ts    笔记业务逻辑：validateCreate / normalizeTags / normalizeAlias / LIMITS / assertWithinLimits / insertNote / buildInsertStatement / findNoteByKey / rowToNote、HttpError
  auth.ts    Token 提取（Bearer / X-API-Token / ?token）+ timingSafeEqual
  types.ts   Env / NoteRow / Note 类型定义
  ui.ts      renderIndexHtml() —— 整页单文件 HTML + CSS + 原生 JS Web UI
migrations/
  0001_init.sql   完整 notes 表结构（含 alias/read_key/write_key）+ 索引
  0002_skill_files.sql  历史迁移：skill 文档已改放 public/skills/，本文件不再建表
  0003_drop_skill_files.sql  删除旧部署遗留的 skill_files 表
public/
  skills/    AI skill 文档（SKILL.md / references/api.md / scripts/nb.mjs），由静态资源绑定直接提供
test/
  api.spec.ts            接口集成测试（SELF.fetch 打真实 Worker + 真实 D1）
  ui.spec.ts             断言页面外部资源只有 unpkg 的 highlight.js 且带 SRI
  apply-migrations.ts    测试启动时把 migrations/ 应用到本地 D1
vitest.config.ts         vitest + @cloudflare/vitest-pool-workers（在 Miniflare 的 Workers runtime 里跑）
scripts/
  setup.mjs              首次部署脚本：`npm run setup` 创建 D1 并把 database_id 回填到 wrangler.jsonc
wrangler.jsonc    Worker 配置：main、d1_databases binding=DB、database_id（占位符，由 setup 回填）、assets（public/ 静态资源）、workers_dev、observability
.dev.vars / .dev.vars.example   API_TOKEN（本地开发用，.gitignore 忽略）
```

## 免费额度（无需绑定支付方式）

| 服务 | 免费额度 | 用途 |
| --- | --- | --- |
| Workers | 10 万请求/天 | API + Web UI |
| D1 (SQLite) | 5GB 存储、500 万行读/天、10 万行写/天 | 存笔记 |

## 常用命令（package.json scripts）

```bash
npm install
npx wrangler login
npm run setup              # wrangler d1 create cf_notebook 并自动回填 database_id
npm run typecheck          # tsc --noEmit（只检查 src/）
npm test                   # vitest run —— Miniflare 里跑接口集成测试
npm run test:watch         # vitest watch 模式
npm run dev                # wrangler dev -> http://localhost:8787
npm run deploy             # wrangler deploy
npm run db:migrate:remote  # wrangler d1 migrations apply cf_notebook --remote
npm run db:migrate:local   # ... --local
npm run db:reset:local     # rm .wrangler/state/v3/d1 && migrate local（清空重建）
```

部署前需：`npx wrangler secret put API_TOKEN` 设置令牌；`npm run setup` 会自动创建 D1 并回填 `database_id`（也可手动改 `wrangler.jsonc`）。

维护者自己的线上部署用本地 `wrangler.local.jsonc`（含真实 `database_id` 与自定义域名，已被 `.gitignore` 忽略）：
`npm run deploy -- --config wrangler.local.jsonc`。仓库里的 `wrangler.jsonc` 只保留占位符。

### 本地 D1 存储位置（遇到“本地数据没了”看这里）

`wrangler dev` / `wrangler d1 execute --local` 把本地库放在
`.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite`，**文件名是 miniflare 对 `database_id` 算出的 hash**。
升级 `wrangler` 或它依赖的 `miniflare`（版本号带 alpha 日期）后 hash 可能变化，
表现就像“本地数据丢了”，其实旧的 `<hash>.sqlite` 还在同一目录里。处理办法：

1. `npm run db:migrate:local` 给新库建表后重新录入；或
2. 把旧 `.sqlite` 复制成新 hash 的文件名（先停掉 dev 进程，否则有 WAL 锁）。

本地库只是开发数据，真实数据在远程 D1。`npm install` 会重算依赖树，可能升级 miniflare；
建议用 `npm ci`（严格按 `package-lock.json`）而不是随意 `npm install`。

## 鉴权方式（三选一，服务端 timingSafeEqual 比较）

```
Authorization: Bearer <API_TOKEN>
X-API-Token: <API_TOKEN>
?token=<API_TOKEN>          # 仅方便 curl，会出现在日志里
```

## REST API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/notes?q=&tag=&limit=&offset=&order=created\|updated` | 列表/搜索（默认 limit 50，上限 200） |
| POST | `/api/notes` | 新增笔记 `{content, title?, tags?, source?, pinned?, alias?}` |
| POST | `/api/notes/bulk` | 批量新增，body 为数组或 `{notes:[...]}`，单次最多 100 条 |
| GET | `/api/notes/:id` | 获取单条（`:id` 可为笔记 id 或别名） |
| GET | `/api/notes/:id/raw` | 返回纯文本原文（`text/plain`），`:id` 可为 id 或别名 |
| PATCH | `/api/notes/:id` | 局部更新 `title/content/tags/source/pinned/alias`（`:id` 可为 id 或别名） |
| DELETE | `/api/notes/:id` | 删除（204，`:id` 可为 id 或别名） |
| GET | `/api/tags` | 标签及出现次数，按 count desc |
| GET | `/api/export?limit=` | 导出笔记 JSON（备份），默认/最大 10000 条，超出时 `truncated: true` |
| GET | `/api/health` | 健康检查，无需 Token |
| GET | `/skills`、`/skills/*` | 公开只读的 AI skill 文档（`SKILL.md`、`references/api.md`、`scripts/nb.mjs`），文件在 `public/skills/`，由静态资源绑定提供；无 Token、不返回任何笔记数据或密钥 |

### 数据模型 (Note)

```ts
{ id, title, content, tags: string[], source: string|null, pinned: boolean, alias: string|null, createdAt, updatedAt }
```

- `alias`: 可选别名，全局唯一（`null` 表示没有）；所有 `/api/notes/:id` 接口可直接用别名代替 id，别名重复返回 409
- `tags`: 数组或逗号分隔字符串均可输入；归一化后去重、strip `#`、单标签 ≤64 字符、最多 32 个（见 `normalizeTags`）
- `title`: 留空时自动取 content 首行非空文本
- 渲染：接口只返回 Markdown 原文 `content`，**没有任何服务端派生的 HTML 字段**；HTML 一律由浏览器端 marked + DOMPurify 渲染（见下节）
- 列表排序：`ORDER BY pinned DESC, <order> DESC`
- **输入上限**（见 `src/notes.ts` 的 `LIMITS`）：`content` ≤ 100000 字节（超出 413）、`title` ≤ 512 字符、`source` ≤ 200 字符、`alias` ≤ 64 字符（且不能含空白或 `/ ? #`）；`createdAt` 必须是可解析的时间字符串
- **搜索/标签**：`q` 走 `LIKE ... ESCAPE '\'`，用户输入的 `%` `_` 当字面量；`tag` 用 `json_each` 做**精确**匹配，避免 `foo` 命中 `foobar`

## Web UI (`src/ui.ts`)

单文件 HTML，原生 JS。功能：搜索/标签筛选、新建、编辑、Markdown 渲染（每张卡片可「原文/预览」切换）、编辑器预览、置顶/取消置顶、别名、复制内容、删除、加载更多按钮、详情页「沉浸式阅读」。Token 存 `localStorage("nb_token")`；401 自动弹回登录框并隐藏新建按钮。

详情页工具栏的「沉浸式阅读」按钮（`data-action="immersive"`）有两种行为：

- 标题为 `.html` / `.htm` 的笔记：用 `Blob` URL 在**新标签页**按原文渲染该 HTML（不做过滤，`opener` 置空、60 秒后回收 URL；被弹窗拦截时提示并回滚）；
- 其他笔记：进入沉浸式阅读模式 —— 给 `<body>` 加 `.immersive`，隐藏侧栏、顶栏、工具栏、tabs 与页脚，正文收窄到 820px 居中、字号 17px / 行高 2，右上角浮出「退出沉浸式」按钮；再次点击该按钮或按 `Esc` 退出，路由跳转（`renderRoute`）时自动退出。

工具栏图标是 `icons` 里的内联 SVG：`expand` 四角向外、`collapse` 四角向内，两者互为镜像，
path 全部落在 0–24 的 viewBox 内（`collapse` 曾因相对坐标累积越界而显示异常，已修正）。

## Markdown 渲染（浏览器端）

服务端**只存 Markdown 原文**，不做任何渲染。渲染全部在浏览器完成，唯一入口是 `src/ui.ts` 里的
`markdownFragment(value)`（详情页阅读态与编辑器实时预览共用）：

1. `new window.marked.Marked({gfm:true,breaks:true,renderer:{html:({text}) => text}})` 解析 —— `html` token
   原样放行，所以 markdown 里嵌入的 `<b>` / `<i>` / `<table>` / `<details>` 会正常渲染，而不是被转义成文本；
2. `window.DOMPurify.sanitize(..., {...DOMPURIFY_CONFIG, RETURN_DOM_FRAGMENT:true})` —— **DOMPurify 是唯一消毒层**，
   白名单来自 `SAFE_TAGS` / `SAFE_ATTR` → `DOMPURIFY_CONFIG` 的 `ALLOWED_TAGS` / `ALLOWED_ATTR`，
   `on*` 事件属性与 `javascript:` / `data:` 协议由 DOMPurify 默认拦截；
3. `style` 属性已进白名单（内联样式放行），但 `ensureStyleHook()` 会注册一次
   `afterSanitizeAttributes` 钩子，命中 `UNSAFE_STYLE`（`url()` / `expression()` / `@import` /
   `-moz-binding` / `behavior:` / `position:` / `z-index:` / `inset:`）的元素整条 `style` 被移除，
   因此内联样式能用于排版、颜色、字号，但无法发起外部请求或脱离文档流遮挡界面；
4. 返回的 DocumentFragment 再补齐 `a[target=_blank][rel="noopener noreferrer nofollow"]` 与
   `img[loading=lazy][referrerpolicy=no-referrer]`，然后交给 `replaceChildren` 插入。

降级：`window.marked` 或 `window.DOMPurify` 任一未加载时 `markdownFragment()` 返回 `null`，调用方退回
`textContent` 纯文本展示，不会出现「未消毒 HTML 直接上屏」。

例外：`.html` / `.htm` 笔记（见下节）按「用户自己写的完整 HTML 文档」处理，用 `iframe(srcdoc)` / Blob URL
渲染原文，**不做消毒**。

因为渲染在浏览器，`npm test` 只覆盖接口层（不再有服务端 Markdown 用例）；前端渲染的回归靠 `test/ui.spec.ts`
对页面内联脚本的断言（共用函数存在、不请求渲染接口、不读 `note.html`）。

### 按标题扩展名渲染（`noteLang`）

详情页按标题末尾扩展名分三类（`src/ui.ts` 的 `noteLang()`，`.md` / `.markdown` 与无扩展名视为默认）：

| 扩展名 | 详情页渲染方式 |
| --- | --- |
| `.md` / `.markdown` / 无 | 默认 Markdown：浏览器端 `marked` 渲染 + `DOMPurify` 白名单消毒后插入（`markdownFragment()`），不再套代码块 |
| `.html` / `.htm` | `iframe` + `srcdoc` 直接渲染 `Note.content` 原文，**不做任何过滤消毒**；`load` 后按 `contentDocument` 的 `scrollHeight` 自适应高度，读取失败兜底 `min-height:60vh` |
| 其他（`.py` / `.json` / `.sql` …） | `codeBlockHtml()` 生成 `<pre><code class="language-xxx">`（用 `textContent` 赋值自动转义）+ highlight.js 着色 |

「原文」tab 对三类都只是纯文本（`textContent`），不受扩展名影响。

### 代码语法高亮（客户端、CDN）

代码高亮走客户端：页面从 unpkg 加载 `@highlightjs/cdn-assets`（固定精确版本 + SRI `integrity` +
`crossorigin` + `referrerpolicy="no-referrer"`），约 129KB JS + 1.3KB CSS。除它之外页面还从同一个 unpkg
加载 `marked`（Markdown 渲染）与 `dompurify`（唯一消毒层），一共 4 个外部资源，全部固定版本 + SRI。

- CDN 不可用或 SRI 校验失败时，`highlightIn()` 拿不到 `window.hljs` 会直接跳过，代码块退化为无着色的等宽文本，其它功能不受影响。
- 调用点：`renderList()` 渲染后、「原文/预览」切回渲染态时、编辑器预览后、以及 `DOMContentLoaded`（补救首帧）。
- `test/ui.spec.ts` 断言“页面里的外部资源恰好是这 4 个 unpkg 地址，不存在任何其它外部 URL”，且都必须固定版本、带 SRI。
  换 CDN / 升级版本时必须一并更新 `integrity`，建议从 CDN 实际内容重算：
  `curl -sL --compressed <url> | openssl dgst -sha384 -binary | openssl base64 -A`

## 安全 / 隐私说明

- Token 保护所有 `/api` 接口（健康检查除外）；`/skills` 为公开只读的 skill 文档，内容仅含接口使用说明，不含笔记数据或任何 key
- 跨域默认关闭：不下发任何 CORS 头；需要浏览器扩展等跨域前端时用 `ALLOWED_ORIGINS`（逗号分隔白名单）显式放行
- Markdown 全部在浏览器渲染：`marked` 生成的 HTML 必过 DOMPurify 白名单（`SAFE_TAGS` / `SAFE_ATTR`，其中 `style` 放行但危险 CSS 声明由 `UNSAFE_STYLE` 剥离）消毒后才插入 DOM，外链带 `rel="noopener noreferrer nofollow"`，图片带 `referrerpolicy="no-referrer"`；服务端不接收、不产出任何 HTML
- 例外：标题为 `.html` / `.htm` 的笔记按「可信的完整 HTML 文档」处理，详情页用 `iframe(srcdoc)`、新标签页用 Blob URL 渲染，**不做过滤消毒**。这类内容只能由笔记主人自己写入，不要粘贴不可信来源的 HTML
- 新标签页渲染：`new Blob([content],{type:'text/html;charset=utf-8'})` + `window.open`，打开后把 `win.opener` 置空（新页面拿不到本页 `window`），60 秒后 `revokeObjectURL`，被弹窗拦截时提示并回滚 URL
- 语法高亮、编辑器预览与 HTML 消毒都会向 unpkg 请求 JS/CSS（暴露访问者 IP；已用 `no-referrer` 去掉 Referer）。这些脚本以页面权限运行、**能读到 `localStorage` 里的 Token**，因此用固定版本 + SRI 锁死内容；若要彻底消除外部请求，删掉 `src/ui.ts` 里那 4 个 `<link>` / `<script>` 标签即可（自动降级：高亮退化为等宽文本、Markdown 渲染与编辑器预览不可用、笔记正文降级为纯文本展示，`.html` / `.htm` 的 iframe 渲染不受影响）
- 页面 `noindex, nofollow`，不含任何笔记数据
- 建议：绑定自有域名 + Cloudflare Zero Trust Access（免费版最多 50 用户），让页面本身也受限访问
- `.dev.vars`、`.wrangler/` 已被 `.gitignore` 忽略

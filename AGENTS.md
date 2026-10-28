# AGENTS.md — cf-notebook

私有笔记服务，跑在 **Cloudflare Workers + D1** 上，只用 Cloudflare 免费额度。所有 API 由 `API_TOKEN` 保护（非公开），自带一个纯静态网页界面。

## 项目概览

- **类型**: TypeScript + Hono + Wrangler (Cloudflare Workers)
- **存储**: D1 (SQLite)，笔记的 `tags` 字段以 JSON 数组字符串存于单列
- **鉴权**: 服务端常量时间比较，Token 仅保存在浏览器 `localStorage`（页面不含数据，已加 `noindex`）
- **依赖**: `hono` + `marked`（运行时；marked 只用于服务端渲染 Markdown）；highlight.js 走 CDN，**不打包进 Worker**；dev: `@cloudflare/workers-types`, `typescript`, `vitest` + `@cloudflare/vitest-pool-workers`, `wrangler`

## 目录结构

```
src/
  index.ts    Hono 路由：CORS/鉴权中间件 + 全部 /api/* 接口 + "/" 静态页面
  notes.ts    笔记业务逻辑：validateCreate / normalizeTags / normalizeAlias / LIMITS / assertWithinLimits / insertNote / buildInsertStatement / findNoteByKey / rowToNote、HttpError
  markdown.ts renderMarkdown / safeUrl —— marked + 白名单 renderer，把 Markdown 渲染成已消毒 HTML
  auth.ts    Token 提取（Bearer / X-API-Token / ?token）+ timingSafeEqual
  types.ts   Env / NoteRow / Note 类型定义
  ui.ts      renderIndexHtml() —— 整页单文件 HTML + CSS + 原生 JS Web UI
migrations/
  0001_init.sql   notes 表结构（id/title/content/tags/source/pinned/created_at/updated_at）+ 索引
  0002_alias.sql  新增 alias 列 + 非空别名的部分唯一索引
test/
  api.spec.ts            接口集成测试（SELF.fetch 打真实 Worker + 真实 D1）
  markdown.spec.ts       Markdown 渲染语法与 XSS 用例
  ui.spec.ts             断言页面外部资源只有 unpkg 的 highlight.js 且带 SRI
  apply-migrations.ts    测试启动时把 migrations/ 应用到本地 D1
vitest.config.ts         vitest + @cloudflare/vitest-pool-workers（在 Miniflare 的 Workers runtime 里跑）
wrangler.jsonc    Worker 配置：main、d1_databases binding=DB、database_id、workers_dev、observability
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
npm run db:create          # wrangler d1 create cf_notebook —— 输出 database_id，填到 wrangler.jsonc
npm run typecheck          # tsc --noEmit（只检查 src/）
npm test                   # vitest run —— Miniflare 里跑接口集成测试
npm run test:watch         # vitest watch 模式
npm run dev                # wrangler dev -> http://localhost:8787
npm run deploy             # wrangler deploy
npm run db:migrate:remote  # wrangler d1 migrations apply cf_notebook --remote
npm run db:migrate:local   # ... --local
npm run db:reset:local     # rm .wrangler/state/v3/d1 && migrate local（清空重建）
```

部署前需：`npx wrangler secret put API_TOKEN` 设置令牌；把 `db:create` 输出的 `database_id` 填进 `wrangler.jsonc`。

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
| POST | `/api/markdown` | 只渲染 Markdown 不落库（编辑器预览），返回 `{html}` |
| GET | `/api/health` | 健康检查，无需 Token |

### 数据模型 (Note)

```ts
{ id, title, content, html, tags: string[], source: string|null, pinned: boolean, alias: string|null, createdAt, updatedAt }
```

- `alias`: 可选别名，全局唯一（`null` 表示没有）；所有 `/api/notes/:id` 接口可直接用别名代替 id，别名重复返回 409
- `tags`: 数组或逗号分隔字符串均可输入；归一化后去重、strip `#`、单标签 ≤64 字符、最多 32 个（见 `normalizeTags`）
- `title`: 留空时自动取 content 首行非空文本
- `html`: 服务端用 marked 渲染好的 HTML，前端可直接 `innerHTML`（`/api/export` 不返回该字段，保持备份紧凑）
- 列表排序：`ORDER BY pinned DESC, <order> DESC`
- **输入上限**（见 `src/notes.ts` 的 `LIMITS`）：`content` ≤ 100000 字节（超出 413）、`title` ≤ 512 字符、`source` ≤ 200 字符、`alias` ≤ 64 字符（且不能含空白或 `/ ? #`）；`createdAt` 必须是可解析的时间字符串
- **搜索/标签**：`q` 走 `LIKE ... ESCAPE '\'`，用户输入的 `%` `_` 当字面量；`tag` 用 `json_each` 做**精确**匹配，避免 `foo` 命中 `foobar`

## Web UI (`src/ui.ts`)

单文件 HTML，原生 JS。功能：搜索/标签筛选、新建、编辑、Markdown 渲染（每张卡片可「原文/预览」切换）、编辑器预览、置顶/取消置顶、别名、复制内容、删除、加载更多按钮。Token 存 `localStorage("nb_token")`；401 自动弹回登录框并隐藏新建按钮。

## Markdown 渲染（`src/markdown.ts`）

在 **服务端**用 `marked` 渲染（gfm + breaks），结果放在 `Note.html`，前端直接 `innerHTML`。
安全靠白名单 renderer，而不是事后 sanitize：

- 覆盖 `html` renderer → markdown 里的原始 HTML（`<script>`、`<img onerror>`）全部转义成文本；
- 覆盖 `link` / `image` renderer → href 过 `safeUrl()`，只放行 `http/https/mailto/tel` 与相对路径/锚点，
  `javascript:` / `data:` 等降级为纯文本；
- 其余 token 用 marked 默认 renderer，它会对文本做转义。

所以 `html` 字段可以安全地直接插入 DOM。修改这部分后请跑 `npm test`（`test/markdown.spec.ts` 覆盖了各类 XSS 输入）。

### 代码语法高亮（客户端、CDN）

代码高亮走客户端：页面从 unpkg 加载 `@highlightjs/cdn-assets`（固定精确版本 + SRI `integrity` +
`crossorigin` + `referrerpolicy="no-referrer"`），这是页面里唯二的外部请求。约 129KB JS + 1.3KB CSS。

- CDN 不可用或 SRI 校验失败时，`highlightIn()` 拿不到 `window.hljs` 会直接跳过，代码块退化为无着色的等宽文本，其它功能不受影响。
- 调用点：`renderList()` 渲染后、「原文/预览」切回渲染态时、编辑器预览后、以及 `DOMContentLoaded`（补救首帧）。
- `test/ui.spec.ts` 断言“页面里除了这两个 unpkg 资源，不存在任何其它外部 URL”，且都必须带 SRI。
  换 CDN / 升级版本时必须一并更新 `integrity`，建议从 CDN 实际内容重算：
  `curl -sL --compressed <url> | openssl dgst -sha384 -binary | openssl base64 -A`

## 安全 / 隐私说明

- Token 保护所有 `/api` 接口（健康检查除外）
- 跨域默认关闭：不下发任何 CORS 头；需要浏览器扩展等跨域前端时用 `ALLOWED_ORIGINS`（逗号分隔白名单）显式放行
- Markdown 输出已在服务端消毒（禁原始 HTML + 协议白名单），外链带 `rel="noopener noreferrer nofollow"`，图片带 `referrerpolicy="no-referrer"`
- 语法高亮会向 unpkg 请求 JS/CSS（暴露访问者 IP；已用 `no-referrer` 去掉 Referer）。该脚本以页面权限运行、**能读到 `localStorage` 里的 Token**，因此用固定版本 + SRI 锁死内容；若要彻底消除外部请求，删掉 `src/ui.ts` 里那两个 `<link>` / `<script>` 标签即可（自动降级）
- 页面 `noindex, nofollow`，不含任何笔记数据
- 建议：绑定自有域名 + Cloudflare Zero Trust Access（免费版最多 50 用户），让页面本身也受限访问
- `.dev.vars`、`.wrangler/` 已被 `.gitignore` 忽略

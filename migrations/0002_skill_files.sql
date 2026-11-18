-- AI 助手 skill 文件表：公开路由 /skills 从这里读取内容
CREATE TABLE IF NOT EXISTS skill_files (
  path       TEXT PRIMARY KEY,               -- skill 内相对路径：SKILL.md / references/api.md / scripts/nb.mjs
  content    TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 初始内容使用 INSERT OR IGNORE：重复应用迁移不会覆盖之后在数据库里的修改

INSERT OR IGNORE INTO skill_files (path, content) VALUES ('SKILL.md', '---
name: notes-api
description: 通过 cf-notebook（Cloudflare Workers + D1 私有笔记本）的 REST API 操作笔记：新建、批量导入、搜索/列表、读取、更新、删除、标签统计、导出备份、刷新读写密钥。当用户要往这个笔记本里记内容、整理/搜索/修改/删除笔记、备份导出时使用。所有 /api 接口由 API_TOKEN 保护。
---

# 用 REST API 操作 cf-notebook 笔记

直接调用 HTTP 接口，不需要本地脚本。下面用 `$BASE` 表示 BASE_URL、`$TOKEN` 表示 API_TOKEN。

## 连接信息

- BASE_URL：实例地址。在线读取本文件（`<BASE_URL>/skills`）时，取当前 URL 去掉 `/skills`；本地开发为 `http://localhost:8787`。
- API_TOKEN：部署时用 `npx wrangler secret put API_TOKEN` 设置的管理令牌；拿不到就向用户询问，不要猜。
- 鉴权三选一：`Authorization: Bearer $TOKEN` / `X-API-Token: $TOKEN` / `?token=$TOKEN`（query 会进访问日志，慎用）。
- 错误响应：`{"error":"...","message":"..."}`；401 未授权、404 不存在、409 别名冲突、413 超限。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/notes?q=&tag=&pinned=1&view=summary&limit=&offset=&order=created\|updated` | 列表 / 搜索 |
| POST | `/api/notes` | 新建 `{content, title?, tags?, source?, pinned?, alias?, createdAt?}` |
| POST | `/api/notes/bulk` | 批量新建：数组或 `{notes:[...]}`，≤100 条且整批原子 |
| GET | `/api/notes/:id` | 单条（`:id` 可为笔记 id 或别名） |
| PATCH | `/api/notes/:id` | 局部更新 `title/content/tags/source/pinned/alias` |
| DELETE | `/api/notes/:id` | 删除（204） |
| GET | `/api/notes/:id/raw` | 纯文本原文，支持 key 鉴权 |
| PUT | `/api/notes/:id/raw?mode=replace\|append\|prepend` | 覆盖 / 原子追加 / 前置，支持写 key |
| POST | `/api/notes/:id/read-key`、`/write-key` | 刷新只读 / 读写密钥 |
| GET | `/api/tags` | 标签及计数 |
| GET | `/api/export?limit=` | 导出备份，默认 / 上限 10000 |
| GET | `/api/health` | 健康检查，无需 Token |

## 常用请求

```bash
# 列表 / 搜索
curl -G "$BASE/api/notes" -H "Authorization: Bearer $TOKEN" \
  --data-urlencode "q=关键词" --data-urlencode "tag=标签" --data "limit=20"

# 单条
curl "$BASE/api/notes/<id|别名>" -H "Authorization: Bearer $TOKEN"

# 新建 / 批量新建（title 省略时取正文首行）
curl -X POST "$BASE/api/notes" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d ''{"content":"# 标题\n正文","tags":["cf","学习"],"alias":"my-note"}''
curl -X POST "$BASE/api/notes/bulk" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d ''{"notes":[{"content":"A"},{"content":"B"}]}''

# 局部更新 / 删除
curl -X PATCH "$BASE/api/notes/<id|别名>" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d ''{"content":"新正文","pinned":true}''
curl -X DELETE "$BASE/api/notes/<id|别名>" -H "Authorization: Bearer $TOKEN"

# 原文读写（mode=append 为原子追加）
curl "$BASE/api/notes/<id|别名>/raw" -H "Authorization: Bearer $TOKEN"
curl -X PUT "$BASE/api/notes/<id|别名>/raw?mode=append" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary $''追加一行\n''
```

## raw 的 key 鉴权

`/raw` 可不带管理令牌：从 `GET /api/notes/:id` 拿 `readKey` / `writeKey`，放进 `?key=`。读接受两者，写只接受 `writeKey`；刷新后旧 key 立即失效。key 不能访问管理接口或删笔记。

```bash
curl "$BASE/api/notes/<id|别名>/raw?key=<readKey|writeKey>"
curl -X PUT "$BASE/api/notes/<id|别名>/raw?key=<writeKey>&mode=append" \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary ''追加内容''
```

## 工作流要点

1. 先 `GET /api/notes?q=` 找 id，再 `GET /api/notes/:id` 核对。
2. 正文一律存 Markdown 原文，接口不做服务端渲染。
3. 别名全局唯一；之后所有 `/api/notes/:id` 接口都能用别名代替 id，重复返回 409。
4. 修改用 PATCH 语义，只传要改的字段；`content` 需显式传入才会改正文。
5. 追加用 `mode=append|prepend`：单条 SQL 原子拼接，并发不丢更新；合并后超 100000 字节返回 413 且不落库。
6. 删除与刷新密钥不可逆：删除前先 `GET` 核对并向用户说明。
7. 写入后可用 `GET` 复验。

## 硬性限制（违反会 400 / 409 / 413）

- `content` ≤ 100000 字节（UTF-8）；`title` ≤ 512 字符；`source` ≤ 200 字符；`alias` ≤ 64 字符（不能含空白或 `/ ? #`）
- 单个标签 ≤ 64 字符、每篇最多 32 个；`tags` 接受数组或逗号字符串，服务端归一化去重并 strip 前导 `#`
- 列表 `limit` ≤ 200（默认 50）；`export` 默认/上限 10000 条；`bulk` 单次 ≤ 100 条且整批原子

## 资源

- 完整接口参考：`references/api.md`（在线 `<BASE_URL>/skills/references/api.md`）
- 可选 CLI：`scripts/nb.mjs`（在线 `<BASE_URL>/skills/scripts/nb.mjs`），封装上述接口；优先直接调用 API
');

INSERT OR IGNORE INTO skill_files (path, content) VALUES ('references/api.md', '# cf-notebook REST API 参考

基础 URL：本地开发 `http://localhost:8787`；线上为你的实例地址（自定义域名或 `*.workers.dev`）。

## 鉴权

所有 `/api/*` 接口需要 `API_TOKEN`（仅 `/api/health` 例外），三种方式任选：

```
Authorization: Bearer <API_TOKEN>
X-API-Token: <API_TOKEN>
?token=<API_TOKEN>        # 会出现在访问日志里，脚本/分享链接慎用
```

每篇笔记还有独立的 `readKey` / `writeKey`，可**不带 Token** 直接访问 `/raw`（`?key=` 参数），
适合脚本、自动化或临时共享。注意读和写接受的 key 种类不同：

| 接口 | 鉴权方式 |
| --- | --- |
| GET `/api/notes/:id/raw` | Token，或只读/读写 key（`?key=<readKey|writeKey>`） |
| PUT `/api/notes/:id/raw` | Token，或读写 key（`?key=<writeKey>`） |

key 鉴权不能访问管理接口（列表、删除、改元数据等），也不能删除笔记；刷新密钥后旧 key 立即失效。

## 数据模型 Note

```json
{
  "id": "uuid",
  "title": "指定标题或正文首行",
  "content": "Markdown 原文",
  "tags": ["cf", "学习"],
  "source": "cli | null",
  "pinned": false,
  "alias": "my-note | null",
  "readKey": "只读密钥",
  "writeKey": "读写密钥",
  "createdAt": "ISO 时间",
  "updatedAt": "ISO 时间"
}
```

- `alias` 全局唯一；之后所有 `/api/notes/:id` 接口可用别名代替 id；重复返回 409。
- `title` 留空时自动取 `content` 首行非空文本。
- 列表排序：`ORDER BY pinned DESC, <order> DESC`。

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查（无需 Token） |
| GET | `/api/notes?q=&tag=&pinned=1&view=summary&limit=&offset=&order=created\|updated` | 列表 / 搜索 |
| POST | `/api/notes` | 新增 `{content, title?, tags?, source?, pinned?, alias?, createdAt?}` |
| POST | `/api/notes/bulk` | 批量新增：body 为数组或 `{notes:[...]}`，单次 ≤100 条，D1 batch 原子 |
| GET | `/api/notes/:id` | 获取单条（`id` 或 `alias`） |
| GET | `/api/notes/:id/raw` | 纯文本原文（`text/plain`，`:id` 可为 id 或别名；只读/读写 key 均可读） |
| PUT | `/api/notes/:id/raw?mode=replace\|append\|prepend` | 覆盖 / 尾部追加 / 头部添加（默认 `replace`，简写 `r` / `a` / `p`；`:id` 可为 id 或别名） |
| POST | `/api/notes/:id/read-key` | 刷新只读密钥 |
| POST | `/api/notes/:id/write-key` | 刷新读写密钥（旧地址立即失效） |
| PATCH | `/api/notes/:id` | 局部更新 `title/content/tags/source/pinned/alias` |
| DELETE | `/api/notes/:id` | 删除（204） |
| GET | `/api/tags` | 标签及出现次数（按 count 降序） |
| GET | `/api/export?limit=` | 导出笔记 JSON（备份），默认 / 上限 10000 条 |

## 参数与限制

- 列表：`q` 模糊匹配 title/content（`%` `_` 当字面量）；`tag` 精确匹配；`pinned=1` 只看置顶；`view=summary` 只返回元数据 + 240 字摘要（不拉全文）；`limit` 默认 50、上限 200；`order=created|updated`。
- `content` ≤ 100000 字节（UTF-8），超出返回 413；`title` ≤ 512 字符；`source` ≤ 200 字符；`alias` ≤ 64 字符（且不能含空白或 `/ ? #`）；单个标签 ≤ 64 字符、每篇最多 32 个。
- `tags` 输入接受数组或逗号分隔字符串；服务端归一化：去重、strip 前导 `#`、截断。
- `createdAt` 若提供必须是可解析的时间字符串。
- `PATCH` 只更新传入字段；要改正文必须显式传 `content`。
- `mode=append` / `prepend` 在单条 UPDATE 里原子拼接，并发追加不会丢更新；合并后超限返回 413 且整条不生效。
- 错误响应：`{"error":"...","message":"..."}`；401 未授权 / 404 不存在 / 409 别名冲突 / 413 超限。

## curl 示例

```bash
# 列表 / 搜索
curl -G ''https://<base>/api/notes'' \
  -H "Authorization: Bearer $TOKEN" \
  --data-urlencode ''q=wrangler'' --data ''limit=20'' --data ''order=updated''

# 新增
curl -X POST ''https://<base>/api/notes'' \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d ''{"content":"# 标题\n今天学会了 wrangler","tags":["cf","学习"],"alias":"my-note"}''

# 单条 / 纯文本原文
curl ''https://<base>/api/notes/my-note'' -H "Authorization: Bearer $TOKEN"
curl ''https://<base>/api/notes/my-note/raw'' -H "Authorization: Bearer $TOKEN"

# 局部更新（PATCH 语义）
curl -X PATCH ''https://<base>/api/notes/my-note'' \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d ''{"pinned":true,"tags":"cf,dev"}'' > /dev/null

# 用读写 key 覆盖 / 追加正文（不需要 Token）
curl -X PUT ''https://<base>/api/notes/my-note/raw?key=<writeKey>'' \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary ''新正文''

curl -X PUT ''https://<base>/api/notes/my-note/raw?key=<writeKey>&mode=a'' \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary $''追加的一行\n''

# 用读写 key 读原文（只读 key 同样可用）
curl ''https://<base>/api/notes/my-note/raw?key=<writeKey>''

# 删除（不可恢复）
curl -X DELETE ''https://<base>/api/notes/my-note'' -H "Authorization: Bearer $TOKEN"
```
');

INSERT OR IGNORE INTO skill_files (path, content) VALUES ('scripts/nb.mjs', '#!/usr/bin/env node
// nb.mjs — notes-api skill：cf-notebook 笔记 REST API 封装（跨平台 Node CLI，Windows / macOS / Linux 通用）
// 用法: node nb.mjs <command> [参数...]   （node nb.mjs help 查看全部命令）
// 配置优先级（从高到低）:
//   --url <BASE_URL> / --token <TOKEN> 参数（放在子命令前）
//   环境变量 NB_URL / NB_TOKEN
//   配置文件 ${NB_CONFIG:-~/.config/notes-api/nb.env}（NB_URL=... / NB_TOKEN=...）
// 要求 Node >= 18（使用内置 fetch；cf-notebook 部署环境自带 Node）

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ---- 配置 ----
let url = process.env.NB_URL ?? "";
let token = process.env.NB_TOKEN ?? "";

const argv = process.argv.slice(2);
let i = 0;
while (i < argv.length && (argv[i] === "--url" || argv[i] === "--token")) {
  if (argv[i] === "--url") { url = argv[i + 1] ?? ""; i += 2; }
  else { token = argv[i + 1] ?? ""; i += 2; }
}
const args = argv.slice(i);

const confPath = process.env.NB_CONFIG || path.join(os.homedir(), ".config", "notes-api", "nb.env");
if (fs.existsSync(confPath)) {
  const conf = fs.readFileSync(confPath, "utf8");
  for (const line of conf.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m) continue;
    const key = m[1];
    const val = m[2].replace(/^["'']|["'']$/g, "");
    if (key === "NB_URL" && !url) url = val;
    if (key === "NB_TOKEN" && !token) token = val;
  }
}
url = url || "http://localhost:8787";

// ---- 工具 ----
function fail(msg) {
  process.stderr.write(`${msg}\n`);
  process.exit(2);
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

// 解析选项：flags 为 { "--flag": "干净名" } 映射，bools 为布尔开关，- 表示 stdin，
// 其余收集为位置参数 rest
function parseArgs(args, { flags = {}, bools = [] } = {}) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (bools.includes(a)) { opts[flags[a] ?? a] = true; continue; }
    if (a in flags) { opts[flags[a]] = args[i + 1] ?? ""; i++; continue; }
    if (a === "-") { opts.stdin = true; continue; }
    if (a === "--") { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith("-")) fail(`未知参数: ${a}`);
    rest.push(...args.slice(i));
    break;
  }
  return { opts, rest };
}

async function readContent(opts, positionals = []) {
  if (opts.stdin) return await readStdin();
  if (opts.file) return fs.readFileSync(opts.file, "utf8");
  if (opts.content !== undefined) return opts.content;
  return positionals.join(" ");
}

function buildMeta(o) {
  const meta = {};
  if (o.title) meta.title = o.title;
  if (o.tags) meta.tags = o.tags.split(",").map((s) => s.trim().replace(/^#/, "")).filter(Boolean);
  if (o.source) meta.source = o.source;
  if (o.alias) meta.alias = o.alias;
  if (o.pinned !== undefined && o.pinned !== "") {
    meta.pinned = o.pinned === true || o.pinned === "1" || o.pinned === "true";
  }
  return meta;
}

// ---- HTTP ----
async function req(method, pathAndQuery, { json, text, headers = {} } = {}) {
  let body;
  if (json !== undefined) {
    body = JSON.stringify(json);
    headers["Content-Type"] = "application/json";
  } else if (text !== undefined) {
    body = text;
    headers["Content-Type"] = "text/plain; charset=utf-8";
  }
  const res = await fetch(url + pathAndQuery, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body,
  });
  const bodyText = await res.text();
  if (!res.ok) {
    process.stderr.write(bodyText + "\n");
    process.exit(1);
  }
  return { res, text: bodyText };
}

// ---- 命令 ----
function usage() {
  console.log(`用法: node nb.mjs <command> [参数...]

命令:
  health                       健康检查（无需 Token）
  list [--q 关键词] [--tag 标签] [--pinned] [--summary] [--limit N] [--offset N] [--order created|updated]
  get <id|别名>                获取单条（含 readKey/writeKey）
  raw <id|别名> [--key <只读/读写key>]   纯文本原文（也可不带 Token，只用 key 鉴权）
  create [--title T] [--tags a,b] [--source S] [--pinned] [--alias A] [内容 | -f 文件 | -]
  bulk <json 文件 | ->         批量新增（数组或 {notes:[...]}，≤100 条）
  update <id|别名> [--title T] [--content 文本 | -f 文件 | -] [--tags a,b] [--source S] [--pinned 0|1] [--alias A]
  write <id|别名> [--key <读写key>] [--mode replace|append|prepend] [内容 | -f 文件 | -]   # 覆盖/原子追加/前置
  delete <id|别名> --yes       删除（必须显式 --yes 确认）
  tags                         标签及计数
  refresh-key <id|别名> [--write]   刷新只读密钥；加 --write 刷新读写密钥（旧地址立即失效）
  export [--limit N]           导出笔记 JSON（备份）

全局参数: --url <BASE_URL> --token <TOKEN>（放在子命令前）
示例:
  node nb.mjs list --q wrangler --limit 20
  node nb.mjs create --tags "cf,学习" --alias my-note "今天学会了 wrangler"
  node nb.mjs update my-note --pinned 1
  node nb.mjs write my-note --mode append -f todo.md
  node nb.mjs delete my-note --yes`);
}

async function cmdHealth() {
  const { text } = await req("GET", "/api/health");
  process.stdout.write(text + "\n");
}

async function cmdList({ opts }) {
  const q = new URLSearchParams();
  if (opts.q) q.set("q", opts.q);
  if (opts.tag) q.set("tag", opts.tag);
  if (opts.pinned) q.set("pinned", "1");
  if (opts.summary) q.set("view", "summary");
  if (opts.limit) q.set("limit", opts.limit);
  if (opts.offset) q.set("offset", opts.offset);
  if (opts.order) q.set("order", opts.order);
  const s = q.toString();
  const { text } = await req("GET", "/api/notes" + (s ? `?${s}` : ""));
  process.stdout.write(text + "\n");
}

async function cmdGet(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  const { text } = await req("GET", `/api/notes/${encodeURIComponent(id)}`);
  process.stdout.write(text + "\n");
}

async function cmdRaw(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  const { opts } = parseArgs(args.slice(1), { flags: { "--key": "key" } });
  const key = opts.key;
  const { text } = await req("GET", `/api/notes/${encodeURIComponent(id)}/raw${key ? `?key=${encodeURIComponent(key)}` : ""}`);
  process.stdout.write(text);
}

async function cmdCreate(args) {
  const { opts, rest } = parseArgs(args, {
    flags: { "--title": "title", "--tags": "tags", "--source": "source", "--alias": "alias", "-f": "file" },
    bools: ["--pinned"],
  });
  const content = await readContent(opts, rest);
  if (!content && !opts.stdin) fail("create 需要正文：作为参数传入，或 -f 文件 / -（stdin）");
  const meta = buildMeta(opts);
  if (content !== undefined) meta.content = content;
  const { text } = await req("POST", "/api/notes", { json: meta });
  process.stdout.write(text + "\n");
}

async function cmdBulk(args) {
  const src = args[0] ?? "";
  if (!src) fail("缺少 JSON 文件路径（或 - 表示 stdin）");
  const data = src === "-" ? await readStdin() : fs.readFileSync(src, "utf8");
  const json = JSON.parse(data);
  if (!Array.isArray(json) && !Array.isArray(json.notes)) fail("bulk 需要数组或 {notes:[...]} 的 JSON");
  const { text } = await req("POST", "/api/notes/bulk", { json });
  process.stdout.write(text + "\n");
}

async function cmdUpdate(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  const { opts, rest } = parseArgs(args.slice(1), {
    flags: {
      "--title": "title", "--tags": "tags", "--source": "source", "--alias": "alias",
      "--pinned": "pinned", "--content": "content", "-f": "file",
    },
  });
  if (rest.length > 0) fail(`未知参数: ${rest[0]}`);
  const meta = buildMeta(opts);
  if (opts.content !== undefined || opts.file || opts.stdin) {
    const content = await readContent(opts);
    if (content) meta.content = content;
  }
  if (Object.keys(meta).length === 0) fail("没有可更新的字段");
  const { text } = await req("PATCH", `/api/notes/${encodeURIComponent(id)}`, { json: meta });
  process.stdout.write(text + "\n");
}

async function cmdWrite(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  const { opts, rest } = parseArgs(args.slice(1), { flags: { "--key": "key", "--mode": "mode", "-f": "file" } });
  const content = await readContent(opts, rest);
  const mode = opts.mode || "replace";
  const key = opts.key;
  const query = `mode=${encodeURIComponent(mode)}${key ? `&key=${encodeURIComponent(key)}` : ""}`;
  const { text } = await req("PUT", `/api/notes/${encodeURIComponent(id)}/raw?${query}`, { text: content });
  process.stdout.write(text);
}

async function cmdDelete(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  if (!args.includes("--yes")) {
    process.stderr.write(`删除不可恢复：先运行 node nb.mjs get ${id} 核对目标，确认后带 --yes 执行。\n`);
    process.exit(3);
  }
  await req("DELETE", `/api/notes/${encodeURIComponent(id)}`);
  console.log("deleted 204");
}

async function cmdRefresh(args) {
  const id = args[0] ?? "";
  if (!id) fail("缺少 id/别名");
  const which = args.includes("--write") ? "write" : "read";
  const { text } = await req("POST", `/api/notes/${encodeURIComponent(id)}/${which}-key`);
  process.stdout.write(text + "\n");
}

async function cmdExport(args) {
  const limit = args[0] === "--limit" ? args[1] : "";
  const qs = limit ? `?limit=${limit}` : "";
  const { text } = await req("GET", `/api/export${qs}`);
  process.stdout.write(text + "\n");
}

// ---- 分发 ----
const cmd = args[0] || "help";
if (!token && !["health", "help", "--help", "-h"].includes(cmd)) {
  const keyOk = (cmd === "raw" || cmd === "write") && args.includes("--key");
  if (!keyOk) {
    process.stderr.write(`错误: 未找到 API_TOKEN（raw / write 可改用 --key <key> 鉴权，其余命令都需要 Token）。可用 --token 传入、设置 NB_TOKEN 环境变量，或写配置文件 ${confPath}（NB_TOKEN=...）。\n`);
    process.exit(2);
  }
}

try {
  switch (cmd) {
    case "help":
    case "--help":
    case "-h": usage(); break;
    case "health": await cmdHealth(); break;
    case "list": await cmdList(parseArgs(args.slice(1), {
      flags: {
        "--q": "q", "--tag": "tag", "--limit": "limit", "--offset": "offset",
        "--order": "order", "--pinned": "pinned", "--summary": "summary",
      },
      bools: ["--pinned", "--summary"],
    })); break;
    case "get": await cmdGet(args.slice(1)); break;
    case "raw": await cmdRaw(args.slice(1)); break;
    case "create": await cmdCreate(args.slice(1)); break;
    case "bulk": await cmdBulk(args.slice(1)); break;
    case "update": await cmdUpdate(args.slice(1)); break;
    case "write": await cmdWrite(args.slice(1)); break;
    case "delete": await cmdDelete(args.slice(1)); break;
    case "tags": {
      const { text } = await req("GET", "/api/tags");
      process.stdout.write(text + "\n");
      break;
    }
    case "refresh-key": await cmdRefresh(args.slice(1)); break;
    case "export": await cmdExport(args.slice(1)); break;
    default: fail(`未知命令: ${cmd}（node nb.mjs help 查看用法）`);
  }
} catch (err) {
  if (err instanceof SyntaxError && /JSON/.test(err.message)) {
    process.stderr.write("无法解析 JSON 响应\n");
  } else if (err?.cause?.code === "ECONNREFUSED") {
    process.stderr.write(`无法连接 ${url}，请确认 BASE_URL 正确且服务已启动\n`);
  } else {
    process.stderr.write(`${err.message}\n`);
  }
  process.exit(1);
}
');

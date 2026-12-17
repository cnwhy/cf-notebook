---
name: notes-api
description: 通过 cf-notebook（Cloudflare Workers + D1 自托管笔记服务）的 REST API 操作笔记：新建、批量导入、搜索/列表、读取、更新、删除、标签统计、导出备份、刷新读写密钥。当用户要往这个笔记本里记内容、整理/搜索/修改/删除笔记、备份导出时使用。所有 /api 接口由 API_TOKEN 保护。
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
  -d '{"content":"# 标题\n正文","tags":["cf","学习"],"alias":"my-note"}'
curl -X POST "$BASE/api/notes/bulk" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"notes":[{"content":"A"},{"content":"B"}]}'

# 局部更新 / 删除
curl -X PATCH "$BASE/api/notes/<id|别名>" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"content":"新正文","pinned":true}'
curl -X DELETE "$BASE/api/notes/<id|别名>" -H "Authorization: Bearer $TOKEN"

# 原文读写（mode=append 为原子追加）
curl "$BASE/api/notes/<id|别名>/raw" -H "Authorization: Bearer $TOKEN"
curl -X PUT "$BASE/api/notes/<id|别名>/raw?mode=append" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary $'追加一行\n'
```

## raw 的 key 鉴权

`/raw` 可不带管理令牌：从 `GET /api/notes/:id` 拿 `readKey` / `writeKey`，放进 `?key=`。读接受两者，写只接受 `writeKey`；刷新后旧 key 立即失效。新生成的 key 分别带 `ro_` / `rw_` 前缀，便于识别。key 不能访问管理接口或删笔记。

```bash
curl "$BASE/api/notes/<id|别名>/raw?key=<readKey|writeKey>"
curl -X PUT "$BASE/api/notes/<id|别名>/raw?key=<writeKey>&mode=append" \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary '追加内容'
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

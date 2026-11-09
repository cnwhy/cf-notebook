# cf-notebook REST API 参考

基础 URL：本地开发 `http://localhost:8787`；线上以 `wrangler.jsonc` 的 `routes`（自定义域名）或 `*.workers.dev` 地址为准。

## 鉴权

所有 `/api/*` 接口需要 `API_TOKEN`（仅 `/api/health` 例外），三种方式任选：

```
Authorization: Bearer <API_TOKEN>
X-API-Token: <API_TOKEN>
?token=<API_TOKEN>        # 会出现在访问日志里，脚本/分享链接慎用
```

每篇笔记还有独立的 `readKey` / `writeKey`，可**不带 Token** 直接访问 `/raw` 与 `/write`（`?key=` 参数），
适合脚本、自动化或临时共享。注意三个接口接受的 key 种类不同：

| 接口 | 鉴权方式 |
| --- | --- |
| GET `/api/notes/:id/raw` | Token，或只读 key（`?key=<readKey>`） |
| GET `/api/notes/:id/write` | Token，或只读/读写 key（`?key=<readKey|writeKey>`） |
| PUT `/api/notes/:id/write` | Token，或读写 key（`?key=<writeKey>`） |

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
| GET | `/api/notes/:id/raw` | 纯文本原文（`text/plain`，`:id` 可为 id 或别名） |
| GET | `/api/notes/:id/write` | 用读写 key 读原文（`text/plain`，`:id` 可为 id 或别名） |
| PUT | `/api/notes/:id/write?mode=replace\|append\|prepend` | 覆盖 / 尾部追加 / 头部添加（默认 `replace`，简写 `r` / `a` / `p`；`:id` 可为 id 或别名） |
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
curl -G 'https://<base>/api/notes' \
  -H "Authorization: Bearer $TOKEN" \
  --data-urlencode 'q=wrangler' --data 'limit=20' --data 'order=updated'

# 新增
curl -X POST 'https://<base>/api/notes' \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"content":"# 标题\n今天学会了 wrangler","tags":["cf","学习"],"alias":"my-note"}'

# 单条 / 纯文本原文
curl 'https://<base>/api/notes/my-note' -H "Authorization: Bearer $TOKEN"
curl 'https://<base>/api/notes/my-note/raw' -H "Authorization: Bearer $TOKEN"

# 局部更新（PATCH 语义）
curl -X PATCH 'https://<base>/api/notes/my-note' \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"pinned":true,"tags":"cf,dev"}' > /dev/null

# 用读写 key 覆盖 / 追加正文（不需要 Token）
curl -X PUT 'https://<base>/api/notes/my-note/write?key=<writeKey>' \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary '新正文'

curl -X PUT 'https://<base>/api/notes/my-note/write?key=<writeKey>&mode=a' \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary $'追加的一行\n'

# 删除（不可恢复）
curl -X DELETE 'https://<base>/api/notes/my-note' -H "Authorization: Bearer $TOKEN"
```

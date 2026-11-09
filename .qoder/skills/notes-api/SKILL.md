---
name: notes-api
description: 通过 cf-notebook（Cloudflare Workers + D1 私有笔记本）的 REST API 操作笔记：新建、批量导入、搜索/列表、读取、更新、删除、标签统计、导出备份、刷新读写密钥。当用户要往这个笔记本里记内容、整理/搜索/修改/删除笔记、备份导出时使用。所有 /api 接口由 API_TOKEN 保护。
---

# 用 REST API 操作本项目笔记

## 连接信息

本 skill 无需修改即可适配任意 cf-notebook 部署（接口约定一致）。

- BASE_URL：本地开发 `http://localhost:8787`；线上以 `wrangler.jsonc` 里 `routes` 的自定义域名为准（未配置则用部署生成的 `*.workers.dev` 地址）。
- 部署者需先设置 `API_TOKEN`：线上 `npx wrangler secret put API_TOKEN`；本地复制 `.dev.vars.example` 为 `.dev.vars` 并填入令牌（`.dev.vars` 已被 gitignore，不入库）。
- 优先用脚本 `scripts/nb.sh`（自动读 `.dev.vars` / `.nb.env` / 环境变量 `NB_URL`/`NB_TOKEN` 的配置，可用 `--url` / `--token` 参数覆盖）。
- 直接 curl 时按 `references/api.md` 拼请求，鉴权三选一：`Authorization: Bearer <TOKEN>` / `X-API-Token: <TOKEN>` / `?token=<TOKEN>`（query 会进访问日志，脚本或分享链接慎用）。
- 拿不到 Token：本地读 `.dev.vars` 的 `API_TOKEN=`；线上令牌是机密，向用户询问，不要猜。

## raw / write：除 Token 外的第二种鉴权

`raw` 与 `write` 两个接口支持**不带管理令牌**的鉴权：用每篇笔记独立的密钥放 `?key=` 参数即可，
适合脚本、自动化或临时共享。key 从 `get` 返回的 `readKey` / `writeKey` 里拿；刷新密钥后旧 key 立即失效。
key 鉴权不能访问管理接口（列表、删除、改元数据等），也不能删笔记。
上面三个接口的 `:id` 和别处一样支持别名（`id` 或 `alias` 均可，key 鉴权与 Token 鉴权共用同一套查找）。

| 接口 | 鉴权方式 |
| --- | --- |
| GET `/api/notes/:id/raw` | Token，或只读 key（`?key=<readKey>`） |
| GET `/api/notes/:id/write` | Token，或只读/读写 key（`?key=<readKey|writeKey>`） |
| PUT `/api/notes/:id/write` | Token，或读写 key（`?key=<writeKey>`） |

```bash
nb.sh raw <id> --key <readKey>                 # 不带 Token 读原文
nb.sh write <id> --key <writeKey> --mode append "追加一行"
curl 'https://<base>/api/notes/<id>/raw?key=<readKey>'
curl -X PUT 'https://<base>/api/notes/<id>/write?key=<writeKey>&mode=a' \
  -H "Content-Type: text/plain; charset=utf-8" --data-binary '追加内容'
```

## 常用命令

```
nb.sh list --q 关键词 --tag 标签 --limit 20        # 搜索/列表
nb.sh get <id|别名>                                # 单条（含 readKey/writeKey）
nb.sh raw <id|别名> [--key <只读key>]                 # 纯文本原文（也可只用 key 鉴权）
nb.sh create --tags a,b --alias my-note "正文内容"  # 新建（title 省略时自动取首行）
nb.sh bulk notes.json                               # 批量导入（≤100 条，原子）
nb.sh update <id> --pinned 1 --tags x,y             # 局部更新（PATCH 语义）
nb.sh write <id|别名> [--key <读写key>] --mode append -f 追加.txt   # 覆盖/原子追加/前置
nb.sh delete <id> --yes                             # 删除（必须显式 --yes）
nb.sh refresh-key <id> [--write]                    # 刷新只读/读写密钥
nb.sh export --limit 10000                          # 导出备份
nb.sh tags && nb.sh health                          # 标签统计 / 健康检查
```

## 工作流要点

1. 先搜索确认目标再动手：`list --q` 找到 id，再 `get <id>` 核对。
2. 正文一律存 Markdown 原文，接口不做任何服务端渲染。
3. 别名（`alias`）全局唯一，之后所有 `/api/notes/:id` 接口都能用别名代替 id；重复创建/更新返回 409。
4. 修改用 PATCH 语义：只传要改的字段（`content` 需显式传入才会改正文）。
5. 追加正文用 `write --mode append|prepend`：在单条 SQL 里原子拼接，并发不丢更新；合并后超 100000 字节返回 413 且不落库。
6. 删除与刷新密钥不可逆：删除前用 `get` 核对目标并向用户说明；脚本 `delete` 需显式 `--yes`；刷新密钥会使旧地址立即失效。
7. 写入后可用 `get` 复验落库结果。

## 硬性限制（违反会 400 / 409 / 413）

- `content` ≤ 100000 字节（UTF-8）；`title` ≤ 512 字符；`source` ≤ 200 字符；`alias` ≤ 64 字符（不能含空白或 `/ ? #`）
- 单个标签 ≤ 64 字符、每篇最多 32 个；`tags` 输入接受数组或逗号字符串，服务端归一化去重并 strip 前导 `#`
- 列表 `limit` ≤ 200（默认 50）；`export` 默认/上限 10000 条；`bulk` 单次 ≤ 100 条且整批原子（任一条不合法整批拒绝）
- `readKey` / `writeKey` 是每篇笔记独立的分享密钥，可**不带 Token** 访问：`/raw` 只接受只读 key，`/write` 读接受只读/读写 key、写只接受读写 key；key 鉴权不能访问管理接口、不能删笔记

## 资源

- `scripts/nb.sh` — 常用操作封装：自动鉴权，输出原始 JSON 响应；运行方式 `bash scripts/nb.sh <command> ...`
- `references/api.md` — 完整接口表、数据模型、参数与限制、curl 示例

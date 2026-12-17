# cf-notebook

自托管的笔记服务，跑在 **Cloudflare Workers + D1** 上，全部使用 Cloudflare 免费额度，不绑定支付方式。
用自己的 Cloudflare 账号部署后，就得到一个只属于自己的笔记本：所有接口由 `API_TOKEN` 保护，
既可以用 REST API 添加笔记，也自带一个网页界面（笔记默认按 Markdown 渲染，也可按标题扩展名当作 HTML 或代码展示）。

[![CI](https://github.com/cnwhy/cf-notebook/actions/workflows/ci.yml/badge.svg)](https://github.com/cnwhy/cf-notebook/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## 免费额度

| 服务 | 免费额度 | 用途 |
| --- | --- | --- |
| Workers | 10 万请求/天 | 运行 API 与网页 |
| D1 (SQLite) | 5GB 存储、500 万行读/天、10 万行写/天 | 存储笔记 |

不需要 R2 / KV，也就不需要绑定支付方式。

## 一、安装依赖

```bash
npm ci
```

需要 Node.js 22 或更高版本。

## 二、登录 Cloudflare 并创建数据库

```bash
npx wrangler login
npm run setup              # 自动创建 D1 并把 database_id 回填到 wrangler.jsonc
```

也可以手动执行 `npm run db:create`，再把输出的 `database_id` 粘贴到 `wrangler.jsonc` 的
`d1_databases[0].database_id`（替换 `REPLACE_WITH_YOUR_DATABASE_ID`）。

然后建表并设置访问令牌：

```bash
npm run db:migrate:remote                 # 创建表结构
openssl rand -hex 32                       # 生成一个随机令牌
npx wrangler secret put API_TOKEN          # 粘贴上面生成的令牌
```

## 三、部署

```bash
npm run deploy
```

部署后会得到形如 `https://cf-notebook.<你的子域>.workers.dev` 的地址。

## 四、本地开发

```bash
cp .dev.vars.example .dev.vars    # 修改里面的 API_TOKEN
npm run db:migrate:local
npm run dev                       # http://localhost:8787
```

## 五、Web 界面

浏览器打开 Worker 地址，输入 API Token 即可查看 / 新建 / 搜索 / 编辑 / 删除笔记。
Token 只保存在浏览器 localStorage，页面本身不含任何数据（已加 `noindex`）。

笔记内容默认按 Markdown 渲染（标题、列表、代码块、表格、待办清单、引用等），每张卡片可以「原文 / 预览」切换，
编辑器里也有「预览」按钮。Markdown 完全在**浏览器**里渲染（服务端只存原文，不返回任何 HTML）：页面用
`marked` 解析后，必须经 `DOMPurify` 白名单消毒才插入页面，`javascript:` 等危险协议与 `on*` 事件属性会被拦掉；
原始 HTML 标签（`<b>` / `<table>` / `<details>` 等）保留渲染。`style` 内联样式同样放行（可用于颜色、
对齐、字号等排版），但会逐节点剔除 `url()` / `expression()` / `@import` / `position:` / `z-index:` 等
能发起外部请求或劫持布局的危险声明。DOMPurify 是唯一的消毒层。

详情页按标题末尾的扩展名选择渲染方式：

| 标题扩展名 | 详情页表现 |
| --- | --- |
| `.md` / `.markdown` 或无扩展名 | 默认 Markdown 渲染 |
| `.html` / `.htm` | 用 `iframe` 直接渲染笔记原文（当作完整 HTML 文档，不做过滤消毒） |
| 其他（`.py` / `.json` / `.sql` 等） | 按代码块展示并语法高亮 |

详情页工具栏还有一个「沉浸式阅读」按钮：`.html` / `.htm` 笔记会在新标签页按原文渲染（用 Blob URL，
不做过滤，打开后断开 `opener` 并回收 URL）；其他笔记进入沉浸式模式（隐藏侧栏、顶栏与工具栏，
正文居中收窄到 820px、字号放大到 17px），再次点击或按 `Esc` 退出。

代码块的**语法高亮**由浏览器从 unpkg 加载 highlight.js（`@highlightjs/cdn-assets`，固定版本 + SRI 完整性校验）。
同一个 CDN 上还加载了 `marked`（Markdown 渲染）与 `dompurify`（唯一消毒层），页面一共 4 个外部请求，
都会向 unpkg 暴露访问者 IP。若你不希望有任何外部请求，删掉 `src/ui.ts` 里那 4 个 `<link>` / `<script>`
标签即可 —— 代码块退化成无着色的等宽文本、Markdown 渲染与编辑器预览不可用（笔记正文降级为纯文本展示），
`.html` / `.htm` 笔记的 iframe 渲染不受影响。

## 六、API 用法

鉴权方式（三选一）：

```
Authorization: Bearer <API_TOKEN>
X-API-Token: <API_TOKEN>
?token=<API_TOKEN>          # 仅方便 curl，注意会出现在日志中
```

### 新增笔记

```bash
curl -X POST https://cf-notebook.xxx.workers.dev/api/notes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content":"今天学会了 wrangler","tags":["cf","学习"],"source":"cli"}'
```

### 批量新增（一次最多 100 条）

```bash
curl -X POST https://cf-notebook.xxx.workers.dev/api/notes/bulk \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"notes":[{"content":"笔记 A","tags":"a,b"},{"content":"笔记 B","pinned":true}]}'
```

### 其他接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/notes?q=&tag=&limit=&offset=&order=created\|updated` | 列表 / 搜索，默认 50 条 |
| GET | `/api/notes/:id` | 获取单条（`:id` 可为笔记 id 或别名） |
| GET | `/api/notes/:id/raw` | 返回纯文本原文（`text/plain`，`:id` 可为 id 或别名；只读/读写 key 均可读） |
| PUT | `/api/notes/:id/raw?mode=replace\|append\|prepend` | 用读写 key 写原文：覆盖 / 尾部追加 / 头部添加（默认 `replace`，`:id` 可为 id 或别名） |
| POST | `/api/notes/:id/read-key` | 刷新只读密钥 |
| POST | `/api/notes/:id/write-key` | 刷新读写密钥 |
| PATCH | `/api/notes/:id` | 局部更新（`title`/`content`/`tags`/`source`/`pinned`/`alias`） |
| DELETE | `/api/notes/:id` | 删除（`:id` 可为 id 或别名） |
| GET | `/api/tags` | 标签及计数 |
| GET | `/api/export` | 导出笔记 JSON（备份），可选 `limit`（默认/最大 10000） |
| GET | `/api/health` | 健康检查（无需 Token） |

笔记对象里只有 `content`（Markdown 原文），**没有**服务端渲染好的 `html` 字段 —— 渲染由网页端在浏览器里完成
（`marked` 解析 + DOMPurify 白名单消毒后再插入页面）。`.html` / `.htm` 笔记的详情页改用 `iframe` 渲染原文，同样不经过任何渲染字段。

### 别名与原文

创建或更新时传 `alias` 即可给笔记起一个唯一别名（≤64 字符，不能含空白或 `/ ? #`），之后所有
`/api/notes/:id` 接口都能直接用别名代替 id，别名重复会返回 409：

```bash
# 别名取原文（纯文本）
curl https://cf-notebook.xxx.workers.dev/api/notes/my-note/raw \
  -H "Authorization: Bearer $TOKEN"

# 用别名更新
curl -X PATCH https://cf-notebook.xxx.workers.dev/api/notes/my-note \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"pinned":true}'
```

每篇笔记还有一把独立的**读写密钥**（`writeKey`）：把 `key` 放进 `?key=` 参数即可在**不带 Token**的情况下读取、覆盖或追加正文，
适合脚本、自动化或临时共享。读操作同时接受只读/读写两种 key，写操作只接受读写 key；读写 key 不能访问管理接口，也不能删除笔记。
新生成的 key 带类型前缀：只读密钥以 `ro_` 开头、读写密钥以 `rw_` 开头，便于区分；历史 key 不受影响，继续可用。
`mode=append` / `mode=prepend` 在**单条 SQL 里原子拼接**，并发追加不会丢失更新；合并后正文超过 100000 字节上限会返回 413 且不落库。

```bash
# 用读写 key 读取原文
curl 'https://cf-notebook.xxx.workers.dev/api/notes/my-note/raw?key=<writeKey>'

# 用读写 key 覆盖原文
curl -X PUT 'https://cf-notebook.xxx.workers.dev/api/notes/my-note/raw?key=<writeKey>' \
  -H "Content-Type: text/plain; charset=utf-8" \
  -d '新的正文内容'

# 尾部追加（mode=append，可简写 mode=a / mode=app）或头部添加（mode=prepend，可简写 mode=p / mode=pre）
curl -X PUT 'https://cf-notebook.xxx.workers.dev/api/notes/my-note/raw?key=<writeKey>&mode=a' \
  -H "Content-Type: text/plain; charset=utf-8" \
  --data-binary $'追加的一行\n'

# 刷新读写密钥（旧地址立即失效），需要 Token
curl -X POST https://cf-notebook.xxx.workers.dev/api/notes/my-note/write-key \
  -H "Authorization: Bearer $TOKEN"
```

Web 详情页的「更多操作」菜单里可以复制读写地址、刷新读写密钥，刷新后旧地址立即失效。

## 七、输入限制与跨域（可选）

- 输入上限：`content` ≤ 100000 字节（超出返回 413）、`title` ≤ 512 字符、`source` ≤ 200 字符、`alias` ≤ 64 字符（不能含空白或 `/ ? #`）；单个标签 ≤ 64 字符、每篇最多 32 个。
- 跨域默认**关闭**：服务端不下发任何 CORS 头，同源的网页界面不受影响。
  若要用浏览器扩展或第三方前端调用，在 `wrangler.jsonc` 里加一段 `vars`：

  ```jsonc
  "vars": { "ALLOWED_ORIGINS": "https://your-app.example" }  // 多个用逗号分隔
  ```

## 八、让它彻底“非公开”（可选）

默认部署到 `*.workers.dev` 的公网地址，但数据都被 Token 保护。若想连页面都限制访问：

1. 绑定自有域名（Cloudflare 免费）；
2. 在 Zero Trust → Access → Applications 里给该域名加一条 **Self-hosted** Access 策略。
   Cloudflare Access 免费版支持最多 50 个用户。

## 九、常用脚本

```bash
npm run setup            # 首次部署：创建 D1 并回填 database_id
npm run dev              # 本地开发
npm run deploy           # 部署
npm run typecheck        # 类型检查（src/）
npm test                 # 接口集成测试（Miniflare 里跑真实 Worker + D1）
npm run test:watch       # 测试 watch 模式
npm run db:migrate:remote
npm run db:migrate:local
npm run db:reset:local   # 清空本地 D1 并重建
```

## 十、本地数据在哪

本地库放在 `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite`，文件名是 miniflare 对
`database_id` 算出的 hash。升级 `wrangler` / `miniflare` 后 hash 可能变化，看起来就像“本地数据丢了”，
其实旧文件还在同一目录里（停掉 `wrangler dev`，把旧 `.sqlite` 复制成新 hash 的文件名即可）。
建议用 `npm ci` 安装依赖，避免 `npm install` 重算依赖树时换掉 miniflare 版本。

## 十一、AI 助手 Skill（可选）

服务自带的 skill 文档是公开只读的，不含笔记数据或密钥：`GET /skills` 返回 `SKILL.md` 原文，
`/skills/references/api.md`、`/skills/scripts/nb.mjs` 返回对应附属文件。这些文件直接放在仓库的
[`public/skills/`](public/skills/) 目录，由 Workers Static Assets 提供（不经过数据库），
改完文件重新部署即可生效。AI 助手可以直接从 `https://<你的域名>/skills` 读取使用说明。

把 `/skills` 下的文件保存到本地 AI 工具的 skills 目录即可离线使用；CLI 是跨平台 Node 脚本
（Windows / macOS / Linux 通用）：

```bash
curl -s https://<你的域名>/skills/scripts/nb.mjs -o nb.mjs
node nb.mjs help                     # 查看全部命令
```

CLI 通过 `NB_URL` / `NB_TOKEN` 环境变量、`--url` / `--token` 参数或配置文件
`~/.config/notes-api/nb.env` 提供地址与 Token。Token 获取方式与「六、API 用法」一致
（线上 `wrangler secret put API_TOKEN` 设置）。

## 十二、许可证

[MIT](LICENSE)。开发与贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

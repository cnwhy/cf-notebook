# cf-notebook

私有笔记服务，跑在 **Cloudflare Workers + D1** 上，全部使用 Cloudflare 免费额度。
所有笔记接口都由 `API_TOKEN` 保护（非公开），既可以用 REST API 添加笔记，也自带一个网页界面（笔记默认按 Markdown 渲染，也可按标题扩展名当作 HTML 或代码展示）。

## 免费额度

| 服务 | 免费额度 | 用途 |
| --- | --- | --- |
| Workers | 10 万请求/天 | 运行 API 与网页 |
| D1 (SQLite) | 5GB 存储、500 万行读/天、10 万行写/天 | 存储笔记 |

不需要 R2 / KV，也就不需要绑定支付方式。

## 一、安装依赖

```bash
npm install
```

## 二、登录 Cloudflare 并创建数据库

```bash
npx wrangler login
npm run db:create          # 输出里会有 database_id
```

把输出的 `database_id` 填到 `wrangler.jsonc` 的 `d1_databases[0].database_id`（替换 `REPLACE_WITH_YOUR_DATABASE_ID`）。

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
| GET | `/api/notes/:id/raw` | 返回纯文本原文（`text/plain`，`:id` 可为 id 或别名） |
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

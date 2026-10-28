# cf-notebook

私有笔记服务，跑在 **Cloudflare Workers + D1** 上，全部使用 Cloudflare 免费额度。
所有笔记接口都由 `API_TOKEN` 保护（非公开），既可以用 REST API 添加笔记，也自带一个网页界面（笔记按 Markdown 渲染）。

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

笔记内容按 Markdown 渲染（标题、列表、代码块、表格、待办清单、引用等），每张卡片可以「原文 / 预览」切换，
编辑器里也有「预览」按钮。渲染在服务端完成，会过滤原始 HTML 与 `javascript:` 链接。

代码块的**语法高亮**由浏览器从 unpkg 加载 highlight.js（`@highlightjs/cdn-assets`，固定版本 + SRI 完整性校验）。
这是页面唯一的对外请求，会向 unpkg 暴露访问者 IP。若你不希望有任何外部请求，删掉 `src/ui.ts` 里那两个
`<link>` / `<script>` 标签即可 —— 代码块会退化成无着色的等宽文本，其它功能不受影响。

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
| POST | `/api/markdown` | 只渲染 Markdown 不落库，返回 `{html}`（编辑器预览用） |
| GET | `/api/health` | 健康检查（无需 Token） |

笔记对象里除了 `content`（Markdown 原文）还带一个 `html` 字段，是服务端渲染好的 HTML；
`/api/export` 为了保持备份紧凑**不含** `html`。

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

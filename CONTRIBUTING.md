# 贡献指南

## 本地开发

```bash
npm ci
cp .dev.vars.example .dev.vars   # 修改里面的 API_TOKEN
npm run db:migrate:local
npm run dev                      # http://localhost:8787
```

## 提交前

```bash
npm run typecheck
npm test
```

两条命令都会在 CI 里跑（`.github/workflows/ci.yml`），提 PR 前本地先过一遍。

## 代码约定

- 运行时依赖只保留 `hono`；前端是 `src/ui.ts` 里的单文件原生 JS，不引入构建步骤。
- 服务端只存 Markdown 原文，不返回任何 HTML；浏览器端渲染必须经过 DOMPurify 白名单消毒。
- `test/ui.spec.ts` 会断言页面只从 unpkg 请求固定的 4 个外部资源且带 SRI。升级 CDN 版本时需一并更新 `integrity`。
- 输入上限集中在 `src/notes.ts` 的 `LIMITS`，新增字段时同步加校验与测试。

## 数据库迁移

- 新迁移放在 `migrations/`，按 `000N_描述.sql` 递增命名。
- 测试启动时会应用 `migrations/` 下的全部文件（见 `test/apply-migrations.ts`）。
- 不要修改已经发布的迁移文件，追加新文件即可；迁移需保持可重复执行（`IF NOT EXISTS` / `INSERT OR IGNORE`）。

## 提交与 PR

- 分支从 `main` 拉出，PR 描述写清动机与验证方式。
- 提交信息使用 Conventional Commits 前缀（`feat:` / `fix:` / `docs:` / `chore:` 等）。

import { applyD1Migrations, env } from "cloudflare:test";

// 把 migrations/ 下的 SQL 应用到测试用的本地 D1（每个 worker 启动时执行一次）
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

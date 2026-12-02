#!/usr/bin/env node
// 首次部署辅助：创建 D1 数据库并把 database_id 回填到 wrangler.jsonc。
// 已经填过 database_id 时直接跳过，可重复执行。
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = join(root, "wrangler.jsonc");
const PLACEHOLDER = "REPLACE_WITH_YOUR_DATABASE_ID";
const ID_RE = /("database_id"\s*:\s*")([^"]*)(")/;

let source = readFileSync(configPath, "utf8");
const current = source.match(ID_RE)?.[2];

if (!current) {
  console.error("未在 wrangler.jsonc 中找到 database_id 字段");
  process.exit(1);
}
if (current !== PLACEHOLDER) {
  console.log(`database_id 已配置（${current}），无需重复执行。`);
  process.exit(0);
}

console.log("调用 wrangler d1 create cf_notebook ...");
const result = spawnSync("npx", ["wrangler", "d1", "create", "cf_notebook"], {
  cwd: root,
  encoding: "utf8",
  shell: process.platform === "win32",
});

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);

if (result.status !== 0) {
  console.error(`
创建失败。常见原因：
  - 尚未登录：先执行 npx wrangler login
  - 数据库已存在：npx wrangler d1 list 找到 id 后手动填入 wrangler.jsonc
  - 手动创建：npm run db:create，再把输出的 database_id 粘贴到 wrangler.jsonc`);
  process.exit(result.status ?? 1);
}

const id = result.stdout?.match(/database_id\s*[=:]\s*"?([0-9a-f-]{36})"?/i)?.[1];
if (!id) {
  console.error("未能从 wrangler 输出中解析 database_id，请手动粘贴到 wrangler.jsonc。");
  process.exit(1);
}

writeFileSync(configPath, source.replace(ID_RE, `$1${id}$3`));
console.log(`
已回填 database_id: ${id}

下一步：
  npm run db:migrate:remote
  npx wrangler secret put API_TOKEN
  npm run deploy`);

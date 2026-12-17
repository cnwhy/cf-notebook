#!/usr/bin/env node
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
    const val = m[2].replace(/^["']|["']$/g, "");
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

import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { isAuthorized, timingSafeEqual } from "./auth";
import {
  assertWithinLimits,
  buildInsertStatement,
  findNoteByKey,
  generateReadKey,
  HttpError,
  insertNote,
  isUniqueViolation,
  normalizeAlias,
  normalizeTags,
  rowToNote,
  rowToNoteSummary,
  validateCreate,
} from "./notes";
import { renderMarkdown } from "./markdown";
import type { Env, NoteRow, NoteSummaryRow } from "./types";
import { renderIndexHtml } from "./ui";

const app = new Hono<{ Bindings: Env }>();

/** 解析 ALLOWED_ORIGINS（逗号分隔） */
function parseOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 转义 LIKE 通配符，避免用户输入的 % / _ 被当成通配符 */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

// 跨域默认关闭：只有 ALLOWED_ORIGINS 里列出的来源才会拿到 CORS 响应头。
// 同源的 Web UI 不受影响；要用浏览器扩展或第三方前端调用时再配置白名单。
app.use("/api/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  const origin = c.req.header("Origin");
  if (origin && parseOrigins(c.env.ALLOWED_ORIGINS).includes(origin)) {
    c.header("Access-Control-Allow-Origin", origin);
    c.header("Vary", "Origin");
    c.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    c.header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-API-Token");
    c.header("Access-Control-Max-Age", "86400");
  }
  // 预检请求直接放行，不进入鉴权中间件（浏览器预检不带 Authorization）
  if (c.req.method === "OPTIONS") return c.body(null, 204);
  await next();
});

// 健康检查（无需鉴权）
app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

// 只读 key 仅在此路由生效，不绕过其余接口的 Token 鉴权。
app.get("/api/notes/:id/raw", async (c) => {
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Robots-Tag", "noindex, nofollow");
  const authorized = isAuthorized(c.req.raw, c.env.API_TOKEN);
  const key = c.req.query("key");
  if (!authorized && !key) {
    return c.json({ error: "unauthorized", message: "缺少或错误的只读 key 或访问令牌" }, 401);
  }
  const row = await findNoteByKey(c.env.DB, c.req.param("id"));
  if (!authorized && (!row || !row.read_key || !timingSafeEqual(key!, row.read_key))) {
    return c.json({ error: "unauthorized", message: "缺少或错误的只读 key 或访问令牌" }, 401);
  }
  if (!row) throw new HttpError(404, "笔记不存在");
  return c.body(row.content, 200, { "Content-Type": "text/plain; charset=utf-8" });
});

// 其余 /api 接口都需要 Token。
app.use("/api/*", async (c, next) => {
  if (c.req.path === "/api/health") return next();
  if (!isAuthorized(c.req.raw, c.env.API_TOKEN)) {
    return c.json({ error: "unauthorized", message: "缺少或错误的访问令牌" }, 401);
  }
  return next();
});

/** POST /api/markdown —— 只渲染不落库，供编辑器预览使用 */
app.post("/api/markdown", async (c) => {
  const body = await c.req.json().catch(() => {
    throw new HttpError(400, "无法解析 JSON");
  });
  const content =
    typeof (body as { content?: unknown })?.content === "string"
      ? (body as { content: string }).content
      : "";
  assertWithinLimits({ content });
  return c.json({ html: renderMarkdown(content) });
});

/** GET /api/notes?q=&tag=&pinned=1&view=summary&limit=&offset=&order=created|updated */
app.get("/api/notes", async (c) => {
  const db = c.env.DB;
  const q = c.req.query("q")?.trim() ?? "";
  const tag = c.req.query("tag")?.trim().replace(/^#/, "") ?? "";
  const summary = c.req.query("view") === "summary";
  const limit = Math.min(Math.max(parseInt(c.req.query("limit") ?? "50", 10) || 50, 1), 200);
  const offset = Math.max(parseInt(c.req.query("offset") ?? "0", 10) || 0, 0);
  const order = c.req.query("order") === "updated" ? "updated_at" : "created_at";

  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    const like = `%${escapeLike(q)}%`;
    where.push("(title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  if (tag) {
    // 用 json_each 展开 JSON 数组做精确匹配，避免 LIKE '%foo%' 命中 "foobar"
    where.push("EXISTS (SELECT 1 FROM json_each(notes.tags) AS je WHERE je.value = ?)");
    params.push(tag);
  }
  if (c.req.query("pinned") === "1") where.push("pinned = 1");
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS n FROM notes ${whereSql}`)
    .bind(...params)
    .first<{ n: number }>();
  const total = totalRow?.n ?? 0;

  // 摘要不把完整正文或 read_key 拉进 Worker，也不渲染 Markdown。
  const columns = summary
    ? `id, title, tags, source, pinned, alias, created_at, updated_at,
       substr(content, 1, 240) AS excerpt, length(content) AS content_length`
    : "*";
  const statement = db
    .prepare(
      `SELECT ${columns} FROM notes ${whereSql}
       ORDER BY pinned DESC, ${order} DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, limit, offset);

  const notes = summary
    ? ((await statement.all<NoteSummaryRow>()).results ?? []).map(rowToNoteSummary)
    : ((await statement.all<NoteRow>()).results ?? []).map((row) => rowToNote(row));
  return c.json({
    notes,
    total,
    limit,
    offset,
    hasMore: offset + notes.length < total,
  });
});

/** GET /api/tags —— 所有标签及出现次数（在 D1 里用 json_each 聚合，避免全表拉进内存） */
app.get("/api/tags", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT je.value AS name, COUNT(*) AS count
       FROM notes AS n, json_each(n.tags) AS je
      WHERE je.type = 'text'
      GROUP BY je.value
      ORDER BY count DESC, name ASC`,
  ).all<{ name: string; count: number }>();
  return c.json({ tags: rows.results ?? [] });
});

/** GET /api/export?limit= —— 导出笔记（备份用），默认上限 10000 条以免一次拉爆 */
app.get("/api/export", async (c) => {
  const limit = Math.min(Math.max(parseInt(c.req.query("limit") ?? "10000", 10) || 10000, 1), 10000);
  const totalRow = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM notes`).first<{ n: number }>();
  const total = totalRow?.n ?? 0;
  const rows = await c.env.DB
    .prepare(`SELECT * FROM notes ORDER BY created_at ASC LIMIT ?`)
    .bind(limit)
    .all<NoteRow>();
  const notes = (rows.results ?? []).map((row) => rowToNote(row, { html: false }));
  return c.json({
    exportedAt: new Date().toISOString(),
    count: notes.length,
    total,
    truncated: total > notes.length,
    notes,
  });
});

/** POST /api/notes —— 新增一条笔记 */
app.post("/api/notes", async (c) => {
  const body = await c.req.json().catch(() => {
    throw new HttpError(400, "无法解析 JSON");
  });
  const note = await insertNote(c.env.DB, validateCreate(body));
  return c.json({ note }, 201);
});

/** POST /api/notes/bulk —— 批量新增，body 可为数组或 { notes: [...] } */
app.post("/api/notes/bulk", async (c) => {
  const body = await c.req.json().catch(() => {
    throw new HttpError(400, "无法解析 JSON");
  });
  const list: unknown[] = Array.isArray(body)
    ? body
    : Array.isArray((body as { notes?: unknown[] })?.notes)
      ? (body as { notes: unknown[] }).notes
      : [];
  if (!list.length) throw new HttpError(400, "notes 不能为空");
  if (list.length > 100) throw new HttpError(400, "单次最多 100 条");

  // 整批先校验再写：任意一条不合法就整批拒绝（D1 batch 本身是原子事务）
  const now = new Date().toISOString();
  const ids: string[] = [];
  const stmts = list.map((item) => {
    const input = validateCreate(item);
    const id = crypto.randomUUID();
    ids.push(id);
    return buildInsertStatement(c.env.DB, id, input, now);
  });
  try {
    await c.env.DB.batch(stmts);
  } catch (err) {
    if (isUniqueViolation(err)) throw new HttpError(409, "别名已被使用");
    throw err;
  }

  const placeholders = ids.map(() => "?").join(",");
  const rows = await c.env.DB
    .prepare(`SELECT * FROM notes WHERE id IN (${placeholders})`)
    .bind(...ids)
    .all<NoteRow>();
  return c.json({ notes: (rows.results ?? []).map((row) => rowToNote(row)), count: ids.length }, 201);
});

app.post("/api/notes/:id/read-key", async (c) => {
  const current = await findNoteByKey(c.env.DB, c.req.param("id"));
  if (!current) throw new HttpError(404, "笔记不存在");
  const row = await c.env.DB
    .prepare("UPDATE notes SET read_key = ? WHERE id = ? RETURNING read_key")
    .bind(generateReadKey(), current.id)
    .first<{ read_key: string }>();
  if (!row) throw new HttpError(404, "笔记不存在");
  return c.json({ readKey: row.read_key });
});

/** GET /api/notes/:id —— :id 可以是笔记 id 或别名 */
app.get("/api/notes/:id", async (c) => {
  const row = await findNoteByKey(c.env.DB, c.req.param("id"));
  if (!row) throw new HttpError(404, "笔记不存在");
  return c.json({ note: rowToNote(row) });
});

/** PATCH /api/notes/:id —— 局部更新，:id 可以是 id 或别名 */
app.patch("/api/notes/:id", async (c) => {
  const current = await findNoteByKey(c.env.DB, c.req.param("id"));
  if (!current) throw new HttpError(404, "笔记不存在");

  const body = (await c.req.json().catch(() => {
    throw new HttpError(400, "无法解析 JSON");
  })) as Record<string, unknown>;

  const sets: string[] = [];
  const params: unknown[] = [];
  if (typeof body.title === "string") {
    const title = body.title.trim();
    assertWithinLimits({ title });
    sets.push("title = ?");
    params.push(title);
  }
  if (typeof body.content === "string") {
    assertWithinLimits({ content: body.content });
    sets.push("content = ?");
    params.push(body.content);
  }
  if ("tags" in body) { sets.push("tags = ?"); params.push(JSON.stringify(normalizeTags(body.tags))); }
  if ("source" in body) {
    const source = typeof body.source === "string" ? body.source : null;
    assertWithinLimits({ source });
    sets.push("source = ?");
    params.push(source);
  }
  if ("pinned" in body) { sets.push("pinned = ?"); params.push(body.pinned ? 1 : 0); }
  if ("alias" in body) { sets.push("alias = ?"); params.push(normalizeAlias(body.alias)); }
  if (!sets.length) throw new HttpError(400, "没有可更新的字段");

  sets.push("updated_at = ?");
  params.push(new Date().toISOString(), current.id);

  try {
    await c.env.DB.prepare(`UPDATE notes SET ${sets.join(", ")} WHERE id = ?`)
      .bind(...params)
      .run();
  } catch (err) {
    if (isUniqueViolation(err)) throw new HttpError(409, "别名已被使用");
    throw err;
  }

  const row = await c.env.DB.prepare(`SELECT * FROM notes WHERE id = ?`).bind(current.id).first<NoteRow>();
  return c.json({ note: rowToNote(row!) });
});

/** DELETE /api/notes/:id —— :id 可以是 id 或别名 */
app.delete("/api/notes/:id", async (c) => {
  const current = await findNoteByKey(c.env.DB, c.req.param("id"));
  if (!current) throw new HttpError(404, "笔记不存在");
  await c.env.DB.prepare(`DELETE FROM notes WHERE id = ?`).bind(current.id).run();
  return c.body(null, 204);
});

// 私有 Web UI（页面本身不含数据，数据接口都需要 Token）
app.get("/", (c) => c.html(renderIndexHtml()));
// History API 路由只返回页面壳，笔记存在性由前端调用 API 判断。
app.get("/notes/new", (c) => c.html(renderIndexHtml()));
app.get("/notes/:id/edit", (c) => c.html(renderIndexHtml()));
app.get("/notes/:id", (c) => c.html(renderIndexHtml()));
app.get("/favicon.ico", (c) => c.body(null, 204));

app.notFound((c) => c.json({ error: "not_found" }, 404));

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: "bad_request", message: err.message }, err.status as ContentfulStatusCode);
  }
  console.error(err);
  return c.json({ error: "internal_error", message: "服务器内部错误" }, 500);
});

export default app;

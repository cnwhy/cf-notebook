import { SELF, env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";

const TOKEN = "test-token";
const BASE = "https://example.com";

const authHeader = { Authorization: `Bearer ${TOKEN}` };

function json(body: unknown, init: RequestInit = {}): RequestInit {
  return {
    ...init,
    headers: { ...authHeader, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

async function create(body: unknown) {
  const res = await SELF.fetch(`${BASE}/api/notes`, { method: "POST", ...json(body) });
  expect(res.status).toBe(201);
  return (await res.json()) as { note: any };
}

async function list(query = "") {
  const res = await SELF.fetch(`${BASE}/api/notes${query}`, { headers: authHeader });
  expect(res.status).toBe(200);
  return (await res.json()) as { notes: any[]; total: number; limit: number; offset: number; hasMore: boolean };
}

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM notes").run();
});

describe("鉴权", () => {
  it("health 无需 token", async () => {
    const res = await SELF.fetch(`${BASE}/api/health`);
    expect(res.status).toBe(200);
  });

  it("无 token 访问 API 返回 401", async () => {
    expect((await SELF.fetch(`${BASE}/api/notes`)).status).toBe(401);
    expect((await SELF.fetch(`${BASE}/api/notes?view=summary`)).status).toBe(401);
  });

  it("错误 token 返回 401", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes`, { headers: { Authorization: "Bearer wrong" } });
    expect(res.status).toBe(401);
  });

  it("支持 X-API-Token", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes`, { headers: { "X-API-Token": TOKEN } });
    expect(res.status).toBe(200);
  });

  it("默认不给跨域请求下发 CORS 头", async () => {
    const res = await SELF.fetch(`${BASE}/api/health`, { headers: { Origin: "https://evil.example" } });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("笔记 CRUD", () => {
  it("标题留空时取 content 首行", async () => {
    const { note } = await create({ content: "第一行\n第二行" });
    expect(note.title).toBe("第一行");
    expect(note.tags).toEqual([]);
    expect(note.pinned).toBe(false);

    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect(res.status).toBe(200);
    expect((await res.json() as any).note.id).toBe(note.id);
  });

  it("PATCH 局部更新并返回新值", async () => {
    const { note } = await create({ content: "旧内容" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}`, {
      method: "PATCH",
      ...json({ content: "新内容", pinned: true }),
    });
    expect(res.status).toBe(200);
    const updated = (await res.json() as any).note;
    expect(updated.content).toBe("新内容");
    expect(updated.pinned).toBe(true);
    expect(updated.title).toBe("旧内容"); // title 不会被自动改写
  });

  it("DELETE 返回 204，再取为 404", async () => {
    const { note } = await create({ content: "待删除" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { method: "DELETE", headers: authHeader });
    expect(res.status).toBe(204);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader })).status).toBe(404);
  });

  it("删除不存在的笔记返回 404", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes/nope`, { method: "DELETE", headers: authHeader });
    expect(res.status).toBe(404);
  });
});

describe("标签", () => {
  it("tag 筛选是精确匹配，不会命中子串（回归）", async () => {
    await create({ content: "A", tags: ["foo"] });
    await create({ content: "B", tags: ["foobar"] });

    const data = await list("?tag=foo");
    expect(data.total).toBe(1);
    expect(data.notes[0].content).toBe("A");
  });

  it("支持逗号分隔、去 # 前缀、去重", async () => {
    const { note } = await create({ content: "A", tags: "#a, b, a" });
    expect(note.tags).toEqual(["a", "b"]);
  });

  it("/api/tags 在 SQL 里聚合计数", async () => {
    await create({ content: "A", tags: ["a", "b"] });
    await create({ content: "B", tags: ["a"] });

    const res = await SELF.fetch(`${BASE}/api/tags`, { headers: authHeader });
    const { tags } = (await res.json()) as { tags: { name: string; count: number }[] };
    expect(tags).toEqual([
      { name: "a", count: 2 },
      { name: "b", count: 1 },
    ]);
  });

  it("每个标签最多 32 个", async () => {
    const { note } = await create({
      content: "A",
      tags: Array.from({ length: 40 }, (_, i) => `t${i}`),
    });
    expect(note.tags).toHaveLength(32);
  });
});

describe("搜索", () => {
  it("q 里的 % 被当成字面量而不是通配符", async () => {
    await create({ content: "进度 100%" });
    await create({ content: "普通文本" });

    const data = await list("?q=" + encodeURIComponent("%"));
    expect(data.total).toBe(1);
    expect(data.notes[0].content).toBe("进度 100%");
  });

  it("q 里的 _ 被当成字面量", async () => {
    await create({ content: "a_b" });
    await create({ content: "axb" });

    const data = await list("?q=" + encodeURIComponent("_"));
    expect(data.total).toBe(1);
    expect(data.notes[0].content).toBe("a_b");
  });

  it("q 同时匹配标题与内容", async () => {
    await create({ title: "标题里有 keyword", content: "内容" });
    await create({ content: "内容里有 keyword" });
    await create({ content: "无关" });

    const data = await list("?q=keyword");
    expect(data.total).toBe(2);
  });
});

describe("列表摘要", () => {
  it("只返回摘要字段，保留原始 Markdown，默认列表仍返回完整笔记", async () => {
    const content = "## 摘要标题\n\n**正文**";
    const { note } = await create({
      title: "摘要",
      content,
      tags: ["#foo", "bar", "foo"],
      source: "web",
      pinned: true,
      alias: "summary-note",
      createdAt: "2024-01-01T00:00:00.000Z",
    });

    const data = await list("?view=summary");
    expect(data).toEqual({
      notes: [{
        id: note.id,
        title: note.title,
        tags: ["foo", "bar"],
        source: "web",
        pinned: true,
        alias: "summary-note",
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
        excerpt: content,
        contentLength: content.length,
      }],
      total: 1,
      limit: 50,
      offset: 0,
      hasMore: false,
    });
    for (const field of ["content", "readKey", "writeKey", "read_key", "write_key"]) {
      expect(data.notes[0]).not.toHaveProperty(field);
    }
    expect((await list()).notes).toEqual([note]);
  });

  it("长正文按字符截取前 240 字，q 仍可搜索摘要以外的全文", async () => {
    const content = "# 前言\n" + "𠮷文".repeat(12_000) + "\nonly-tail-keyword";
    const { note } = await create({ title: "长笔记", content });
    await create({ title: "不匹配", content: "普通正文" });

    const data = await list("?view=summary&q=only-tail-keyword");
    expect(data.total).toBe(1);
    expect(data.hasMore).toBe(false);
    expect(data.notes[0].id).toBe(note.id);
    expect(data.notes[0].excerpt).toBe(Array.from(content).slice(0, 240).join(""));
    expect(Array.from(data.notes[0].excerpt)).toHaveLength(240);
    expect(data.notes[0].excerpt).not.toContain("only-tail-keyword");
    expect(data.notes[0].contentLength).toBe(Array.from(content).length);
    expect(data.notes[0]).not.toHaveProperty("content");
    expect(data.notes[0]).not.toHaveProperty("readKey");
    expect(data.notes[0]).not.toHaveProperty("writeKey");
    expect((await list("?q=only-tail-keyword")).notes).toEqual([note]);
  });

  it("空正文、空标签和可空元数据保持正确类型", async () => {
    await create({ title: "空笔记", content: "" });
    const data = await list("?view=summary");
    expect(data.notes[0]).toMatchObject({
      tags: [], source: null, pinned: false, alias: null, excerpt: "", contentLength: 0,
    });
  });

  it.each(["not-json", "{}", '["foo",1,null,"bar"]'])("摘要复用容错标签解析：%s", async (tags) => {
    const { note } = await create({ content: "正文" });
    await env.DB.prepare("UPDATE notes SET tags = ? WHERE id = ?").bind(tags, note.id).run();
    const expected = tags.startsWith("[") ? ["foo", "bar"] : [];
    expect((await list("?view=summary")).notes[0].tags).toEqual(expected);
  });
});

describe("置顶筛选", () => {
  it.each(["", "&view=summary"])("支持单独筛选及 q/tag 组合，分页计数使用相同过滤：%s", async (view) => {
    const { note: first } = await create({
      title: "keyword 标题", content: "正文", tags: ["foo"], pinned: true,
      createdAt: "2024-01-02T00:00:00.000Z",
    });
    const { note: second } = await create({
      title: "标题", content: "keyword 正文", tags: ["foo"], pinned: true,
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    await create({ content: "keyword 未置顶", tags: ["foo"] });
    await create({ content: "keyword 错误标签", tags: ["foobar"], pinned: true });
    await create({ content: "无关正文", tags: ["foo"], pinned: true });

    const pinned = await list(`?pinned=1${view}`);
    expect(pinned.total).toBe(4);
    expect(pinned.notes).toHaveLength(4);
    expect(pinned.notes.every((n) => n.pinned === true)).toBe(true);
    expect((await list(`?pinned=1&q=keyword${view}`)).total).toBe(3);
    expect((await list(`?pinned=1&tag=foo${view}`)).total).toBe(3);

    const query = `?pinned=1&q=keyword&tag=foo&limit=1${view}`;
    const page1 = await list(query);
    expect(page1.notes.map((n) => n.id)).toEqual([first.id]);
    expect(page1).toMatchObject({ total: 2, limit: 1, offset: 0, hasMore: true });
    const page2 = await list(`${query}&offset=1`);
    expect(page2.notes.map((n) => n.id)).toEqual([second.id]);
    expect(page2).toMatchObject({ total: 2, limit: 1, offset: 1, hasMore: false });
    expect(await list(`${query}&offset=2`)).toEqual({
      notes: [], total: 2, limit: 1, offset: 2, hasMore: false,
    });
    expect(await list(`?pinned=1&q=missing&tag=foo${view}`)).toMatchObject({
      notes: [], total: 0, hasMore: false,
    });
  });
});

describe("分页与排序", () => {
  it("按 created_at 倒序返回并给出 hasMore", async () => {
    for (let i = 0; i < 3; i++) {
      await create({ content: `note-${i}`, createdAt: `2024-01-0${i + 1}T00:00:00.000Z` });
    }

    const page1 = await list("?limit=2");
    expect(page1.notes.map((n) => n.content)).toEqual(["note-2", "note-1"]);
    expect(page1.total).toBe(3);
    expect(page1.hasMore).toBe(true);

    const page2 = await list("?limit=2&offset=2");
    expect(page2.notes.map((n) => n.content)).toEqual(["note-0"]);
    expect(page2.hasMore).toBe(false);
  });

  it("置顶笔记排在最前", async () => {
    await create({ content: "普通", createdAt: "2024-05-01T00:00:00.000Z" });
    await create({ content: "置顶", pinned: true, createdAt: "2024-01-01T00:00:00.000Z" });

    const data = await list();
    expect(data.notes[0].content).toBe("置顶");
  });

  it.each(["", "&view=summary"])("相同时间按 id 倒序稳定分页，created/updated 均无重复：%s", async (view) => {
    const time = "2024-01-01T00:00:00.000Z";
    // 固定 id 和写入顺序，避免随机 UUID 恰好掩盖缺失的 tie-breaker。
    const fixtures = [
      { id: "note-a", pinned: 1 },
      { id: "note-e", pinned: 0 },
      { id: "note-b", pinned: 1 },
      { id: "note-c", pinned: 0 },
      { id: "note-d", pinned: 0 },
    ];
    await env.DB.batch(fixtures.map(({ id, pinned }, i) => env.DB.prepare(
      `INSERT INTO notes (id, title, content, pinned, read_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, id, "正文", pinned, String(i).repeat(64), time, time)));

    for (const order of ["created", "updated"]) {
      const ids: string[] = [];
      for (const offset of [0, 2, 4]) {
        const page = await list(`?order=${order}&limit=2&offset=${offset}${view}`);
        expect(page).toMatchObject({ total: 5, limit: 2, offset, hasMore: offset < 4 });
        ids.push(...page.notes.map((n) => n.id));
      }
      expect(ids).toEqual(["note-b", "note-a", "note-e", "note-d", "note-c"]);
      expect(new Set(ids).size).toBe(5);
    }
  });
});

describe("长度限制", () => {
  it("content 超过 100000 字节返回 413", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes`, {
      method: "POST",
      ...json({ content: "x".repeat(100_001) }),
    });
    expect(res.status).toBe(413);
  });

  it("PATCH 超长 content 同样被拒", async () => {
    const { note } = await create({ content: "正常" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}`, {
      method: "PATCH",
      ...json({ content: "y".repeat(100_001) }),
    });
    expect(res.status).toBe(413);
  });

  it("title 超长返回 400", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes`, {
      method: "POST",
      ...json({ content: "x", title: "t".repeat(513) }),
    });
    expect(res.status).toBe(400);
  });

  it("createdAt 非法返回 400", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes`, {
      method: "POST",
      ...json({ content: "x", createdAt: "not-a-date" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("批量新增", () => {
  it("写入多条并返回 count", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes/bulk`, {
      method: "POST",
      ...json({ notes: [{ content: "A" }, { content: "B", tags: "x,y" }] }),
    });
    expect(res.status).toBe(201);
    const data = (await res.json()) as { notes: any[]; count: number };
    expect(data.count).toBe(2);
    expect(data.notes).toHaveLength(2);
    expect(new Set(data.notes.map((n) => n.readKey)).size).toBe(2);
    for (const note of data.notes) {
      expect(note.readKey).toMatch(/^ro_[A-Za-z0-9_-]{22}$/);
      const raw = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.readKey}`);
      expect(raw.status).toBe(200);
      expect(await raw.text()).toBe(note.content);
    }

    const { total } = await list();
    expect(total).toBe(2);
  });

  it("任意一条非法则整批拒绝", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes/bulk`, {
      method: "POST",
      ...json({ notes: [{ content: "ok" }, { content: "y".repeat(100_001) }] }),
    });
    expect(res.status).toBe(413);

    const { total } = await list();
    expect(total).toBe(0);
  });

  it("空数组返回 400", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes/bulk`, {
      method: "POST",
      ...json({ notes: [] }),
    });
    expect(res.status).toBe(400);
  });
});

describe("Markdown 渲染已下放到浏览器", () => {
  it("笔记对象不再包含派生的 html 字段（详情、列表、导出）", async () => {
    const { note } = await create({ content: "# 标题\n\n**粗体**" });
    expect(note).not.toHaveProperty("html");

    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    const detail = (await res.json()) as { note: { content: string } & Record<string, unknown> };
    expect(detail.note).not.toHaveProperty("html");
    expect(detail.note.content).toBe("# 标题\n\n**粗体**"); // 原文仍保留

    const listed = await list();
    expect(listed.notes[0]).not.toHaveProperty("html");

    const exported = await SELF.fetch(`${BASE}/api/export`, { headers: authHeader });
    const data = (await exported.json()) as { notes: Record<string, unknown>[] };
    expect(data.notes[0]).not.toHaveProperty("html");
  });

  it("POST /api/markdown 已移除，返回 404 且不落库", async () => {
    const res = await SELF.fetch(`${BASE}/api/markdown`, { method: "POST", ...json({ content: "- a\n- b" }) });
    expect(res.status).toBe(404);
    expect((await list()).total).toBe(0);
  });
});

describe("导出", () => {
  it("导出全部并带 count", async () => {
    await create({ content: "A" });
    await create({ content: "B" });

    const res = await SELF.fetch(`${BASE}/api/export`, { headers: authHeader });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { count: number; total: number; truncated: boolean; notes: any[] };
    expect(data.count).toBe(2);
    expect(data.total).toBe(2);
    expect(data.truncated).toBe(false);
  });

  it("limit 生效时标记 truncated", async () => {
    await create({ content: "A" });
    await create({ content: "B" });

    const res = await SELF.fetch(`${BASE}/api/export?limit=1`, { headers: authHeader });
    const data = (await res.json()) as { count: number; total: number; truncated: boolean };
    expect(data.count).toBe(1);
    expect(data.total).toBe(2);
    expect(data.truncated).toBe(true);
  });
});

describe("别名", () => {
  it("创建后可用别名读取、更新、删除", async () => {
    const { note } = await create({ content: "别名笔记", alias: "hello" });
    expect(note.alias).toBe("hello");

    const res = await SELF.fetch(`${BASE}/api/notes/hello`, { headers: authHeader });
    expect(res.status).toBe(200);
    expect((await res.json() as any).note.id).toBe(note.id);

    const patch = await SELF.fetch(`${BASE}/api/notes/hello`, {
      method: "PATCH",
      ...json({ pinned: true }),
    });
    expect(patch.status).toBe(200);
    expect((await patch.json() as any).note.pinned).toBe(true);

    const del = await SELF.fetch(`${BASE}/api/notes/hello`, { method: "DELETE", headers: authHeader });
    expect(del.status).toBe(204);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader })).status).toBe(404);
  });

  it("别名重复创建返回 409", async () => {
    await create({ content: "A", alias: "dup" });
    const res = await SELF.fetch(`${BASE}/api/notes`, {
      method: "POST",
      ...json({ content: "B", alias: "dup" }),
    });
    expect(res.status).toBe(409);
  });

  it("PATCH 改成已存在的别名返回 409，原别名不受影响", async () => {
    const { note } = await create({ content: "A", alias: "a" });
    await create({ content: "B", alias: "b" });

    const res = await SELF.fetch(`${BASE}/api/notes/a`, {
      method: "PATCH",
      ...json({ alias: "b" }),
    });
    expect(res.status).toBe(409);

    const still = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect((await still.json() as any).note.alias).toBe("a");
  });

  it("PATCH 可设置新别名，也可用 null 清除", async () => {
    const { note } = await create({ content: "A" });
    expect(note.alias).toBeNull();

    const set = await SELF.fetch(`${BASE}/api/notes/${note.id}`, {
      method: "PATCH",
      ...json({ alias: "renamed" }),
    });
    expect((await set.json() as any).note.alias).toBe("renamed");

    const clear = await SELF.fetch(`${BASE}/api/notes/renamed`, {
      method: "PATCH",
      ...json({ alias: null }),
    });
    expect((await clear.json() as any).note.alias).toBeNull();
    expect((await SELF.fetch(`${BASE}/api/notes/renamed`, { headers: authHeader })).status).toBe(404);
  });

  it("别名去掉首尾空白；非法字符或超长返回 400", async () => {
    const { note } = await create({ content: "A", alias: "  trimmed  " });
    expect(note.alias).toBe("trimmed");

    for (const alias of ["a b", "a/b", "a?b", "a#b", "x".repeat(65)]) {
      const res = await SELF.fetch(`${BASE}/api/notes`, {
        method: "POST",
        ...json({ content: "B", alias }),
      });
      expect(res.status, alias).toBe(400);
    }
  });

  it("批量新增里别名重复整批拒绝", async () => {
    const res = await SELF.fetch(`${BASE}/api/notes/bulk`, {
      method: "POST",
      ...json({ notes: [{ content: "A", alias: "same" }, { content: "B", alias: "same" }] }),
    });
    expect(res.status).toBe(409);

    const { total } = await list();
    expect(total).toBe(0);
  });
});

describe("只读 key", () => {
  it("每篇笔记自动生成独立 key，列表和详情保持一致", async () => {
    const { note } = await create({ content: "A" });
    const { note: other } = await create({ content: "B", readKey: note.readKey });
    expect(note.readKey).toMatch(/^ro_[A-Za-z0-9_-]{22}$/);
    expect(other.readKey).toMatch(/^ro_[A-Za-z0-9_-]{22}$/);
    expect(note.writeKey).toMatch(/^rw_[A-Za-z0-9_-]{22}$/);
    expect(note.writeKey).not.toBe(note.readKey);
    expect(other.readKey).not.toBe(note.readKey);
    expect((await list()).notes.find((n) => n.id === note.id).readKey).toBe(note.readKey);
    const detail = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect((await detail.json() as any).note.readKey).toBe(note.readKey);
  });

  it("已有 64 位 key 仍可访问，刷新后改为带前缀的新 key 且旧地址失效", async () => {
    const { note } = await create({ content: "旧链接正文" });
    const oldKey = "0123456789abcdef".repeat(4);
    await env.DB.prepare("UPDATE notes SET read_key = ? WHERE id = ?").bind(oldKey, note.id).run();
    const oldUrl = `${BASE}/api/notes/${note.id}/raw?key=${oldKey}`;
    const raw = await SELF.fetch(oldUrl);
    expect(raw.status).toBe(200);
    expect(await raw.text()).toBe(note.content);

    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/read-key`, { method: "POST", headers: authHeader });
    expect(res.status).toBe(200);
    const { readKey } = await res.json() as { readKey: string };
    expect(readKey).toMatch(/^ro_[A-Za-z0-9_-]{22}$/);
    expect((await SELF.fetch(oldUrl)).status).toBe(401);
    const updatedRaw = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${readKey}`);
    expect(updatedRaw.status).toBe(200);
    expect(await updatedRaw.text()).toBe(note.content);
  });

  it("无需 token，按 id 或中文别名读取原文且禁止缓存和 HTML 嗅探", async () => {
    const content = "# 标题\n<script>alert(1)</script>\n中文正文\n";
    const { note } = await create({ content, alias: "分享笔记" });
    for (const id of [note.id, encodeURIComponent(note.alias)]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${id}/raw?key=${note.readKey}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
      expect(res.headers.get("x-robots-tag")).toContain("noindex");
      expect(await res.text()).toBe(content);
    }
  });

  it("空 key、错误 key、其他笔记的 key 和不存在的笔记均不可读取", async () => {
    const { note } = await create({ content: "私有内容" });
    const { note: other } = await create({ content: "另一篇" });
    for (const key of ["", "wrong", other.readKey]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${key}`);
      expect(res.status).toBe(401);
      expect(await res.text()).not.toContain(note.content);
    }
    expect((await SELF.fetch(`${BASE}/api/notes/nope/raw?key=${note.readKey}`)).status).toBe(401);
  });

  it("只读 key 不能读取管理接口或写入、删除、刷新 key", async () => {
    const { note } = await create({ content: "不能修改" });
    const paths = [
      ["GET", "/api/notes"],
      ["GET", `/api/notes/${note.id}`],
      ["GET", "/api/tags"],
      ["GET", "/api/export"],
      ["POST", "/api/notes"],
      ["POST", "/api/notes/bulk"],
      ["PATCH", `/api/notes/${note.id}`],
      ["DELETE", `/api/notes/${note.id}`],
      ["POST", `/api/notes/${note.id}/read-key`],
      ["POST", `/api/notes/${note.id}/raw`],
      ["DELETE", `/api/notes/${note.id}/raw`],
    ];
    for (const [method, path] of paths) {
      const res = await SELF.fetch(`${BASE}${path}?key=${note.readKey}`, { method });
      expect(res.status, `${method} ${path}`).toBe(401);
    }
    expect((await SELF.fetch(`${BASE}/api/notes?token=${note.readKey}`)).status).toBe(401);
    expect((await SELF.fetch(`${BASE}/api/notes`, {
      headers: { Authorization: `Bearer ${note.readKey}` },
    })).status).toBe(401);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}/read-key`, { method: "POST" })).status).toBe(401);
  });

  it("用 token 刷新后旧地址失效，不影响内容、排序和其他笔记", async () => {
    const { note } = await create({ content: "正文", alias: "轮换" });
    const { note: other } = await create({ content: "另一篇" });
    let oldKey = note.readKey;
    for (const id of [encodeURIComponent(note.alias), note.id]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${id}/read-key`, { method: "POST", headers: authHeader });
      expect(res.status).toBe(200);
      const { readKey } = await res.json() as { readKey: string };
      expect(readKey).toMatch(/^ro_[A-Za-z0-9_-]{22}$/);
      expect(readKey).not.toBe(oldKey);
      expect((await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${oldKey}`)).status).toBe(401);
      const raw = await SELF.fetch(`${BASE}/api/notes/${id}/raw?key=${readKey}`);
      expect(raw.status).toBe(200);
      expect(await raw.text()).toBe(note.content);
      oldKey = readKey;
    }
    const detail = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect((await detail.json() as any).note).toEqual({ ...note, readKey: oldKey });
    const otherRaw = await SELF.fetch(`${BASE}/api/notes/${other.id}/raw?key=${other.readKey}`);
    expect(otherRaw.status).toBe(200);
    expect(await otherRaw.text()).toBe(other.content);
    expect((await SELF.fetch(`${BASE}/api/notes/nope/read-key`, { method: "POST", headers: authHeader })).status).toBe(404);
  });

  it("编辑内容不改变 key，删除后地址失效", async () => {
    const { note } = await create({ content: "旧内容" });
    const patch = await SELF.fetch(`${BASE}/api/notes/${note.id}`, {
      method: "PATCH",
      ...json({ content: "新内容", readKey: "指定的 key" }),
    });
    expect(patch.status).toBe(200);
    expect((await patch.json() as any).note.readKey).toBe(note.readKey);
    const url = `${BASE}/api/notes/${note.id}/raw?key=${note.readKey}`;
    expect(await (await SELF.fetch(url)).text()).toBe("新内容");
    await SELF.fetch(`${BASE}/api/notes/${note.id}`, { method: "DELETE", headers: authHeader });
    expect((await SELF.fetch(url)).status).toBe(401);
  });

  it("空正文仍可通过 key 读取", async () => {
    const { note } = await create({ title: "空笔记", content: "" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.readKey}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("");
  });
});

describe("读写 key", () => {
  it("每篇笔记自动生成独立 writeKey，详情和列表保持一致", async () => {
    const { note } = await create({ content: "A" });
    const { note: other } = await create({ content: "B" });
    expect(note.writeKey).toMatch(/^rw_[A-Za-z0-9_-]{22}$/);
    expect(other.writeKey).not.toBe(note.writeKey);
    const listRes = await SELF.fetch(`${BASE}/api/notes`, { headers: authHeader });
    const listed = (await listRes.json() as { notes: any[] }).notes.find((n) => n.id === note.id);
    expect(listed.writeKey).toBe(note.writeKey);
    const detail = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect((await detail.json() as any).note.writeKey).toBe(note.writeKey);
  });

  it("用 writeKey 读取正文，无需 token（与只读 key 同一条 /raw 路由）", async () => {
    const content = "# 标题\n中文正文\n";
    const { note } = await create({ content, alias: "读写分享" });
    for (const id of [note.id, encodeURIComponent(note.alias)]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${id}/raw?key=${note.writeKey}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(await res.text()).toBe(content);
    }
    const tokenRes = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw`, { headers: authHeader });
    expect(tokenRes.status).toBe(200);
    expect(await tokenRes.text()).toBe(content);
  });

  it("PUT 用 writeKey 覆盖正文，随后可读回新内容", async () => {
    const { note } = await create({ content: "旧内容" });
    const put = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`, {
      method: "PUT",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: "新内容 v2",
    });
    expect(put.status).toBe(200);
    expect(put.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await put.text()).toBe("新内容 v2");
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("新内容 v2");
    const detail = await SELF.fetch(`${BASE}/api/notes/${note.id}`, { headers: authHeader });
    expect((await detail.json() as any).note.content).toBe("新内容 v2");
  });

  it("token 可 PUT，只读 key、错误 key 和其他笔记的 key 均不能写", async () => {
    const { note } = await create({ content: "原内容" });
    const { note: other } = await create({ content: "另一篇" });

    const tokenPut = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw`, {
      method: "PUT", ...json({}),
    });
    expect(tokenPut.status).toBe(200);

    for (const key of ["", "wrong", note.readKey, other.writeKey]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${key}`, {
        method: "PUT", body: "被篡改",
      });
      expect(res.status, `key=${key}`).toBe(401);
      const check = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`);
      expect(await check.text()).not.toBe("被篡改");
    }
  });

  it("PUT 空 key 和不存在的笔记均不可写", async () => {
    const { note } = await create({ content: "私有" });
    expect((await SELF.fetch(`${BASE}/api/notes/nope/raw?key=${note.writeKey}`, { method: "PUT", body: "x" })).status).toBe(401);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}/raw`, { method: "PUT", body: "x" })).status).toBe(401);
  });

  it("PUT 超长 content 返回 413 且不落库", async () => {
    const { note } = await create({ content: "原内容" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`, {
      method: "PUT",
      body: "y".repeat(100_001),
    });
    expect(res.status).toBe(413);
    const check = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`);
    expect(await check.text()).toBe("原内容");
  });

  it("刷新 write-key 后旧地址失效，新 key 可写可读", async () => {
    const { note } = await create({ content: "正文" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/write-key`, { method: "POST", headers: authHeader });
    expect(res.status).toBe(200);
    const { writeKey } = await res.json() as { writeKey: string };
    expect(writeKey).toMatch(/^rw_[A-Za-z0-9_-]{22}$/);
    expect(writeKey).not.toBe(note.writeKey);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`, { method: "PUT", body: "x" })).status).toBe(401);
    const put = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${writeKey}`, { method: "PUT", body: "刷新后写入" });
    expect(put.status).toBe(200);
    expect(await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${writeKey}`)).text()).toBe("刷新后写入");
    expect((await SELF.fetch(`${BASE}/api/notes/nope/write-key`, { method: "POST", headers: authHeader })).status).toBe(404);
  });

  it("读写 key 不能读写管理接口；刷新 write-key 必须用 token；编辑正文不改变两个 key", async () => {
    const { note } = await create({ content: "不能修改" });
    const paths = [
      ["GET", "/api/notes"],
      ["GET", `/api/notes/${note.id}`],
      ["GET", "/api/tags"],
      ["GET", "/api/export"],
      ["POST", "/api/notes"],
      ["POST", "/api/notes/bulk"],
      ["PATCH", `/api/notes/${note.id}`],
      ["DELETE", `/api/notes/${note.id}`],
      ["POST", `/api/notes/${note.id}/read-key`],
      ["POST", `/api/notes/${note.id}/write-key`],
    ];
    for (const [method, path] of paths) {
      const res = await SELF.fetch(`${BASE}${path}?key=${note.writeKey}`, { method });
      expect(res.status, `${method} ${path}`).toBe(401);
    }

    const patch = await SELF.fetch(`${BASE}/api/notes/${note.id}`, {
      method: "PATCH", ...json({ content: "更新后" }),
    });
    expect(patch.status).toBe(200);
    const patched = (await patch.json() as any).note;
    expect(patched.readKey).toBe(note.readKey);
    expect(patched.writeKey).toBe(note.writeKey);
    expect((await SELF.fetch(`${BASE}/api/notes/${note.id}/write-key`, { method: "POST" })).status).toBe(401);
  });

  it("mode=append 尾部追加，返回合并后的完整正文", async () => {
    const { note } = await create({ content: "开头" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=append`, {
      method: "PUT", body: "·结尾",
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("开头·结尾");
    expect(await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`)).text()).toBe("开头·结尾");
  });

  it("mode=prepend 头部添加，返回合并后的完整正文", async () => {
    const { note } = await create({ content: "结尾" });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=prepend`, {
      method: "PUT", body: "开头·",
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("开头·结尾");
    expect(await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`)).text()).toBe("开头·结尾");
  });

  it("默认仍是覆盖，非法 mode 返回 400", async () => {
    const { note } = await create({ content: "原内容" });
    expect(await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`, { method: "PUT", body: "覆盖" })).text()).toBe("覆盖");
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=overwrite`, {
      method: "PUT", body: "x",
    });
    expect(res.status).toBe(400);
    expect(await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`)).text()).toBe("覆盖");
  });

  it("append/prepend 合并后超限返回 413 且正文不变", async () => {
    const { note } = await create({ content: "y".repeat(99_000) });
    for (const mode of ["append", "prepend"]) {
      const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=${mode}`, {
        method: "PUT", body: "z".repeat(10_000),
      });
      expect(res.status, mode).toBe(413);
    }
    const check = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`);
    expect((await check.text()).length).toBe(99_000);
  });

  it("mode 支持简写 a/p/r 与 app/pre/rep，大小写不敏感", async () => {
    const { note } = await create({ content: "内容" });
    const put = async (mode: string, body: string) =>
      (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=${mode}`, {
        method: "PUT", body,
      })).text();

    expect(await put("a", "|尾")).toBe("内容|尾");
    expect(await put("P", "头|")).toBe("头|内容|尾");
    expect(await put("pre", "前|")).toBe("前|头|内容|尾");
    expect(await put("rep", "覆盖")).toBe("覆盖");
    expect(await put("r", "覆盖2")).toBe("覆盖2");
    expect(await put("Append", "|again")).toBe("覆盖2|again");

    const bad = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=ax`, {
      method: "PUT", body: "x",
    });
    expect(bad.status).toBe(400);
  });

  it("并发 append 不丢更新（单条 UPDATE 原子拼接）", async () => {
    const { note } = await create({ title: "并发追加", content: "" });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}&mode=append`, {
          method: "PUT", body: String(i),
        }),
      ),
    );
    for (const res of results) expect(res.status).toBe(200);
    const final = await (await SELF.fetch(`${BASE}/api/notes/${note.id}/raw?key=${note.writeKey}`)).text();
    expect(final.length).toBe(8);
    for (let i = 0; i < 8; i++) expect(final).toContain(String(i));
  });
});

describe("页面直达路由", () => {
  it("新建、详情和编辑地址无需 token 返回首页壳，不内嵌私有数据", async () => {
    const { note } = await create({
      title: "private-route-title-123", content: "private-route-content-456", alias: "中文别名",
    });
    const root = await SELF.fetch(`${BASE}/`);
    expect(root.status).toBe(200);
    const html = await root.text();
    for (const path of [
      "/notes/new",
      `/notes/${note.id}`,
      `/notes/${note.id}/edit`,
      `/notes/${encodeURIComponent(note.alias)}`,
      `/notes/${encodeURIComponent(note.alias)}/edit`,
      "/notes/nonexistent-id",
      "/notes/nonexistent-id/edit",
    ]) {
      const res = await SELF.fetch(`${BASE}${path}`);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/html");
      const body = await res.text();
      expect(body).toBe(html);
      expect(body).not.toContain(note.title);
      expect(body).not.toContain(note.content);
      expect(body).not.toContain(note.readKey);
    }
  });

  it.each(["/unknown-page", "/notes", "/notes/id/delete", "/notes/id/edit/extra", "/api/unknown"])(
    "未知地址仍返回 404 而非页面壳：%s", async (path) => {
      const res = await SELF.fetch(`${BASE}${path}`, { headers: authHeader });
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type")).toContain("application/json");
      expect(await res.json()).toEqual({ error: "not_found" });
    },
  );
});

describe("原始文本 /raw", () => {
  it("按 id 返回 text/plain 原文", async () => {
    const content = "# 标题\n\n**正文**";
    const { note } = await create({ content });
    const res = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw`, { headers: authHeader });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe(content);
  });

  it("按别名返回原文（支持非 ASCII 别名）", async () => {
    const { note } = await create({ content: "正文", alias: "日记" });
    const res = await SELF.fetch(`${BASE}/api/notes/${encodeURIComponent("日记")}/raw`, {
      headers: authHeader,
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("正文");

    const byId = await SELF.fetch(`${BASE}/api/notes/${note.id}/raw`, { headers: authHeader });
    expect(await byId.text()).toBe("正文");
  });

  it("不存在返回 404，未鉴权返回 401", async () => {
    expect((await SELF.fetch(`${BASE}/api/notes/nope/raw`, { headers: authHeader })).status).toBe(404);
    expect((await SELF.fetch(`${BASE}/api/notes/nope/raw`)).status).toBe(401);
  });
});

describe("skill 文档", () => {
  it("/skills 无需 token，返回 SKILL.md 原文", async () => {
    const res = await SELF.fetch(`${BASE}/skills`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const text = await res.text();
    expect(text).toContain("name: notes-api");
    expect(text).toContain("Authorization: Bearer");
    expect(text).toContain("/skills/references/api.md");
    expect(text).toContain("/skills/scripts/nb.mjs");
    expect(text).toContain("## 常用请求");
  });

  it("/skills/SKILL.md 与 /skills 内容一致", async () => {
    const root = await (await SELF.fetch(`${BASE}/skills`)).text();
    const res = await SELF.fetch(`${BASE}/skills/SKILL.md`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(root);
  });

  it("提供 references 与 scripts 附属文件", async () => {
    const api = await SELF.fetch(`${BASE}/skills/references/api.md`);
    expect(api.status).toBe(200);
    expect(api.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(await api.text()).toContain("# cf-notebook REST API 参考");

    const script = await SELF.fetch(`${BASE}/skills/scripts/nb.mjs`);
    expect(script.status).toBe(200);
    expect(script.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await script.text()).toContain("#!/usr/bin/env node");
  });

  it("未知文件返回 404", async () => {
    for (const path of ["/skills/nope.md", "/skills/references/nope.md", "/skills/scripts/nope.mjs"]) {
      const res = await SELF.fetch(`${BASE}${path}`);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type")).toContain("application/json");
    }
  });
});

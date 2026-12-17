import type { Note, NoteRow, NoteSummary, NoteSummaryRow } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * 输入长度上限。D1 的限制是：单行 2MB、单条 SQL 语句 100KB，
 * 这里留足余量，避免超限时直接 500。
 */
export const LIMITS = {
  /** content 的 UTF-8 字节数上限 */
  contentBytes: 100_000,
  /** title 字符数上限 */
  titleChars: 512,
  /** source 字符数上限 */
  sourceChars: 200,
  /** alias 字符数上限 */
  aliasChars: 64,
  /** 单个标签字符数上限 */
  tagChars: 64,
  /** 每条笔记最多标签数 */
  maxTags: 32,
} as const;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** 校验字段长度，超限抛 HttpError */
export function assertWithinLimits(fields: {
  content?: string;
  title?: string;
  source?: string | null;
}): void {
  if (fields.content !== undefined && byteLength(fields.content) > LIMITS.contentBytes) {
    throw new HttpError(413, `content 过大，上限 ${LIMITS.contentBytes} 字节`);
  }
  if (fields.title !== undefined && fields.title.length > LIMITS.titleChars) {
    throw new HttpError(400, `title 过长，上限 ${LIMITS.titleChars} 字符`);
  }
  if (fields.source != null && fields.source.length > LIMITS.sourceChars) {
    throw new HttpError(400, `source 过长，上限 ${LIMITS.sourceChars} 字符`);
  }
}

/**
 * 归一化别名：空字符串 / null 视为“无别名”。
 * 别名会出现在 URL 路径里，因此不允许空白与 / ? # 等会破坏路径的字符。
 */
export function normalizeAlias(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  if (typeof input !== "string") throw new HttpError(400, "alias 必须是字符串");
  const v = input.trim();
  if (!v) return null;
  if (v.length > LIMITS.aliasChars) {
    throw new HttpError(400, `alias 过长，上限 ${LIMITS.aliasChars} 字符`);
  }
  if (/[\s/?#]/.test(v)) {
    throw new HttpError(400, "alias 不能包含空白字符或 / ? #");
  }
  return v;
}

/** D1/SQLite 唯一约束冲突（用于把 alias 重复转成 409） */
export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Error && /unique constraint failed/i.test(err.message);
}

/** 把 tags 归一化为 string[]，支持数组或逗号分隔字符串 */
export function normalizeTags(input: unknown): string[] {
  let raw: unknown[] = [];
  if (Array.isArray(input)) raw = input;
  else if (typeof input === "string") raw = input.split(",");

  const out: string[] = [];
  for (const t of raw) {
    if (typeof t !== "string") continue;
    const v = t.trim().replace(/^#/, "").slice(0, LIMITS.tagChars);
    if (v && !out.includes(v)) out.push(v);
  }
  return out.slice(0, LIMITS.maxTags);
}

function firstLine(content: string, max = 80): string {
  const line = content.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ?? "";
  return line.length > max ? line.slice(0, max) + "…" : line;
}

function parseTags(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rowToNote(row: NoteRow): Note {
  const note: Note = {
    id: row.id,
    title: row.title,
    content: row.content,
    tags: parseTags(row.tags),
    source: row.source ?? null,
    pinned: row.pinned === 1,
    alias: row.alias ?? null,
    readKey: row.read_key,
    writeKey: row.write_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return note;
}

export function rowToNoteSummary(row: NoteSummaryRow): NoteSummary {
  return {
    id: row.id,
    title: row.title,
    tags: parseTags(row.tags),
    source: row.source ?? null,
    pinned: row.pinned === 1,
    alias: row.alias ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    excerpt: row.excerpt,
    contentLength: row.content_length,
  };
}

export interface CreateInput {
  title?: string;
  content: string;
  tags?: unknown;
  source?: string | null;
  pinned?: boolean;
  alias?: string | null;
  createdAt?: string;
}

export function validateCreate(body: unknown): CreateInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "请求体必须是 JSON 对象");
  }
  const b = body as Record<string, unknown>;
  if (b.content !== undefined && typeof b.content !== "string") {
    throw new HttpError(400, "content 必须是字符串");
  }
  const content = typeof b.content === "string" ? b.content : "";
  if (!content.trim() && typeof b.title !== "string") {
    throw new HttpError(400, "content 不能为空");
  }

  let title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title && content.trim()) title = firstLine(content);

  const source = typeof b.source === "string" ? b.source : null;
  const alias = normalizeAlias(b.alias);

  let createdAt: string | undefined;
  if (typeof b.createdAt === "string") {
    if (Number.isNaN(Date.parse(b.createdAt))) {
      throw new HttpError(400, "createdAt 不是合法时间");
    }
    createdAt = b.createdAt;
  }

  assertWithinLimits({ content, title, source });

  return {
    title,
    content,
    tags: b.tags,
    source,
    pinned: b.pinned === true,
    alias,
    createdAt,
  };
}

/** 16 字节随机数的 base64url 编码（22 个字符） */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** 只读密钥，ro_ 前缀便于和读写密钥区分 */
export function generateReadKey(): string {
  return `ro_${randomToken()}`;
}

/** 读写密钥，rw_ 前缀便于和只读密钥区分 */
export function generateWriteKey(): string {
  return `rw_${randomToken()}`;
}

const INSERT_SQL = `INSERT INTO notes (id, title, content, tags, source, pinned, alias, read_key, write_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

/** 构造一条 INSERT 语句，单条写入与 bulk 共用，避免两处 SQL 漂移 */
export function buildInsertStatement(
  db: D1Database,
  id: string,
  input: CreateInput,
  now: string,
): D1PreparedStatement {
  return db
    .prepare(INSERT_SQL)
    .bind(
      id,
      input.title ?? "",
      input.content,
      JSON.stringify(normalizeTags(input.tags)),
      input.source ?? null,
      input.pinned ? 1 : 0,
      input.alias ?? null,
      generateReadKey(),
      generateWriteKey(),
      input.createdAt ?? now,
      now,
    );
}

/** 按 id 或 alias 查一条笔记；两者冲突时优先 id */
export async function findNoteByKey(db: D1Database, key: string): Promise<NoteRow | null> {
  return db
    .prepare(`SELECT * FROM notes WHERE id = ? OR alias = ? ORDER BY (id = ?) DESC LIMIT 1`)
    .bind(key, key, key)
    .first<NoteRow>();
}

export async function insertNote(db: D1Database, input: CreateInput): Promise<Note> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await buildInsertStatement(db, id, input, now).run();
  } catch (err) {
    if (isUniqueViolation(err)) throw new HttpError(409, "别名已被使用");
    throw err;
  }

  const row = await db.prepare(`SELECT * FROM notes WHERE id = ?`).bind(id).first<NoteRow>();
  if (!row) throw new HttpError(500, "写入失败");
  return rowToNote(row);
}

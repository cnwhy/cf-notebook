export interface Env {
  /** D1 数据库绑定 */
  DB: D1Database;
  /** 访问令牌，通过 `wrangler secret put API_TOKEN` 设置 */
  API_TOKEN: string;
  /**
   * 允许跨域的来源白名单（逗号分隔），可选。
   * 不配置时不下发任何 CORS 头（同源 Web UI 不受影响）。
   */
  ALLOWED_ORIGINS?: string;
}

/** D1 中的一行笔记 */
export interface NoteRow {
  id: string;
  title: string;
  content: string;
  tags: string;
  source: string | null;
  pinned: number;
  alias: string | null;
  read_key: string;
  created_at: string;
  updated_at: string;
}

/** 返回给 API 的笔记对象 */
export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  source: string | null;
  pinned: boolean;
  /** 笔记别名，唯一；可用于替代 id 调用接口 */
  alias: string | null;
  readKey: string;
  createdAt: string;
  updatedAt: string;
  /** 服务端渲染好的 Markdown HTML（`/api/export` 不包含此字段） */
  html?: string;
}

/** 摘要查询只读取元数据及 SQL 计算的正文预览、字符数 */
export interface NoteSummaryRow extends Omit<NoteRow, "content" | "read_key"> {
  excerpt: string;
  content_length: number;
}

/** 列表摘要，不包含全文、渲染 HTML 或只读 key */
export interface NoteSummary extends Omit<Note, "content" | "html" | "readKey"> {
  excerpt: string;
  /** SQLite length(content) 返回的字符数，而非 UTF-8 字节数 */
  contentLength: number;
}

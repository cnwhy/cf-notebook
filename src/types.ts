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

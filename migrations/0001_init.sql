-- 笔记主表
CREATE TABLE IF NOT EXISTS notes (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL DEFAULT '',
  content    TEXT NOT NULL,
  tags       TEXT NOT NULL DEFAULT '[]',   -- JSON 数组字符串
  source     TEXT,                          -- 来源（如 telegram / cli / web）
  pinned     INTEGER NOT NULL DEFAULT 0,    -- 是否置顶 0/1
  alias      TEXT,                          -- 可选别名，非空时全局唯一
  read_key   TEXT NOT NULL DEFAULT '',      -- 只读密钥
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_pinned     ON notes (pinned DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_alias    ON notes (alias) WHERE alias IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_read_key ON notes (read_key);

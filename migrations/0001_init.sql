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
  write_key  TEXT NOT NULL DEFAULT '',      -- 读写密钥：持有者可读取并覆盖正文，与只读密钥互不影响
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_pinned     ON notes (pinned DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_alias    ON notes (alias) WHERE alias IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_read_key ON notes (read_key);
-- 部分索引：空 write_key 不参与唯一约束
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_write_key ON notes (write_key) WHERE write_key <> '';

-- 笔记别名：可为空，非空时必须全局唯一
ALTER TABLE notes ADD COLUMN alias TEXT;

-- 部分唯一索引：只约束非空别名，多条 NULL 不受影响
CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_alias ON notes (alias) WHERE alias IS NOT NULL;

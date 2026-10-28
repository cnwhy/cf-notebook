ALTER TABLE notes ADD COLUMN read_key TEXT NOT NULL DEFAULT '';

UPDATE notes SET read_key = lower(hex(randomblob(32)));

CREATE UNIQUE INDEX idx_notes_read_key ON notes (read_key);

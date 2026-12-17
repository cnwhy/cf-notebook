-- 0002: 原先用于创建 skill_files 表并写入 AI skill 文档。
-- 现在 skill 文档改为 public/skills/ 下的静态文件（见 wrangler.jsonc 的 assets 配置），
-- 本迁移对全新部署不再创建任何对象；已有部署由 0003 删除旧的 skill_files 表。
-- 保留一个空操作语句，保证迁移文件在 D1 上仍可执行。
SELECT 1;

-- AI skill 文档改为 public/skills/ 下的静态文件，由 wrangler.jsonc 的 assets 绑定提供，
-- 不再写入数据库。已有部署升级时由本迁移删除旧的 skill_files 表。
DROP TABLE IF EXISTS skill_files;

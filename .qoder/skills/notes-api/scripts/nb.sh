#!/usr/bin/env bash
# nb.sh — cf-notebook 笔记 REST API 封装
# 用法: nb.sh <command> [参数...]   （nb.sh help 查看全部命令）
# 配置优先级（从高到低）:
#   --url <BASE_URL> / --token <TOKEN> 参数（放在子命令前）
#   环境变量 NB_URL / NB_TOKEN
#   项目根目录 .nb.env（NB_URL=... NB_TOKEN=...）
#   项目根目录 .dev.vars 的 API_TOKEN（此时默认 BASE_URL=http://localhost:8787）
#
# 编码注意: Windows 上的 curl.exe 会把非 ASCII 的命令行参数按系统代码页转码，
# 导致中文乱码。因此请求体一律写入临时文件用 --data-binary @file 发送，
# 查询串与 id/别名路径段在 node 里做百分号编码后以纯 ASCII 传给 curl。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../../../.." && pwd)"

URL="${NB_URL:-}"
TOKEN="${NB_TOKEN:-}"

# 全局参数（必须放在子命令之前）
while [[ $# -gt 0 ]]; do
  case "$1" in
    --url) URL="${2:-}"; shift 2 ;;
    --token) TOKEN="${2:-}"; shift 2 ;;
    *) break ;;
  esac
done

if [[ -f "${PROJECT_ROOT}/.nb.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "${PROJECT_ROOT}/.nb.env"
  set +a
fi
URL="${URL:-http://localhost:8787}"
if [[ -z "$TOKEN" ]]; then
  TOKEN="${NB_TOKEN:-}"
  if [[ -z "$TOKEN" && -f "${PROJECT_ROOT}/.dev.vars" ]]; then
    TOKEN="$(sed -n 's/^API_TOKEN=//p' "${PROJECT_ROOT}/.dev.vars" | head -n1 | tr -d '"[:space:]')" || true
  fi
fi
# req METHOD PATH [curl 参数...]（URL 与参数必须是纯 ASCII；有 TOKEN 才带 Bearer 头）
req() {
  local method="$1" path="$2"; shift 2
  local auth_args=()
  [[ -n "$TOKEN" ]] && auth_args=(-H "Authorization: Bearer ${TOKEN}")
  curl -sS --fail-with-body -X "$method" "${auth_args[@]}" "${URL}${path}" "$@"
}

# 把 id/别名编码成 URL 路径段（输出纯 ASCII）
enc_id() {
  node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"
}

# 发送 JSON 请求体: send_json METHOD PATH JSON_BODY [curl 参数...]
send_json() {
  local method="$1" path="$2" body="$3"; shift 3
  local tmp
  tmp="$(mktemp "${TMPDIR:-/tmp}/nb-body.XXXXXX")"
  printf '%s' "$body" > "$tmp"
  local rc=0
  req "$method" "$path" -H "Content-Type: application/json" --data-binary "@${tmp}" "$@" || rc=$?
  rm -f "$tmp"
  return "$rc"
}

# 构造 JSON 请求体: build_json <meta-json> <content> <stdin-flag>
# content 为 "-" 时读 stdin（配合 stdin-flag=1）
build_json() {
  node -e '
    const fs = require("fs");
    const meta = JSON.parse(process.argv[1] || "{}");
    if (process.argv[3] === "1") meta.content = fs.readFileSync(0, "utf8");
    else if (process.argv[2] !== undefined && process.argv[2] !== "") meta.content = process.argv[2];
    else delete meta.content;
    process.stdout.write(JSON.stringify(meta));
  ' "$1" "$2" "$3"
}

# 构造元信息 JSON（title/tags/source/alias/pinned，空字段忽略）
build_meta() {
  node -e '
    const [title, tags, source, alias, pinned] = process.argv.slice(1);
    const o = {};
    if (title) o.title = title;
    if (tags) o.tags = tags.split(",").map(s => s.trim().replace(/^#/, "")).filter(Boolean);
    if (source) o.source = source;
    if (alias) o.alias = alias;
    if (pinned) o.pinned = pinned === "1" || pinned === "true";
    console.log(JSON.stringify(o));
  ' "$1" "$2" "$3" "$4" "$5"
}

# 构造查询串（输出 ?k=v&...，纯 ASCII）：list_qs key1 val1 key2 val2 ...
list_qs() {
  node -e '
    const p = new URLSearchParams();
    const args = process.argv.slice(1);
    for (let i = 0; i + 1 < args.length; i += 2) {
      if (args[i + 1] !== "") p.append(args[i], args[i + 1]);
    }
    const s = p.toString();
    process.stdout.write(s ? "?" + s : "");
  ' "$@"
}

usage() {
  cat <<'EOF'
用法: nb.sh <command> [参数...]

命令:
  health                       健康检查（无需 Token）
  list [--q 关键词] [--tag 标签] [--pinned] [--summary] [--limit N] [--offset N] [--order created|updated]
  get <id|别名>                获取单条（含 readKey/writeKey）
  raw <id|别名> [--key <只读key>]   纯文本原文（也可不带 Token，只用只读 key 鉴权）
  create [--title T] [--tags a,b] [--source S] [--pinned] [--alias A] [内容 | -f 文件 | -]
  bulk <json 文件 | ->         批量新增（数组或 {notes:[...]}，≤100 条）
  update <id|别名> [--title T] [--content 文本 | -f 文件 | -] [--tags a,b] [--source S] [--pinned 0|1] [--alias A]
  write <id|别名> [--key <读写key>] [--mode replace|append|prepend] [内容 | -f 文件 | -]   # 覆盖/原子追加/前置
  delete <id|别名> --yes       删除（必须显式 --yes 确认）
  tags                         标签及计数
  refresh-key <id|别名> [--write]   刷新只读密钥；加 --write 刷新读写密钥（旧地址立即失效）
  export [--limit N]           导出笔记 JSON（备份）

全局参数: --url <BASE_URL> --token <TOKEN>（放在子命令前）
示例:
  nb.sh list --q wrangler --limit 20
  nb.sh create --tags "cf,学习" --alias my-note "今天学会了 wrangler"
  nb.sh update my-note --pinned 1
  nb.sh write my-note --mode append -f todo.md
  nb.sh delete my-note --yes
EOF
}

cmd_list() {
  local q="" tag="" pinned="" summary="" limit="" offset="" order=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --q) q="${2:-}"; shift 2 ;;
      --tag) tag="${2:-}"; shift 2 ;;
      --pinned) pinned="1"; shift ;;
      --summary) summary="1"; shift ;;
      --limit) limit="${2:-}"; shift 2 ;;
      --offset) offset="${2:-}"; shift 2 ;;
      --order) order="${2:-}"; shift 2 ;;
      *) echo "未知参数: $1" >&2; return 2 ;;
    esac
  done
  local qs
  qs="$(list_qs q "$q" tag "$tag" pinned "$pinned" view "$summary" limit "$limit" offset "$offset" order "$order")"
  req GET "/api/notes${qs}"
}

cmd_get() {
  local id
  id="$(enc_id "${1:?缺少 id/别名}")"
  req GET "/api/notes/${id}"
}

cmd_raw() {
  local id key=""
  id="$(enc_id "${1:?缺少 id/别名}")"; shift
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --key) key="${2:-}"; shift 2 ;;
      *) echo "未知参数: $1" >&2; return 2 ;;
    esac
  done
  req GET "/api/notes/${id}/raw${key:+?key=${key}}"
}

cmd_create() {
  local title="" tags="" source="" alias="" pinned="" content="" stdin_flag=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --title) title="${2:-}"; shift 2 ;;
      --tags) tags="${2:-}"; shift 2 ;;
      --source) source="${2:-}"; shift 2 ;;
      --alias) alias="${2:-}"; shift 2 ;;
      --pinned) pinned="true"; shift ;;
      -f) content="$(cat "${2:?缺少文件路径}")"; shift 2 ;;
      -) stdin_flag=1; shift ;;
      --) shift; content="$*"; break ;;
      -*) echo "未知参数: $1" >&2; return 2 ;;
      *) content="$*"; break ;;
    esac
  done
  if [[ -z "$content" && "$stdin_flag" != 1 ]]; then
    echo "create 需要正文：作为参数传入，或 -f 文件 / -（stdin）" >&2
    return 2
  fi
  local meta body
  meta="$(build_meta "$title" "$tags" "$source" "$alias" "$pinned")"
  body="$(build_json "$meta" "$content" "$stdin_flag")"
  send_json POST "/api/notes" "$body"
}

cmd_bulk() {
  local src="${1:?缺少 JSON 文件路径（或 - 表示 stdin）}"
  local data
  if [[ "$src" == "-" ]]; then data="$(cat)"; else data="$(cat "$src")"; fi
  echo "$data" | node -e '
    let d = ""; process.stdin.on("data", c => d += c);
    process.stdin.on("end", () => {
      const j = JSON.parse(d);
      if (!Array.isArray(j) && !Array.isArray(j.notes)) process.exit(1);
      console.log(JSON.stringify(j));
    });
  ' || { echo "bulk 需要数组或 {notes:[...]} 的 JSON" >&2; return 2; }
  send_json POST "/api/notes/bulk" "$data"
}

cmd_update() {
  local id
  id="$(enc_id "${1:?缺少 id/别名}")"; shift
  local title="" tags="" source="" alias="" pinned="" content="" content_given=false stdin_flag=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --title) title="${2:-}"; shift 2 ;;
      --content) content="${2:-}"; content_given=true; shift 2 ;;
      --tags) tags="${2:-}"; shift 2 ;;
      --source) source="${2:-}"; shift 2 ;;
      --alias) alias="${2:-}"; shift 2 ;;
      --pinned) pinned="${2:-}"; shift 2 ;;
      -f) content="$(cat "${2:?缺少文件路径}")"; content_given=true; shift 2 ;;
      -) stdin_flag=1; shift ;;
      *) echo "未知参数: $1" >&2; return 2 ;;
    esac
  done
  if [[ "$stdin_flag" == 1 ]]; then content_given=true; fi
  local meta body
  meta="$(build_meta "$title" "$tags" "$source" "$alias" "$pinned")"
  if [[ "$content_given" == true ]]; then
    body="$(build_json "$meta" "$content" "$stdin_flag")"
  else
    body="$meta"
  fi
  if [[ "$body" == "{}" ]]; then echo "没有可更新的字段" >&2; return 2; fi
  send_json PATCH "/api/notes/${id}" "$body"
}

cmd_write() {
  local id key="" mode="replace" content="" stdin_flag=0
  id="$(enc_id "${1:?缺少 id/别名}")"; shift
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --mode) mode="${2:-}"; shift 2 ;;
      --key) key="${2:-}"; shift 2 ;;
      -f) content="$(cat "${2:?缺少文件路径}")"; shift 2 ;;
      -) stdin_flag=1; shift ;;
      *) content="$*"; break ;;
    esac
  done
  local url
  if [[ -n "$key" ]]; then
    url="/api/notes/${id}/write?key=${key}&mode=${mode}"
  else
    url="/api/notes/${id}/write?mode=${mode}"
  fi
  local args=(-H "Content-Type: text/plain; charset=utf-8")
  if [[ "$stdin_flag" == 1 ]]; then
    req PUT "$url" "${args[@]}" --data-binary @-
  else
    local tmp
    tmp="$(mktemp "${TMPDIR:-/tmp}/nb-body.XXXXXX")"
    printf '%s' "$content" > "$tmp"
    req PUT "$url" "${args[@]}" --data-binary "@${tmp}"
    rm -f "$tmp"
  fi
}

cmd_delete() {
  local id
  id="$(enc_id "${1:?缺少 id/别名}")"
  local yes=false
  for a in "$@"; do [[ "$a" == "--yes" ]] && yes=true; done
  if [[ "$yes" != true ]]; then
    echo "删除不可恢复：先运行 nb.sh get $id 核对目标，确认后带 --yes 执行。" >&2
    exit 3
  fi
  req DELETE "/api/notes/${id}" -o /dev/null -w "deleted %{http_code}\n"
}

cmd_refresh() {
  local id
  id="$(enc_id "${1:?缺少 id/别名}")"
  local which="read"
  [[ "${2:-}" == "--write" ]] && which="write"
  req POST "/api/notes/${id}/${which}-key"
}

cmd_export() {
  local limit=""
  if [[ "${1:-}" == "--limit" ]]; then limit="${2:-}"; fi
  req GET "/api/export${limit:+?limit=${limit}}"
}

cmd="${1:-help}"
# health 无需 Token；raw/write 可改用 --key 鉴权；其余命令必须有 Token
if [[ -z "$TOKEN" && "$cmd" != "health" && "$cmd" != "help" ]]; then
  key_ok=false
  case "$cmd" in
    raw|write)
      for a in "$@"; do [[ "$a" == "--key" ]] && key_ok=true; done
      ;;
  esac
  if [[ "$key_ok" != true ]]; then
    echo "错误: 未找到 API_TOKEN（raw / write 可改用 --key <key> 鉴权，其余命令都需要 Token）。可用 --token 传入、设置 NB_TOKEN 环境变量，或在项目根放 .nb.env / 使用 .dev.vars。" >&2
    exit 2
  fi
fi
case "$cmd" in
  help|--help|-h) usage ;;
  health) req GET "/api/health" ;;
  list) shift; cmd_list "$@" ;;
  get) shift; cmd_get "$@" ;;
  raw) shift; cmd_raw "$@" ;;
  create) shift; cmd_create "$@" ;;
  bulk) shift; cmd_bulk "$@" ;;
  update) shift; cmd_update "$@" ;;
  write) shift; cmd_write "$@" ;;
  delete) shift; cmd_delete "$@" ;;
  tags) req GET "/api/tags" ;;
  refresh-key) shift; cmd_refresh "$@" ;;
  export) shift; cmd_export "$@" ;;
  *) echo "未知命令: $cmd（nb.sh help 查看用法）" >&2; exit 2 ;;
esac

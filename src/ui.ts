export function renderIndexHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Notebook</title>
<!-- 代码语法高亮：unpkg CDN，固定版本 + SRI 完整性校验 + no-referrer。
     这是页面里唯二的外部请求（CSS/JS）；加载失败时代码块只是没有颜色，其它功能不受影响。
     注意：这会向 unpkg 暴露访问者 IP。若不想有任何外部请求，把这两行删掉即可。 -->
<link rel="stylesheet" href="https://unpkg.com/@highlightjs/cdn-assets@11.12.0/styles/github-dark.min.css" integrity="sha384-wH75j6z1lH97ZOpMOInqhgKzFkAInZPPSPlZpYKYTOqsaizPvhQZmAtLcPKXpLyH" crossorigin="anonymous" referrerpolicy="no-referrer" />
<script defer src="https://unpkg.com/@highlightjs/cdn-assets@11.12.0/highlight.min.js" integrity="sha384-wjfDDhOPPdjtva8vWBhWeVprSpmxisEu5aYT3q1JyACqXpdKpo3PWZTMVq24MBix" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<style>
:root {
  --color-scheme: dark;
  --bg: #0f1115;
  --header-bg: #0f1115e6;
  --border-soft: #23262d;
  --border: #2b2f38;
  --input-bg: #171a20;
  --text: #e6e6e6;
  --muted: #8b93a1;
  --accent: #2563eb;
  --link: #93c5fd;
  --code-bg: #1b1f27;
  --pre-bg: #0b0d11;
  --blockquote: #a8b0bd;
  --tag-bg: #1e293b;
  --danger-border: #7f1d1d;
  --danger-text: #f87171;
  --pin-color: #fbbf24;
}
[data-theme="light"] {
  --color-scheme: light;
  --bg: #f5f6f8;
  --header-bg: #f5f6f8e6;
  --border-soft: #d9dde3;
  --border: #cfd4db;
  --input-bg: #eceef2;
  --text: #1a1d23;
  --muted: #6b7280;
  --accent: #2563eb;
  --link: #2563eb;
  --code-bg: #eef0f4;
  --pre-bg: #ffffff;
  --blockquote: #5b6472;
  --tag-bg: #e0e7ff;
  --danger-border: #fca5a5;
  --danger-text: #dc2626;
  --pin-color: #b45309;
}
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--text); transition: background 0.2s ease, color 0.2s ease; }
header { position: sticky; top: 0; backdrop-filter: blur(8px); background: var(--header-bg); border-bottom: 1px solid var(--border-soft); padding: 12px 16px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
h1 { font-size: 16px; margin: 0 12px 0 0; font-weight: 600; }
input, textarea, button, select { font: inherit; color: inherit; background: var(--input-bg); border: 1px solid var(--border); border-radius: 8px; padding: 7px 10px; }
textarea { width: 100%; min-height: 90px; resize: vertical; }
button { cursor: pointer; background: var(--accent); border-color: var(--accent); color: #fff; }
button.ghost { background: var(--input-bg); border-color: var(--border); color: var(--muted); }
button.danger { background: transparent; border-color: var(--danger-border); color: var(--danger-text); }
main { max-width: 900px; margin: 0 auto; padding: 16px; }
.card { border: 1px solid var(--border-soft); border-radius: 12px; padding: 14px; margin-bottom: 12px; background: var(--card, var(--bg)); }
.card h3 { margin: 0 0 6px; font-size: 15px; }
.meta { color: var(--muted); font-size: 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.tag { background: var(--tag-bg); color: var(--link); border-radius: 999px; padding: 1px 8px; font-size: 12px; }
.content { white-space: pre-wrap; word-break: break-word; margin: 6px 0 0; }
.row { display: flex; gap: 8px; flex-wrap: wrap; }
.grow { flex: 1 1 200px; }
.hint { color: var(--muted); font-size: 12px; }
.hidden { display: none !important; }
.pin { color: var(--pin-color); }
#editor textarea { min-height: 140px; }
/* Markdown 渲染区 */
.content.md { white-space: normal; }
.content.md > :first-child { margin-top: 0; }
.content.md > :last-child { margin-bottom: 0; }
.content.md h1, .content.md h2, .content.md h3,
.content.md h4, .content.md h5, .content.md h6 { margin: 14px 0 6px; line-height: 1.3; }
.content.md h1 { font-size: 20px; }
.content.md h2 { font-size: 18px; }
.content.md h3 { font-size: 16px; }
.content.md h4, .content.md h5, .content.md h6 { font-size: 15px; }
.content.md p { margin: 8px 0; }
.content.md a { color: var(--link); }
.content.md code { background: var(--code-bg); border-radius: 4px; padding: 1px 5px; font-size: 13px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.content.md pre { background: var(--pre-bg); border: 1px solid var(--border-soft); border-radius: 8px; padding: 10px 12px; overflow-x: auto; }
.content.md pre code { background: none; padding: 0; }
.content.md blockquote { margin: 8px 0; padding: 2px 12px; border-left: 3px solid var(--border); color: var(--blockquote); }
.content.md ul, .content.md ol { margin: 8px 0; padding-left: 22px; }
.content.md li { margin: 2px 0; }
.content.md table { border-collapse: collapse; display: block; overflow-x: auto; margin: 8px 0; }
.content.md th, .content.md td { border: 1px solid var(--border); padding: 4px 8px; }
.content.md img { max-width: 100%; border-radius: 8px; }
.content.md hr { border: none; border-top: 1px solid var(--border); margin: 14px 0; }
.content.md input[type="checkbox"] { margin-right: 6px; }
#preview { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--border); }
/* highlight.js 主题只负责配色，外层容器样式沿用上面 */
.content.md pre code.hljs { padding: 0; background: none; overflow-x: visible; }
</style>
</head>
<body>
<header>
  <h1>📝 Notebook</h1>
  <input id="q" class="grow" placeholder="搜索标题 / 内容…" />
  <input id="tag" style="max-width:130px" placeholder="标签筛选" />
  <button id="searchBtn">搜索</button>
  <button id="newBtn" class="ghost hidden">新建</button>
  <button id="themeBtn" class="ghost">主题</button>
  <button id="logoutBtn" class="ghost">退出</button>
</header>

<main>
  <section id="auth" class="card hidden">
    <h3>需要访问令牌</h3>
    <p class="hint">令牌仅保存在本机浏览器 localStorage，不会上传。</p>
    <div class="row">
      <input id="token" class="grow" type="password" placeholder="API Token" />
      <button id="saveToken">进入</button>
    </div>
  </section>

  <section id="editor" class="card hidden">
    <div class="row">
      <input id="title" class="grow" placeholder="标题（留空自动取首行）" />
      <input id="alias" style="max-width:180px" placeholder="别名（可选，唯一）" />
      <label class="hint"><input type="checkbox" id="pinned" /> 置顶</label>
    </div>
    <div style="margin:8px 0"><textarea id="content" placeholder="写点什么…支持 Markdown（标题、列表、代码块、表格、待办等）"></textarea></div>
    <div class="row">
      <input id="tags" class="grow" placeholder="标签，逗号分隔" />
      <button id="previewBtn" class="ghost">预览</button>
      <button id="saveNote">保存</button>
      <button id="cancelEdit" class="ghost">取消</button>
    </div>
    <div id="preview" class="content md hidden"></div>
  </section>

  <div id="status" class="hint" style="margin:8px 0"></div>
  <section id="list"></section>
  <div class="row" style="justify-content:center;margin:16px 0">
    <button id="moreBtn" class="ghost hidden">加载更多</button>
  </div>
</main>

<script>
(function () {
  const $ = (s) => document.querySelector(s);
  const MAX_CONTENT_BYTES = 100000;
  const state = { token: localStorage.getItem("nb_token") || "", notes: [], offset: 0, limit: 20, q: "", tag: "", editing: null, hasMore: false, rendered: 0, livePreview: true, previewTimer: null };

  function setStatus(msg) { $("#status").textContent = msg || ""; }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: Object.assign({ "Content-Type": "application/json", "Authorization": "Bearer " + state.token }, opts.headers || {}),
    });
    if (res.status === 401) { showAuth(); throw new Error("未授权，请检查令牌"); }
    if (!res.ok) { const t = await res.text(); throw new Error(t || res.statusText); }
    return res.status === 204 ? null : res.json();
  }

  function showAuth() {
    $("#auth").classList.remove("hidden");
    $("#editor").classList.add("hidden");
    $("#newBtn").classList.add("hidden");
    $("#list").innerHTML = "";
    state.rendered = 0;
  }
  function showApp() {
    $("#auth").classList.add("hidden");
    $("#newBtn").classList.remove("hidden");
  }

  // 主题切换：dark / light，选择持久化到 localStorage。
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("nb_theme", theme);
  }
  $("#themeBtn").onclick = () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next);
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /** 对容器内的代码块调用 highlight.js；库未加载则静默跳过（代码块退化为普通文本） */
  function highlightIn(root) {
    const hljs = window.hljs;
    if (!hljs || !root || !root.querySelectorAll) return;
    root.querySelectorAll("pre code").forEach((el) => {
      try { hljs.highlightElement(el); } catch { /* 单个块高亮失败忽略 */ }
    });
  }
  function fmt(ts) { try { return new Date(ts).toLocaleString(); } catch { return ts; } }

  function renderList(append) {
    const box = $("#list");
    if (!append) { box.innerHTML = ""; state.rendered = 0; }
    if (!state.notes.length) { box.innerHTML = '<p class="hint">还没有笔记。</p>'; return; }
    for (const n of state.notes.slice(state.rendered)) {
      const el = document.createElement("article");
      el.className = "card";
      el.innerHTML =
        '<h3>' + (n.pinned ? '<span class="pin">📌 </span>' : "") + esc(n.title || "(无标题)") + "</h3>" +
        '<div class="content md">' + (n.html || esc(n.content)) + "</div>" +
        '<div class="meta">' +
          (n.alias ? "<span>@" + esc(n.alias) + "</span>" : "") +
          n.tags.map((t) => '<span class="tag">#' + esc(t) + "</span>").join("") +
          "<span>" + esc(fmt(n.createdAt)) + "</span>" +
          (n.source ? "<span>via " + esc(n.source) + "</span>" : "") +
        "</div>";
      const actions = document.createElement("div");
      actions.className = "row"; actions.style.marginTop = "10px";
      const edit = document.createElement("button"); edit.className = "ghost"; edit.textContent = "编辑";
      edit.onclick = () => startEdit(n);
      let rendered = true;
      const raw = document.createElement("button"); raw.className = "ghost"; raw.textContent = "原文";
      raw.onclick = () => {
        const box = el.querySelector(".content");
        rendered = !rendered;
        box.classList.toggle("md", rendered);
        if (rendered) { box.innerHTML = n.html || esc(n.content); highlightIn(box); }
        else box.textContent = n.content;
        raw.textContent = rendered ? "原文" : "预览";
      };
      const pin = document.createElement("button"); pin.className = "ghost"; pin.textContent = n.pinned ? "取消置顶" : "置顶";
      pin.onclick = () => update(n.id, { pinned: !n.pinned });
      const copy = document.createElement("button"); copy.className = "ghost"; copy.textContent = "复制";
      copy.onclick = () => navigator.clipboard.writeText(n.content).then(() => setStatus("已复制"));
      const copyUrl = document.createElement("button"); copyUrl.className = "ghost"; copyUrl.textContent = "复制文本地址";
      copyUrl.title = "持有地址的人无需 Token 即可读取此笔记原文，请谨慎分享";
      copyUrl.onclick = async () => {
        try {
          const url = new URL("/api/notes/" + encodeURIComponent(n.alias || n.id) + "/raw", location.origin);
          url.searchParams.set("key", n.readKey);
          await navigator.clipboard.writeText(url.toString());
          setStatus("已复制文本地址（仅只读，无需 Token）");
        } catch (e) { setStatus("复制失败：" + e.message); }
      };
      const refreshKey = document.createElement("button"); refreshKey.className = "ghost"; refreshKey.textContent = "刷新只读 key";
      refreshKey.onclick = async () => {
        if (!confirm("刷新只读 key 后，之前分享的文本地址将立即失效。继续？")) return;
        refreshKey.disabled = true;
        copyUrl.disabled = true;
        try {
          const data = await api("/api/notes/" + encodeURIComponent(n.id) + "/read-key", { method: "POST" });
          n.readKey = data.readKey;
          setStatus("只读 key 已刷新，旧地址已失效，请重新复制文本地址");
        } catch (e) { setStatus(e.message); }
        finally { refreshKey.disabled = false; copyUrl.disabled = false; }
      };
      const del = document.createElement("button"); del.className = "danger"; del.textContent = "删除";
      del.onclick = () => { if (confirm("删除这条笔记？")) remove(n.id); };
      actions.append(edit, raw, pin, copy, copyUrl, refreshKey, del);
      el.appendChild(actions);
      box.appendChild(el);
    }
    state.rendered = state.notes.length;
    highlightIn(box);
  }

  async function load(reset) {
    if (reset) { state.offset = 0; }
    setStatus("加载中…");
    const p = new URLSearchParams({ limit: String(state.limit), offset: String(state.offset) });
    if (state.q) p.set("q", state.q);
    if (state.tag) p.set("tag", state.tag);
    const data = await api("/api/notes?" + p.toString());
    state.notes = data.notes;
    state.hasMore = data.hasMore;
    state.offset = reset ? data.notes.length : state.offset + data.notes.length;
    renderList(false);
    $("#moreBtn").classList.toggle("hidden", !state.hasMore);
    setStatus(data.total + " 条笔记");
  }

  async function loadMore() {
    const p = new URLSearchParams({ limit: String(state.limit), offset: String(state.offset) });
    if (state.q) p.set("q", state.q);
    if (state.tag) p.set("tag", state.tag);
    const data = await api("/api/notes?" + p.toString());
    state.notes = state.notes.concat(data.notes);
    state.offset += data.notes.length;
    state.hasMore = data.hasMore;
    renderList(true);
    $("#moreBtn").classList.toggle("hidden", !state.hasMore);
  }

  function openEditor(n) {
    state.editing = n ? n.id : null;
    $("#title").value = n ? n.title : "";
    $("#alias").value = n && n.alias ? n.alias : "";
    $("#content").value = n ? n.content : "";
    $("#tags").value = n ? n.tags.join(", ") : "";
    $("#pinned").checked = !!(n && n.pinned);
    state.livePreview = true;
    $("#previewBtn").textContent = "停止实时预览";
    $("#preview").classList.remove("hidden");
    $("#editor").classList.remove("hidden");
    renderLivePreview(); // 打开编辑器即渲染当前内容
    $("#content").focus();
  }

  function startEdit(n) { openEditor(n); window.scrollTo(0, 0); }

  // 渲染编辑器预览区：把当前 textarea 内容用 marked 在服务端渲染后填入。
  function renderLivePreview() {
    const box = $("#preview");
    if (!box) return;
    api("/api/markdown", { method: "POST", body: JSON.stringify({ content: $("#content").value }) }).then((data) => {
      box.innerHTML = data.html || '<p class="hint">（空）</p>';
      highlightIn(box);
    });
  }

  // 防抖：编辑时实时预览，避免每次按键都发请求。
  function scheduleLivePreview() {
    if (!state.livePreview) return;
    clearTimeout(state.previewTimer);
    state.previewTimer = setTimeout(renderLivePreview, 120);
  }

  // 「预览」按钮切换实时模式：开启=随输入实时更新；关闭=冻结当前快照（静态）。
  $("#previewBtn").onclick = () => {
    if (state.livePreview) {
      state.livePreview = false;
      clearTimeout(state.previewTimer);
      $("#previewBtn").textContent = "开启实时预览";
    } else {
      state.livePreview = true;
      $("#previewBtn").textContent = "停止实时预览";
      renderLivePreview(); // 重新从当前输入渲染，避免快照过期
    }
  };

  $("#content").addEventListener("input", scheduleLivePreview);

  async function saveNote() {
    const body = { title: $("#title").value.trim(), alias: $("#alias").value.trim(), content: $("#content").value, tags: $("#tags").value, pinned: $("#pinned").checked };
    if (!body.content.trim() && !body.title) { setStatus("内容不能为空"); return; }
    if (new TextEncoder().encode(body.content).length > MAX_CONTENT_BYTES) { setStatus("内容过大（上限 " + MAX_CONTENT_BYTES + " 字节）"); return; }
    setStatus("保存中…");
    if (state.editing) await api("/api/notes/" + state.editing, { method: "PATCH", body: JSON.stringify(body) });
    else await api("/api/notes", { method: "POST", body: JSON.stringify(body) });
    openEditor(null); $("#editor").classList.add("hidden");
    await load(true);
  }

  async function update(id, patch) {
    setStatus("更新中…");
    await api("/api/notes/" + id, { method: "PATCH", body: JSON.stringify(patch) });
    await load(true);
  }
  async function remove(id) {
    setStatus("删除中…");
    await api("/api/notes/" + id, { method: "DELETE" });
    await load(true);
  }

  function boot() {
    applyTheme(localStorage.getItem("nb_theme") || "dark"); // 启动时恢复上次主题
    if (state.token) { showApp(); load(true).catch((e) => { setStatus(e.message); }); }
    else showAuth();
  }

  $("#saveToken").onclick = () => {
    state.token = $("#token").value.trim();
    if (!state.token) return;
    localStorage.setItem("nb_token", state.token);
    showApp(); load(true).catch((e) => setStatus(e.message));
  };
  $("#logoutBtn").onclick = () => { localStorage.removeItem("nb_token"); state.token = ""; showAuth(); };
  $("#newBtn").onclick = () => openEditor(null);
  $("#cancelEdit").onclick = () => { openEditor(null); $("#editor").classList.add("hidden"); };
  $("#saveNote").onclick = () => saveNote().catch((e) => setStatus(e.message));
  $("#searchBtn").onclick = () => { state.q = $("#q").value.trim(); state.tag = $("#tag").value.trim(); load(true).catch((e) => setStatus(e.message)); };
  $("#q").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#searchBtn").click(); });
  $("#moreBtn").onclick = () => loadMore().catch((e) => setStatus(e.message));

  // highlight.js 用 defer 加载，DOMContentLoaded 时已就绪；若 CDN 不可用则优雅降级
  window.addEventListener("DOMContentLoaded", () => highlightIn(document));

  boot();
})();
</script>
</body>
</html>`;
}

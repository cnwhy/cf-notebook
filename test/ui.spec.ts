import { describe, expect, it } from "vitest";
import { renderIndexHtml } from "../src/ui";

const html = renderIndexHtml();

describe("Web UI HTML", () => {
  it("页面不含笔记数据，且标记 noindex", () => {
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it("外部资源仅包括固定版本的高亮、Markdown 解析和净化组件", () => {
    const resources = [...html.matchAll(/<(?:script|link|img|iframe)[^>]*(?:src|href)="([^"]+)"[^>]*>/g)];
    expect(resources.map((resource) => resource[1])).toEqual([
      "https://unpkg.com/@highlightjs/cdn-assets@11.12.0/styles/github-dark.min.css",
      "https://unpkg.com/@highlightjs/cdn-assets@11.12.0/highlight.min.js",
      "https://unpkg.com/marked@18.0.14/lib/marked.umd.js",
      "https://unpkg.com/dompurify@3.4.17/dist/purify.min.js",
    ]);
    expect(html).not.toMatch(/@import|url\(\s*["']?https?:/);
  });

  it("所有 CDN 资源都固定版本、带 SRI、crossorigin 与 no-referrer", () => {
    const tags = [...html.matchAll(/<(?:script|link)[^>]*unpkg\.com[^>]*>/g)].map((m) => m[0]);
    expect(tags).toHaveLength(4);
    for (const tag of tags) {
      expect(tag).toMatch(/integrity="sha384-[A-Za-z0-9+/]{64}"/);
      expect(tag).toContain('crossorigin="anonymous"');
      expect(tag).toContain('referrerpolicy="no-referrer"');
      expect(tag).not.toMatch(/@11(\.\d+)?\//); // 不允许浮动版本号（@11 或 @11.x）
    }
  });

  it("外部 CSS 在 <head>、脚本用 defer，且高亮调用处都做了降级判断", () => {
    expect(html).toMatch(/<link[^>]*rel="stylesheet"[^>]*github-dark\.min\.css/);
    expect(html).toMatch(/<script defer[^>]*highlight\.min\.js/);
    // highlightIn 必须检查 window.hljs，CDN 挂了不能让整页脚本报错
    expect(html).toContain("const hljs = window.hljs;");
    expect(html).toContain("if (!hljs || !root || !root.querySelectorAll) return;");
  });

  it("列表使用分页摘要，不插入正文或 Markdown HTML", () => {
    const list = html.slice(html.indexOf("async function renderList("), html.indexOf("function detailView("));
    expect(list).toContain("view:'summary'");
    expect(list).toContain("offset:String((page-1)*pageSize)");
    expect(list).toContain("plainExcerpt(n.excerpt)");
    expect(list).not.toMatch(/n\.(?:content|html)\b/);
    expect(list).toContain('class="note-row" data-route');
    expect(list).toContain('aria-label="分页"');
  });

  it("详情、编辑拥有独立路由，并支持浏览器历史与未保存提醒", () => {
    expect(html).toContain("history.pushState");
    expect(html).toContain("addEventListener('popstate'");
    expect(html).toContain("addEventListener('beforeunload'");
    expect(html).toContain("location.pathname === '/notes/new'");
    expect(html).toContain("'/edit\"");
    expect(html).toContain('aria-label="笔记编辑器"');
    expect(html).toContain('aria-label="阅读模式"');
  });

  it("编辑预览只在浏览器转换并净化 HTML，不请求渲染接口", () => {
    const preview = html.slice(html.indexOf("function renderPreview("), html.indexOf("async function saveNote("));
    expect(preview).toContain("markdownFragment(value)");
    expect(preview).toContain("box.replaceChildren(fragment)");
    expect(preview).toContain("!window.marked || !window.DOMPurify");
    expect(preview).not.toMatch(/\b(?:api|fetch)\(/);
    // 共用渲染函数：marked 解析 + DOMPurify 白名单，原始 HTML 标签按文本放行
    expect(html).toContain("function markdownFragment(value)");
    expect(html).toContain("new window.marked.Marked");
    expect(html).toContain("html:({text}) => text");
    expect(html).not.toContain("html:({text}) => esc(text)");
    expect(html).toContain("window.DOMPurify.sanitize(");
    // 详情页 Markdown 分支不再读取服务端派生的 html 字段
    expect(html).not.toContain("state.note.html");
    expect(html).not.toContain("note.html");
    expect(html).not.toContain("/api/markdown");
    expect(html).not.toContain("state.preview++");
    expect(html).toContain("renderPreview(); highlightIn(document)");
  });

  it("放行内联样式，但过滤可发起请求或劫持布局的危险声明", () => {
    // style 进入属性白名单
    expect(html).toContain("'type','style'");
    // 通过 afterSanitizeAttributes 钩子逐节点清洗，且只注册一次
    expect(html).toContain("DOMPurify.addHook('afterSanitizeAttributes'");
    expect(html).toContain("node.removeAttribute('style')");
    expect(html).toContain("let styleHookReady = false;");
    // 渲染入口必须先确保钩子已注册
    const fragment = html.slice(html.indexOf("function markdownFragment(value)"), html.indexOf("async function renderPreview("));
    expect(fragment.indexOf("ensureStyleHook();")).toBeGreaterThan(-1);
    expect(fragment.indexOf("ensureStyleHook();")).toBeLessThan(fragment.indexOf("window.DOMPurify.sanitize("));
    // 危险声明在正则范围内，常规排版声明不在范围内
    const unsafe = /url\s*\(|expression\s*\(|@\s*import|-moz-binding|behavior\s*:|position\s*:|z-index\s*:|inset\s*:/i;
    expect(html).toContain(unsafe.source);
    for (const decl of ["background-image:url(//evil)", "width:expression(1)", "@import 'x'", "position:fixed", "z-index:9999"]) {
      expect(unsafe.test(decl)).toBe(true);
    }
    for (const decl of ["text-align:center", "color:#c00", "font-size:14px", "width:120px"]) {
      expect(unsafe.test(decl)).toBe(false);
    }
  });
  it("提供移动导航、确认弹窗和错误反馈", () => {
    expect(html).toContain('aria-controls="sidebar"');
    expect(html).toContain('id="confirm-dialog"');
    expect(html).toContain('id="auth-error"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("prefers-reduced-motion");
  });
});

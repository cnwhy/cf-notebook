import { Marked } from "marked";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]!);
}

/**
 * 只放行安全协议：http/https/mailto/tel，以及相对路径与锚点（没有 `scheme:` 前缀）。
 * 其余（`javascript:`、`data:`、`vbscript:` …）返回 null，调用方降级为纯文本。
 */
export function safeUrl(href: string | null | undefined): string | null {
  if (!href) return null;
  const url = href.trim();
  if (!url) return null;
  // 没有 "scheme:" 前缀 → 相对路径 / 锚点 / 协议相对的 //host
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  return /^(https?|mailto|tel):/i.test(url) ? url : null;
}

/**
 * 渲染器把 markdown 转成 HTML。安全模型如下：
 *   1. `html` token 原样放行 —— markdown 里嵌入的 `<b>`/`<i>`/`<table>`/`<details>` 等
 *      安全标签可正常渲染，不再被转义成纯文本；
 *   2. `link`/`image` 的 href 过 `safeUrl`，挡掉 `javascript:` 等协议；
 *   3. 其余 token 交给 marked 默认渲染器，它对文本内容都会做转义。
 * 注意：输出不再可直接 innerHTML，调用方必须先经前端 DOMPurify 按白名单
 *   （ALLOWED_TAGS / ALLOWED_ATTR）消毒；事件属性 on* 与 `javascript:` 等由 DOMPurify 默认拦截。
 */
const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    html({ text }) {
      return text; // 放行原始 HTML token，由前端 DOMPurify 按白名单消毒
    },
    link({ href, title, text, tokens }) {
      const label = tokens?.length ? this.parser.parseInline(tokens) : escapeHtml(text ?? "");
      const url = safeUrl(href);
      if (!url) return label; // 危险协议 → 只保留链接文字
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<a href="${escapeHtml(url)}"${t} target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
    },
    image({ href, title, text }) {
      const alt = escapeHtml(text ?? "");
      const url = safeUrl(href);
      if (!url) return alt; // 危险协议 → 只保留 alt 文字
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<img src="${escapeHtml(url)}" alt="${alt}"${t} loading="lazy" referrerpolicy="no-referrer" />`;
    },
  },
});

/** 把 Markdown 渲染成已消毒的 HTML；空内容返回空串 */
export function renderMarkdown(content: string): string {
  if (!content.trim()) return "";
  try {
    return marked.parse(content, { async: false }) as string;
  } catch {
    // 渲染失败时至少安全地把原文展示出来
    return `<p>${escapeHtml(content)}</p>`;
  }
}

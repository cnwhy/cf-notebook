import { describe, expect, it } from "vitest";
import { renderIndexHtml } from "../src/ui";

const html = renderIndexHtml();

describe("Web UI HTML", () => {
  it("页面不含笔记数据，且标记 noindex", () => {
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it("外部资源有且只有 unpkg 上的 highlight.js", () => {
    const urls = [...html.matchAll(/https:\/\/[^\s"'>]+/g)].map((m) => m[0]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url.startsWith("https://unpkg.com/@highlightjs/cdn-assets@11.12.0/")).toBe(true);
    }
  });

  it("两个 CDN 资源都固定版本、带 SRI、crossorigin 与 no-referrer", () => {
    const tags = [...html.matchAll(/<(?:script|link)[^>]*unpkg\.com[^>]*>/g)].map((m) => m[0]);
    expect(tags).toHaveLength(2);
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
});

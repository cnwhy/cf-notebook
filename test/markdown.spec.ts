import { describe, expect, it } from "vitest";
import { escapeHtml, renderMarkdown, safeUrl } from "../src/markdown";

describe("safeUrl", () => {
  it("放行 http/https/mailto/tel 与相对路径", () => {
    expect(safeUrl("https://a.example/x")).toBe("https://a.example/x");
    expect(safeUrl("http://a.example")).toBe("http://a.example");
    expect(safeUrl("mailto:a@b.example")).toBe("mailto:a@b.example");
    expect(safeUrl("tel:+8613800000000")).toBe("tel:+8613800000000");
    expect(safeUrl("/relative/path")).toBe("/relative/path");
    expect(safeUrl("./x.md")).toBe("./x.md");
    expect(safeUrl("#anchor")).toBe("#anchor");
  });

  it("拦截危险协议（大小写、前后空格都算）", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("JavaScript:alert(1)")).toBeNull();
    expect(safeUrl("  javascript:alert(1)  ")).toBeNull();
    expect(safeUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull();
    expect(safeUrl("vbscript:msgbox(1)")).toBeNull();
    expect(safeUrl("file:///etc/passwd")).toBeNull();
  });

  it("空值返回 null", () => {
    expect(safeUrl("")).toBeNull();
    expect(safeUrl("   ")).toBeNull();
    expect(safeUrl(null)).toBeNull();
    expect(safeUrl(undefined)).toBeNull();
  });
});

describe("escapeHtml", () => {
  it("转义五个危险字符", () => {
    expect(escapeHtml(`<a href="x" on='y'>&`)).toBe(
      "&lt;a href=&quot;x&quot; on=&#39;y&#39;&gt;&amp;",
    );
  });
});

describe("renderMarkdown 基础语法", () => {
  it("标题、粗体、斜体、行内代码", () => {
    const html = renderMarkdown("# 标题\n\n**粗** 与 *斜* 与 `code`");
    expect(html).toContain("<h1>标题</h1>");
    expect(html).toContain("<strong>粗</strong>");
    expect(html).toContain("<em>斜</em>");
    expect(html).toContain("<code>code</code>");
  });

  it("无序列表、引用、分割线", () => {
    expect(renderMarkdown("- a\n- b")).toContain("<ul>");
    expect(renderMarkdown("> 引用")).toContain("<blockquote>");
    expect(renderMarkdown("---")).toContain("<hr>");
  });

  it("GFM 表格", () => {
    const html = renderMarkdown("| a | b |\n| --- | --- |\n| 1 | 2 |");
    expect(html).toContain("<table>");
    expect(html).toContain("<th>a</th>");
    expect(html).toContain("<td>1</td>");
  });

  it("GFM 待办清单渲染成 checkbox", () => {
    const html = renderMarkdown("- [x] 已完成\n- [ ] 未完成");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("checked");
  });

  it("空内容返回空串", () => {
    expect(renderMarkdown("")).toBe("");
    expect(renderMarkdown("   \n  ")).toBe("");
  });
});

describe("renderMarkdown 安全性", () => {
  it("原始 <script> 被转义，不产生可执行标签", () => {
    const html = renderMarkdown('<script>alert(1)</script>');
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script");
  });

  it("内联 HTML 事件处理器不会逃逸成真实属性", () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)">');
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain("&lt;img");
  });

  it("块级 HTML 同样被转义", () => {
    const html = renderMarkdown('<div>\n<iframe src="//evil"></iframe>\n</div>');
    expect(html).not.toMatch(/<div|<iframe/i);
  });

  it("代码块里的 HTML 只会显示为文本", () => {
    const html = renderMarkdown("```html\n<script>alert(1)</script>\n```");
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script&gt;");
  });

  it("javascript: 链接降级为纯文本", () => {
    const html = renderMarkdown("[点我](javascript:alert(1))");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("点我");
  });

  it("data: 链接降级为纯文本", () => {
    const html = renderMarkdown("[x](data:text/html;base64,PHNjcmlwdD4=)");
    expect(html).not.toContain("<a ");
  });

  it("javascript: 图片只保留 alt 文本", () => {
    const html = renderMarkdown("![alt](javascript:alert(1))");
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain("alt");
  });

  it("HTML 里的引号在文本中被转义", () => {
    const html = renderMarkdown('他说："你好"');
    expect(html).toContain("&quot;");
  });
});

describe("renderMarkdown 链接/图片输出", () => {
  it("外链带 target 与 rel", () => {
    const html = renderMarkdown("[官网](https://example.com)");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it("相对链接不带协议也放行", () => {
    expect(renderMarkdown("[x](/notes/1)")).toContain('href="/notes/1"');
  });

  it("图片带 loading 与 referrerpolicy", () => {
    const html = renderMarkdown("![示意图](https://example.com/a.png)");
    expect(html).toContain('src="https://example.com/a.png"');
    expect(html).toContain('alt="示意图"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('referrerpolicy="no-referrer"');
  });

  it("链接文字里的格式仍会渲染", () => {
    const html = renderMarkdown("[**粗**链接](https://example.com)");
    expect(html).toContain("<strong>粗</strong>");
    expect(html).toContain("<a ");
  });
});

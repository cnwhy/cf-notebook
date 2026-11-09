export function renderIndexHtml(): string {
  return String.raw`<!doctype html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="referrer" content="no-referrer" />
<meta name="color-scheme" content="light dark" />
<title>Notebook · 私人笔记空间</title>
<link rel="stylesheet" href="https://unpkg.com/@highlightjs/cdn-assets@11.12.0/styles/github-dark.min.css" integrity="sha384-wH75j6z1lH97ZOpMOInqhgKzFkAInZPPSPlZpYKYTOqsaizPvhQZmAtLcPKXpLyH" crossorigin="anonymous" referrerpolicy="no-referrer" />
<script defer src="https://unpkg.com/@highlightjs/cdn-assets@11.12.0/highlight.min.js" integrity="sha384-wjfDDhOPPdjtva8vWBhWeVprSpmxisEu5aYT3q1JyACqXpdKpo3PWZTMVq24MBix" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<script defer src="https://unpkg.com/marked@18.0.14/lib/marked.umd.js" integrity="sha384-2vpGtuKqJvFlwJqYnf/wUMuzUfhUnYBt9oay0e2yaFcq0Dh6/aEbQ8YAOeKGzlYo" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<script defer src="https://unpkg.com/dompurify@3.4.17/dist/purify.min.js" integrity="sha384-P0JNneQf81HOl9VwNXK76cQ9VMD6Nfsnepxb0cCOg8+UzEdzgPHAPV4wVQrvYQSx" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<style>
:root{color-scheme:light;--bg:#f8f9f6;--surface:#fff;--sidebar:#f0f3ed;--ink:#243d32;--text:#29352f;--muted:#778078;--line:#e5e9e1;--accent:#3f674f;--accent-hover:#30543e;--soft:#e6ede2;--tag:#f0f3ed;--danger:#b34f46;--shadow:0 14px 45px #243d3210;--code:#202a25}
[data-theme="dark"]{color-scheme:dark;--bg:#171e1a;--surface:#1d2721;--sidebar:#141c17;--ink:#dbe8d8;--text:#d3dfd5;--muted:#99aa9d;--line:#303c32;--accent:#a4c69b;--accent-hover:#bed6b7;--soft:#2e4232;--tag:#2b382d;--danger:#ef958b;--shadow:0 14px 45px #0002;--code:#111a15}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}button,input,textarea,select{font:inherit}button,a,input,textarea,select{-webkit-tap-highlight-color:transparent}button,a{touch-action:manipulation}button{cursor:pointer}a{color:inherit;text-decoration:none}button{color:inherit}button:disabled{cursor:wait;opacity:.5}button,input,textarea,select{outline:none}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:4px}button{border:0;background:none}input,textarea,select{color:var(--text)}input,textarea{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:10px 12px;width:100%}input::placeholder,textarea::placeholder{color:var(--muted)}h1,h2,h3,p{margin:0}svg.icon{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;vertical-align:middle}[hidden]{display:none!important}.muted{color:var(--muted)}.small{font-size:12px}.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 16px;border-radius:8px;border:1px solid var(--line);background:var(--surface);font-size:13px;font-weight:500;white-space:nowrap;transition:background .15s,transform .15s}.btn:hover{background:var(--tag)}.btn.primary{background:var(--accent);color:var(--surface);border-color:var(--accent)}.btn.primary:hover{background:var(--accent-hover)}.btn.subtle{background:transparent}.btn.danger{color:var(--danger)}.icon-btn{width:35px;height:35px;display:inline-flex;align-items:center;justify-content:center;border-radius:7px;flex-shrink:0}.icon-btn:hover{background:var(--soft)}.eyebrow{font-size:10px;letter-spacing:2px;font-weight:600;color:var(--muted)}.skip-link{position:fixed;top:-70px;left:16px;z-index:100;background:var(--surface);padding:12px}.skip-link:focus{top:12px}
.sidebar{width:232px;background:var(--sidebar);border-right:1px solid var(--line);position:fixed;inset:0 auto 0 0;display:flex;flex-direction:column;padding:34px 18px 20px;z-index:40}.brand{display:flex;align-items:center;gap:11px;padding:0 13px;color:var(--ink)}.brand-mark{width:34px;height:38px;border:1.5px solid currentColor;border-radius:5px 10px 10px 5px;display:grid;place-items:center;position:relative}.brand-mark:before{content:"";position:absolute;left:7px;top:0;bottom:0;border-left:1px solid currentColor;opacity:.5}.brand-mark svg{margin-left:5px;width:18px}.brand-name{font:600 24px/1.2 Georgia,"Times New Roman",serif;letter-spacing:-.8px}.brand-sub{font-size:10px;letter-spacing:2px;color:var(--muted);margin-top:5px}.sidebar-new{margin:35px 10px 29px}.nav-heading{padding:0 14px;margin-bottom:10px;font-size:10px;letter-spacing:1.8px;color:var(--muted);display:flex;justify-content:space-between;align-items:center}.nav-link{display:flex;align-items:center;gap:11px;padding:11px 14px;border-radius:7px;margin-bottom:5px;color:var(--muted);font-size:13px}.nav-link:hover{color:var(--ink);background:var(--soft)}.nav-link.active{background:var(--soft);color:var(--ink);font-weight:600}.nav-link .count{margin-left:auto;font-size:11px;min-width:20px;text-align:right;color:var(--muted)}.nav-link.active .count{color:var(--accent)}.tag-nav{margin-top:34px;min-height:0;display:flex;flex-direction:column;flex:1}.tag-list{overflow-y:auto;min-height:0;padding-bottom:18px}.tag-dot{width:7px;height:7px;border-radius:50%;background:#86a886;margin:0 6px;flex-shrink:0}.tag-list .nav-link:nth-child(4n+2) .tag-dot{background:#c2a875}.tag-list .nav-link:nth-child(4n+3) .tag-dot{background:#8b9fba}.tag-list .nav-link:nth-child(4n) .tag-dot{background:#b098ac}.tag-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sidebar-footer{border-top:1px solid var(--line);padding:19px 12px 0;margin-top:18px}.private-label{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:11px}.private-label .icon{width:14px;height:14px}.profile{display:flex;align-items:center;gap:10px;margin-top:17px}.avatar{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:var(--soft);color:var(--accent);font:15px Georgia,serif}.profile-name{flex:1;font-size:12px}.sidebar-close{display:none}.workspace{margin-left:232px;min-height:100vh}.topbar{height:81px;padding:0 46px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:20px;background:var(--bg);position:sticky;top:0;z-index:20}.breadcrumb{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--muted);min-width:0;flex:1}.breadcrumb .current{color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}.breadcrumb .icon{width:15px;height:15px}.search{position:relative;width:276px;flex-shrink:0}.search input{border:1px solid var(--line);background:var(--surface);font-size:12px;padding:9px 47px 9px 36px;border-radius:7px}.search>.icon{position:absolute;left:11px;top:11px;width:16px;height:16px;color:var(--muted)}.search kbd{position:absolute;right:9px;top:9px;color:var(--muted);font:10px/20px inherit;border:1px solid var(--line);border-radius:3px;padding:0 4px}.mobile-menu{display:none}.page{max-width:1140px;margin:auto;padding:48px 54px 28px;animation:arrive .25s ease}.page-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:10px 0 31px}.page-heading h1{font-size:30px;font-weight:600;letter-spacing:-1px;color:var(--ink);line-height:1.5}.page-heading p{color:var(--muted);font-size:13px;margin-top:7px}.heading-note{font:italic 17px Georgia,serif;color:var(--muted);padding-right:4px}.list-tools{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 0 16px;min-height:49px}.list-tools-left{display:flex;align-items:center;gap:10px;font-size:12px}.total-badge{display:inline-grid;place-items:center;min-width:25px;padding:1px 7px;background:var(--soft);color:var(--accent);border-radius:5px;font-size:11px}.select-wrap{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px}.select-wrap .icon{width:16px}.select-wrap select{border:0;background:transparent;font-size:12px;padding:5px;color:var(--muted);max-width:170px}.filter-chip{display:inline-flex;align-items:center;gap:6px;background:var(--soft);color:var(--accent);font-size:11px;padding:4px 9px;border-radius:5px;max-width:200px}.filter-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.filter-chip .icon{width:13px;height:13px}.note-list{border:1px solid var(--line);border-radius:11px;background:var(--surface);overflow:hidden}.note-row{display:flex;gap:19px;padding:24px 25px;border-bottom:1px solid var(--line);position:relative;transition:background .15s}.note-row:last-child{border-bottom:0}.note-row:hover{background:color-mix(in srgb,var(--sidebar) 45%,var(--surface))}.note-glyph{display:flex;align-items:center;justify-content:center;width:40px;height:45px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:#89a086;flex-shrink:0;margin-top:2px}.note-glyph .icon{width:20px;height:20px}.note-glyph.pinned{background:var(--soft);border-color:transparent;color:var(--accent)}.note-body{min-width:0;flex:1}.note-title-line{display:flex;align-items:center;gap:9px}.note-title{font-size:15px;line-height:1.7;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink)}.pin-mark{display:inline-flex;align-items:center;gap:4px;flex-shrink:0;color:var(--accent);font-size:10px}.pin-mark .icon{width:12px;height:12px}.excerpt{font-size:12px;color:var(--muted);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.8}.note-meta{display:flex;gap:7px;align-items:center;margin-top:12px;min-width:0}.tag{display:inline-block;font-size:10px;line-height:1.5;padding:3px 8px;border-radius:4px;background:var(--tag);color:var(--muted);max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.note-meta .date{font-size:10px;color:var(--muted);margin-left:auto;white-space:nowrap;padding-left:8px}.row-arrow{align-self:center;color:var(--muted);width:15px!important;opacity:.35;transition:transform .15s,opacity .15s}.note-row:hover .row-arrow{transform:translateX(3px);opacity:1}.pagination{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:23px;font-size:11px;color:var(--muted)}.pagination-controls{display:flex;align-items:center;gap:13px}.pagination .btn{padding:6px 10px;font-size:11px}.pagination .icon{width:14px;height:14px}.page-footer{display:flex;align-items:center;justify-content:center;gap:8px;color:var(--muted);font-size:10px;margin:45px 0 10px;opacity:.75}.page-footer .icon{width:12px;height:12px}.empty{padding:75px 24px;text-align:center}.empty-symbol{width:62px;height:62px;border-radius:16px;display:grid;place-items:center;background:var(--soft);color:var(--accent);margin:0 auto 20px}.empty-symbol .icon{width:27px;height:27px}.empty h2{font-size:19px;font-weight:500;color:var(--ink)}.empty p{color:var(--muted);font-size:13px;margin:9px 0 23px}.loading-lines{height:120px;margin-bottom:12px;border-radius:10px;background:linear-gradient(90deg,var(--line),var(--surface),var(--line));background-size:200% 100%;animation:pulse 1.5s infinite}.loading-lines:nth-child(2){opacity:.7}.loading-lines:nth-child(3){opacity:.4}
.detail-page{max-width:1150px}.detail-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:26px}.back-link{display:inline-flex;align-items:center;gap:7px;color:var(--muted);font-size:12px}.back-link:hover{color:var(--accent)}.back-link .icon{width:15px;height:15px}.actions{display:flex;gap:8px;align-items:center}.detail-paper{background:var(--surface);border:1px solid var(--line);border-radius:11px;min-height:500px;padding:43px 49px;box-shadow:0 2px 6px #00000002}.detail-header{border-bottom:1px solid var(--line);padding-bottom:27px;margin-bottom:31px}.detail-header .eyebrow{display:flex;align-items:center;gap:6px;color:var(--accent);margin-bottom:16px}.detail-header .eyebrow .icon{width:13px;height:13px}.detail-header h1{font-size:30px;font-weight:600;letter-spacing:-.7px;color:var(--ink);line-height:1.5;overflow-wrap:anywhere}.detail-meta{display:flex;align-items:center;flex-wrap:wrap;gap:8px 15px;font-size:11px;color:var(--muted);margin-top:16px}.detail-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:17px}.detail-tags .tag{font-size:11px}.detail-tabs{display:flex;align-items:center;gap:18px;margin-bottom:27px}.tab{padding:0 0 8px;color:var(--muted);font-size:12px;border-bottom:2px solid transparent}.tab.active{border-color:var(--accent);color:var(--accent)}.detail-tabs .reading-time{margin-left:auto;color:var(--muted);font-size:10px}.markdown{font-size:14px;line-height:1.95;overflow-wrap:anywhere}.markdown>:first-child{margin-top:0}.markdown h1,.markdown h2,.markdown h3,.markdown h4,.markdown h5,.markdown h6{color:var(--ink);line-height:1.5;margin:28px 0 12px;font-weight:600}.markdown h1{font-size:26px}.markdown h2{font-size:21px}.markdown h3{font-size:17px}.markdown p,.markdown ul,.markdown ol{margin:14px 0}.markdown ul,.markdown ol{padding-left:24px}.markdown li{padding-left:3px;margin:4px 0}.markdown a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}.markdown code{font:12px/1.7 ui-monospace,SFMono-Regular,Consolas,monospace;background:var(--soft);padding:2px 5px;border-radius:4px}.markdown pre{padding:18px 21px;background:var(--code);border-radius:8px;overflow:auto;color:#d7e4d6;margin:20px 0}.markdown pre code,.markdown pre code.hljs{background:none;padding:0;color:inherit;overflow:visible}.markdown blockquote{margin:20px 0;padding:1px 20px;border-left:3px solid #9bb18c;background:var(--bg);color:var(--muted)}.markdown table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;margin:20px 0;font-size:12px}.markdown th,.markdown td{border:1px solid var(--line);padding:8px 13px}.markdown th{background:var(--bg)}.markdown img{max-width:100%;height:auto;border-radius:6px}.markdown hr{border:0;border-top:1px solid var(--line);margin:28px 0}.markdown input[type="checkbox"]{width:auto;accent-color:var(--accent)}.raw-content{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.9 ui-monospace,SFMono-Regular,Consolas,monospace;margin:0}.detail-bottom{margin-top:36px;padding-top:20px;border-top:1px solid var(--line);display:flex;gap:12px;justify-content:space-between;font-size:10px;color:var(--muted);overflow-wrap:anywhere}.menu{position:relative}.menu summary{list-style:none}.menu summary::-webkit-details-marker{display:none}.menu-panel{position:absolute;right:0;top:44px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);padding:6px;border-radius:9px;min-width:180px;z-index:25}.menu-panel button{display:flex;gap:10px;align-items:center;width:100%;text-align:left;font-size:12px;padding:10px;border-radius:5px}.menu-panel button:hover{background:var(--tag)}.menu-panel .icon{width:16px;height:16px}.menu-panel .danger{color:var(--danger);border-top:1px solid var(--line);border-radius:0;margin-top:4px}.editor-page{max-width:1320px;padding-top:31px}.editor-label{font-size:13px;font-weight:500}.save-state{font-size:11px;color:var(--muted)}.editor-card{background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden}.editor-title{border:0;border-radius:0;padding:27px 28px 20px;font-size:26px;font-weight:600;background:transparent}.editor-title:focus-visible{outline-offset:-3px}.editor-properties{display:grid;grid-template-columns:1fr 1fr auto;gap:15px;padding:0 28px 24px;border-bottom:1px solid var(--line)}.field-label{display:block;font-size:11px;color:var(--muted);margin-bottom:6px}.editor-properties input{font-size:12px;background:var(--bg);padding:8px 10px}.checkbox-label{display:flex;align-items:center;gap:7px;font-size:12px;padding-top:23px;color:var(--muted);white-space:nowrap}.checkbox-label input{width:14px;height:14px;accent-color:var(--accent)}.editor-bar{display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:1px solid var(--line);background:var(--bg);gap:10px}.format-tools{display:flex;gap:3px}.format-tools button{width:30px;height:29px;font:14px Georgia,serif;border-radius:4px}.format-tools button:hover{background:var(--soft)}.format-tools .icon{width:15px;height:15px}.editor-bar .btn{font-size:11px;padding:5px 9px}.editor-panes{display:grid;grid-template-columns:1fr 1fr;min-height:410px}.editor-panes.no-preview{grid-template-columns:1fr}.write-pane{display:flex;flex-direction:column;min-width:0}.pane-label{padding:17px 25px 0;font-size:9px;letter-spacing:1.5px;color:var(--muted)}#content{resize:vertical;flex:1;min-height:380px;border:0;background:transparent;border-radius:0;padding:15px 25px 26px;line-height:1.95;font:13px/1.95 ui-monospace,SFMono-Regular,Consolas,monospace}#content:focus-visible{outline-offset:-3px}.preview-pane{border-left:1px solid var(--line);min-width:0;background:var(--bg)}#preview{padding:15px 25px 26px;font-size:13px;max-height:620px;overflow:auto}.editor-bottom{border-top:1px solid var(--line);padding:12px 25px;display:flex;justify-content:space-between;color:var(--muted);font-size:10px}.editor-tip{font-size:11px;color:var(--muted);display:flex;align-items:center;gap:7px;margin-top:17px}.editor-tip .icon{width:14px;height:14px}
.auth-page{min-height:100vh;display:grid;grid-template-columns:1fr 1fr}.auth-story{background:var(--sidebar);padding:55px 12%;display:flex;flex-direction:column;justify-content:space-between;border-right:1px solid var(--line)}.auth-story .brand{padding:0}.auth-art{margin:60px auto 34px;width:200px;height:170px;position:relative;color:var(--accent)}.art-page{position:absolute;width:122px;height:155px;border:1px solid var(--accent);border-radius:5px;background:var(--surface);left:36px;top:6px;transform:rotate(-12deg);opacity:.5}.art-page.front{transform:rotate(8deg);opacity:1;left:65px;top:0;box-shadow:var(--shadow);padding:24px 18px}.art-page.front .icon{width:27px;height:27px;margin-bottom:17px}.art-line{height:1px;background:var(--line);margin:10px 0}.auth-story h1{font-size:36px;line-height:1.6;font-weight:500;letter-spacing:1px;color:var(--ink)}.auth-story p{font-size:13px;color:var(--muted);line-height:2;margin-top:17px}.auth-story-bottom{font:italic 13px Georgia,serif;color:var(--muted);margin-top:60px}.auth-form-side{display:flex;align-items:center;justify-content:center;padding:50px 30px;position:relative}.auth-form-side>.icon-btn{position:absolute;right:30px;top:25px}.auth-form{width:100%;max-width:326px}.auth-form .eyebrow{margin-bottom:15px}.auth-form h2{font-size:27px;color:var(--ink);font-weight:500;margin-bottom:10px}.auth-form>p{font-size:12px;color:var(--muted);margin-bottom:33px}.auth-form label{display:block;font-size:12px;margin-bottom:9px}.auth-form input{height:45px}.auth-form .btn{width:100%;margin-top:18px;height:44px}.auth-help{display:flex;gap:7px;font-size:10px;color:var(--muted);margin-top:20px;line-height:1.9}.auth-help .icon{width:14px;height:14px;margin-top:3px}.auth-error{color:var(--danger);font-size:12px;margin-top:10px}.toast{position:fixed;bottom:26px;left:calc(50% + 116px);transform:translateX(-50%);padding:11px 20px;border:1px solid var(--line);border-radius:9px;background:var(--surface);box-shadow:var(--shadow);font-size:12px;z-index:100;max-width:min(90vw,500px)}.toast.error{color:var(--danger)}dialog{background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:13px;padding:28px;width:390px;max-width:calc(100vw - 36px);box-shadow:var(--shadow)}dialog::backdrop{background:#152b2366;backdrop-filter:blur(3px)}dialog h2{font-size:19px;color:var(--ink);font-weight:500}dialog p{font-size:13px;color:var(--muted);margin:13px 0 25px;line-height:1.9}dialog .actions{justify-content:flex-end}.scrim{display:none}
.page-heading>div{min-width:0;flex:1}.page-heading h1,.page-heading p{overflow-wrap:anywhere}.list-tools-left{min-width:0;flex-wrap:wrap}.detail-toolbar{flex-wrap:wrap}.detail-toolbar .actions{margin-left:auto}.editor-bar{flex-wrap:wrap}.editor-properties>label{min-width:0}
body.immersive .sidebar,body.immersive .topbar,body.immersive .scrim,body.immersive .detail-toolbar,body.immersive .detail-tabs,body.immersive .detail-bottom,body.immersive .page-footer,body.immersive .skip-link{display:none!important}body.immersive{overflow-x:hidden}body.immersive .workspace{margin-left:0}body.immersive .detail-page{max-width:820px;margin:0 auto;padding:clamp(40px,8vh,92px) 26px 96px}body.immersive .detail-paper{background:transparent;border:0;box-shadow:none;padding:0;min-height:0}body.immersive .detail-header{margin-bottom:34px;padding-bottom:26px}body.immersive .detail-header h1{font-size:clamp(26px,3vw,34px);line-height:1.4}body.immersive .markdown{font-size:17px;line-height:2}body.immersive .markdown h1{font-size:30px}body.immersive .markdown h2{font-size:24px}body.immersive .markdown h3{font-size:19px}body.immersive .raw-content{font-size:14px;line-height:1.95}body.immersive .html-note-frame{min-height:80vh}body.immersive .page{animation:none}.btn.immersive-exit{position:fixed;top:16px;right:16px;z-index:60;background:var(--surface);box-shadow:var(--shadow)}@media(max-width:760px){body.immersive .detail-page{padding:58px 18px 80px}body.immersive .markdown{font-size:16px}body.immersive .markdown h1{font-size:26px}body.immersive .markdown h2{font-size:21px}}@keyframes arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes pulse{to{background-position:-200% 0}}
@media(min-width:1600px){.page{padding-top:64px}.note-row{padding-top:27px;padding-bottom:27px}}
@media(max-width:1100px){.sidebar{width:205px;padding-left:12px;padding-right:12px}.workspace{margin-left:205px}.topbar{padding:0 28px}.page{padding:34px 30px 24px}.toast{left:calc(50% + 102px)}.detail-paper{padding:34px}.heading-note{display:none}.brand-name{font-size:22px}.editor-properties{padding-left:23px;padding-right:23px}}
@media(max-width:760px){.sidebar{transform:translateX(-100%);width:246px;transition:transform .2s}.sidebar.open{transform:translateX(0)}.sidebar-close{display:inline-flex;position:absolute;right:10px;top:9px}.scrim.visible{display:block;position:fixed;inset:0;background:#13241b66;z-index:35}.workspace{margin-left:0}.topbar{height:64px;padding:0 18px;gap:12px}.mobile-menu{display:inline-flex}.breadcrumb{display:none}.search{width:auto;flex:1}.search kbd{display:none}.search input{padding-right:12px}.page{padding:27px 20px 20px}.page-heading{margin:8px 0 24px}.page-heading h1{font-size:26px}.page-heading p{font-size:12px}.page-heading .btn{padding:9px 11px;font-size:12px}.page-heading .btn .icon{width:16px}.note-row{padding:19px 17px;gap:13px}.note-glyph{width:32px;height:37px}.note-title{font-size:14px}.excerpt{font-size:11px}.note-meta{gap:4px;flex-wrap:wrap}.note-meta .date{font-size:9px}.note-meta .tag{max-width:88px;padding:2px 5px;font-size:9px}.row-arrow{display:none}.pin-mark span{display:none}.page-footer{margin-top:30px}.toast{left:50%;bottom:18px}.detail-paper{padding:25px 22px}.detail-header h1{font-size:25px}.detail-toolbar{margin-bottom:19px}.actions{gap:6px}.actions .btn{padding:8px 11px;font-size:12px}.detail-bottom{flex-direction:column;gap:5px}.editor-properties{grid-template-columns:1fr 1fr;gap:12px;padding:0 20px 19px}.checkbox-label{grid-column:span 2;padding:0}.editor-title{padding:22px 20px 19px;font-size:23px}.editor-panes{grid-template-columns:1fr}.preview-pane{border-left:0;border-top:1px solid var(--line)}#content{min-height:320px}.save-state{display:none}.editor-bar{padding:10px 13px}.editor-bottom{padding:12px 17px}.auth-page{grid-template-columns:1fr}.auth-story{padding:32px 30px;border-right:0;border-bottom:1px solid var(--line)}.auth-story h1{font-size:25px;margin-top:32px}.auth-story h1 br{display:none}.auth-story p,.auth-art,.auth-story-bottom{display:none}.auth-form-side{padding:45px 30px}.auth-form-side>.icon-btn{top:12px;right:15px}.auth-form h2{font-size:24px}.list-tools-left{flex-wrap:wrap}.pagination-controls{gap:8px}.pagination{font-size:10px}.pagination .btn{padding:5px 7px}.detail-tabs{gap:16px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style>
</head>
<body>
<a class="skip-link" href="#main">跳到主要内容</a>
<section id="auth" class="auth-page" hidden>
  <div class="auth-story">
    <div class="brand"><span class="brand-mark" data-icon="leaf"></span><div><div class="brand-name">Notebook<span style="color:#91a781">.</span></div><div class="brand-sub">私人笔记空间</div></div></div>
    <div><div class="auth-art" aria-hidden="true"><div class="art-page"></div><div class="art-page front"><span data-icon="leaf"></span><div class="art-line"></div><div class="art-line"></div><div class="art-line" style="width:60%"></div></div></div><h1>给思绪一页留白，<br>让灵感慢慢生长。</h1><p>记录、整理，然后在需要的时候重新发现。<br>这是只属于你的安静角落。</p></div>
    <div class="auth-story-bottom">A quiet place for your thoughts.</div>
  </div>
  <div class="auth-form-side"><button class="icon-btn" data-action="theme" aria-label="切换主题" title="切换主题"><span data-icon="sun"></span></button>
    <form id="auth-form" class="auth-form"><div class="eyebrow">YOUR PERSONAL NOTEBOOK</div><h2>欢迎回到你的笔记本</h2><p>输入访问令牌，打开你的私人空间。</p><label for="token">访问令牌</label><input id="token" type="password" placeholder="输入 API Token" autocomplete="current-password" required aria-describedby="auth-help auth-error" /><div id="auth-error" class="auth-error" role="alert"></div><button id="login-btn" class="btn primary" type="submit">打开笔记本 <span data-icon="arrowRight"></span></button><div id="auth-help" class="auth-help"><span data-icon="lock"></span><span>令牌保存在此浏览器，仅用于向当前笔记服务验证身份。请勿在公共设备上保存令牌。</span></div></form>
  </div>
</section>
<div id="app" hidden>
  <div id="scrim" class="scrim" data-action="closeSidebar"></div>
  <aside id="sidebar" class="sidebar" aria-label="笔记导航">
    <button class="icon-btn sidebar-close" data-action="closeSidebar" aria-label="关闭导航"><span data-icon="close"></span></button>
    <a class="brand" href="/" data-route><span class="brand-mark" data-icon="leaf"></span><div><div class="brand-name">Notebook<span style="color:#91a781">.</span></div><div class="brand-sub">私人笔记空间</div></div></a>
    <a href="/notes/new" data-route class="btn primary sidebar-new"><span data-icon="plus"></span> 写一篇笔记</a>
    <nav aria-label="笔记分类"><div class="nav-heading">我的空间</div><a href="/" data-route id="nav-all" class="nav-link"><span data-icon="notebook"></span>全部笔记<span id="all-count" class="count"></span></a><a href="/?pinned=1" data-route id="nav-pinned" class="nav-link"><span data-icon="pin"></span>置顶笔记</a></nav>
    <section class="tag-nav"><div class="nav-heading">标签 <span data-icon="tag"></span></div><nav id="tag-list" class="tag-list" aria-label="按标签筛选"></nav></section>
    <div class="sidebar-footer"><div class="private-label"><span data-icon="shield"></span>私有空间 · 仅自己可见</div><div class="profile"><div class="avatar">N</div><span class="profile-name">我的笔记本</span><button class="icon-btn" data-action="logout" aria-label="退出登录" title="退出登录"><span data-icon="logout"></span></button></div></div>
  </aside>
  <div class="workspace"><header class="topbar"><button id="menu-toggle" class="icon-btn mobile-menu" data-action="sidebar" aria-label="打开导航" aria-controls="sidebar" aria-expanded="false"><span data-icon="menu"></span></button><nav class="breadcrumb" aria-label="面包屑"><span data-icon="notebook"></span><a href="/" data-route>我的空间</a><span>/</span><span id="breadcrumb" class="current">全部笔记</span></nav><form id="search-form" class="search" role="search"><span data-icon="search"></span><input id="q" type="search" aria-label="搜索笔记" placeholder="搜索笔记中的灵感…" autocomplete="off" /><kbd>⌘ K</kbd></form><button class="icon-btn" data-action="theme" aria-label="切换主题" title="切换主题"><span data-icon="sun"></span></button></header><main id="main" tabindex="-1"></main></div>
</div>
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
<dialog id="confirm-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-message"><form method="dialog"><h2 id="dialog-title"></h2><p id="dialog-message"></p><div class="actions"><button value="cancel" class="btn" autofocus>取消</button><button id="dialog-confirm" value="confirm" class="btn primary">确认</button></div></form></dialog>
<script>
(function () {
  const $ = (s) => document.querySelector(s);
  const icons = {
    leaf:'<path d="M19 4c-7-1-13 1-13 7a6 6 0 0 0 6 6c6 0 8-6 7-13Z"/><path d="m4 20 10-10M9 15v-4m0 4h4"/>',
    notebook:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4m6-10h3m-3 4h3"/>',
    file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h8m-8 4h6"/>',
    pin:'<path d="m9 3 9 3-3 4 1 5-5-1-4 3-2-2 3-4V6Zm0 0 0 0M9 15l-6 6"/>',
    tag:'<path d="M20 13 11 22 2 13V4h9l9 9Z" transform="translate(1 -2)"/><circle cx="7" cy="7" r="1"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    arrowRight:'<path d="M4 12h16m-6-6 6 6-6 6"/>', arrowLeft:'<path d="M20 12H4m6-6-6 6 6 6"/>',
    chevronRight:'<path d="m9 5 7 7-7 7"/>', chevronLeft:'<path d="m15 5-7 7 7 7"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    shield:'<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6Zm-4 9 3 3 5-6"/>',
    logout:'<path d="M9 4H4v16h5m0-8h12m-4-4 4 4-4 4"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>', sort:'<path d="M4 6h16M4 12h11M4 18h6"/>',
    edit:'<path d="m14 5 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14Zm0 0 0 0"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    link:'<path d="m10 14 4-4m-6 2-3 3a3 3 0 0 0 4 4l3-3m0-8 3-3a3 3 0 0 1 4 4l-3 3"/>',
    refresh:'<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 14-2l1 6M4 12l1 6a8 8 0 0 0 14-2"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    collapse:'<path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5"/>'
  };
  const icon = (name) => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (icons[name] || icons.file) + '</svg>';
  document.querySelectorAll('[data-icon]').forEach((el) => el.outerHTML = el.classList.contains('brand-mark') ? '<span class="brand-mark">' + icon(el.dataset.icon) + '</span>' : icon(el.dataset.icon));
  const state = { token:localStorage.getItem('nb_token') || '', tags:[], note:null, lastList:'/', listScroll:0, route:0, previewTimer:null, dirty:false, saving:false, livePreview:true, historyIndex:0, reverting:false, rotatingKeys:new Set(), keyUpdates:new Map(), keyRevision:0, immersive:false };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const noteUrl = (id) => '/notes/' + encodeURIComponent(id);
  const date = (ts, full = false) => new Date(ts).toLocaleString('zh-CN', full ? {year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'} : {month:'2-digit',day:'2-digit'});
  const pageSize = 12;
  let toastTimer;
  function toast(message, error = false) { $('#toast').textContent = message; $('#toast').classList.toggle('error', error); $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').hidden = true, error ? 6500 : 3500); }
  function applyTheme(theme) { document.documentElement.dataset.theme = theme; localStorage.setItem('nb_theme', theme); }
  applyTheme(localStorage.getItem('nb_theme') === 'dark' ? 'dark' : 'light');
  function highlightIn(root) {
    const hljs = window.hljs;
    if (!hljs || !root || !root.querySelectorAll) return;
    root.querySelectorAll('pre code:not([data-highlighted])').forEach((el) => { hljs.highlightElement(el); });
  }
  const SAFE_TAGS = ['p','div','span','b','strong','i','em','u','s','del','mark','sub','sup','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','table','thead','tbody','tr','th','td','a','img','details','summary','hr','br','figure','figcaption','kbd','samp','var','cite','abbr','small','q','dl','dt','dd'];
  const SAFE_ATTR = ['href','src','alt','title','class','width','height','colspan','rowspan','start','type','style'];
  const DOMPURIFY_CONFIG = { ALLOWED_TAGS: SAFE_TAGS, ALLOWED_ATTR: SAFE_ATTR };
  // 内联样式放行，但挡掉能触发外部请求、加载脚本或劫持布局的危险声明
  const UNSAFE_STYLE = /url\s*\(|expression\s*\(|@\s*import|-moz-binding|behavior\s*:|position\s*:|z-index\s*:|inset\s*:/i;
  let styleHookReady = false;
  function ensureStyleHook() {
    if(styleHookReady || !window.DOMPurify || typeof window.DOMPurify.addHook !== 'function') return;
    window.DOMPurify.addHook('afterSanitizeAttributes',(node) => {
      if(!node || typeof node.getAttribute !== 'function') return;
      const style = node.getAttribute('style');
      if(style && UNSAFE_STYLE.test(style)) node.removeAttribute('style');
    });
    styleHookReady = true;
  }
  async function api(path, opts = {}) {
    const token = state.token;
    const res = await fetch(path, {...opts, headers:{'Content-Type':'application/json', Authorization:'Bearer ' + token}});
    if (token !== state.token) throw new Error('会话已变更，请重新操作');
    if (res.status === 401) { showAuth(); throw new Error('访问令牌无效，请重新输入'); }
    if (!res.ok) { const data = await res.json().catch(() => ({})); const e = new Error(data.message || '请求失败，请稍后重试'); e.status = res.status; throw e; }
    return res.status === 204 ? null : res.json();
  }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('visible'); $('#menu-toggle').setAttribute('aria-expanded','false'); }
  function showAuth() {
    state.route++; clearTimeout(state.previewTimer); state.token = ''; state.note = null; state.tags = []; state.dirty = false; state.keyUpdates.clear();
    localStorage.removeItem('nb_token'); $('#app').hidden = true; $('#auth').hidden = false; $('#main').replaceChildren(); $('#tag-list').replaceChildren(); $('#all-count').textContent = ''; $('#q').value = ''; $('#token').value = ''; closeSidebar(); document.title = 'Notebook · 私人笔记空间';
  }
  function showApp() { $('#auth').hidden = true; $('#app').hidden = false; $('#auth-error').textContent = ''; }
  function confirmAction(title, message, label = '确认', danger = false) {
    const dialog = $('#confirm-dialog');
    if (dialog.open) return Promise.resolve(false);
    $('#dialog-title').textContent = title; $('#dialog-message').textContent = message; $('#dialog-confirm').textContent = label; $('#dialog-confirm').className = 'btn ' + (danger ? 'danger' : 'primary');
    dialog.returnValue = ''; dialog.showModal();
    return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once:true}));
  }
  async function canLeave() { return !state.saving && (!state.dirty || await confirmAction('离开编辑？','还有未保存的内容，离开后这些修改将丢失。','放弃修改',true)); }
  async function navigate(url, options = {}) {
    if (!options.saved && !await canLeave()) return;
    if (location.pathname === '/') state.listScroll = window.scrollY;
    if (url !== state.lastList && url.startsWith('/?')) state.listScroll = 0;
    state.dirty = false; state.historyIndex++;
    history.pushState({index:state.historyIndex}, '', url);
    await renderRoute(options.restore);
  }
  function listUrl(changes = {}, reset = true) {
    const p = new URLSearchParams(new URL(state.lastList, location.origin).search);
    if (reset) p.delete('page');
    for (const [key,value] of Object.entries(changes)) value ? p.set(key,String(value)) : p.delete(key);
    return '/' + (p.size ? '?' + p.toString() : '');
  }
  function renderTags() {
    const params = new URLSearchParams(location.search);
    const active = location.pathname === '/' ? params.get('tag') : null;
    $('#nav-all').classList.toggle('active',location.pathname === '/' && !active && params.get('pinned') !== '1');
    $('#nav-pinned').classList.toggle('active',location.pathname === '/' && params.get('pinned') === '1');
    $('#nav-all').setAttribute('aria-current', $('#nav-all').classList.contains('active') ? 'page' : 'false');
    $('#nav-pinned').setAttribute('aria-current', $('#nav-pinned').classList.contains('active') ? 'page' : 'false');
    $('#tag-list').innerHTML = state.tags.length ? state.tags.map((t) => '<a data-route class="nav-link' + (active === t.name ? ' active' : '') + '" href="/?tag=' + esc(encodeURIComponent(t.name)) + '"' + (active === t.name ? ' aria-current="page"' : '') + '><span class="tag-dot"></span><span class="tag-name">' + esc(t.name) + '</span><span class="count">' + t.count + '</span></a>').join('') : '<p class="small muted" style="padding:8px 14px">用标签整理你的灵感</p>';
  }
  async function loadTags() { const token = state.token; const data = await api('/api/tags'); if (token !== state.token) return; state.tags = data.tags; renderTags(); }
  function footer() { return '<footer class="page-footer">' + icon('leaf') + '<span>让每一个想法，都有迹可循。</span></footer>'; }
  function emptyView(title, message, action, symbol = 'notebook') { return '<div class="empty"><div class="empty-symbol">' + icon(symbol) + '</div><h2>' + esc(title) + '</h2><p>' + esc(message) + '</p>' + action + '</div>'; }
  function renderLoading() { $('#main').innerHTML = '<div class="page" role="status" aria-label="正在加载"><div class="loading-lines"></div><div class="loading-lines"></div><div class="loading-lines"></div></div>'; }
  function plainExcerpt(text) { return text.replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/^[\s#>*~-]+/gm,'').replace(/\x60+/g,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim(); }
  async function renderList(version, restore) {
    const p = new URLSearchParams(location.search);
    const q = p.get('q') || ''; const tag = p.get('tag') || ''; const pinned = p.get('pinned') === '1';
    const page = Math.max(1, parseInt(p.get('page') || '1',10) || 1);
    const order = p.get('order') === 'created' ? 'created' : 'updated';
    state.lastList = location.pathname + location.search;
    $('#q').value = q;
    const title = q ? '搜索结果' : tag ? tag : pinned ? '置顶笔记' : '全部笔记';
    $('#breadcrumb').textContent = title; document.title = title + ' · Notebook';
    const query = new URLSearchParams({view:'summary',limit:String(pageSize),offset:String((page-1)*pageSize),order});
    if(q) query.set('q',q); if(tag) query.set('tag',tag); if(pinned) query.set('pinned','1');
    const data = await api('/api/notes?' + query);
    if(version !== state.route) return;
    const pages = Math.max(1, Math.ceil(data.total/pageSize));
    if(page > pages) { history.replaceState({index:state.historyIndex},'',listUrl({page:pages},false)); return renderRoute(); }
    if(!q && !tag && !pinned) $('#all-count').textContent = data.total;
    const subtitle = q ? '在标题与正文中查找「' + q + '」' : tag ? '将相关的想法，收在同一个地方。' : pinned ? '重要的想法，始终触手可及。' : '零散的灵感，值得被好好收藏。';
    const chips = (tag ? '<a data-route class="filter-chip" href="' + esc(listUrl({tag:''})) + '"><span># ' + esc(tag) + '</span>' + icon('close') + '</a>' : '') + (q ? '<a data-route class="filter-chip" href="' + esc(listUrl({q:''})) + '"><span>' + esc(q) + '</span>' + icon('close') + '</a>' : '');
    let rows = data.notes.map((n) => '<a class="note-row" data-route href="' + noteUrl(n.id) + '"><span class="note-glyph' + (n.pinned ? ' pinned' : '') + '">' + icon('file') + '</span><div class="note-body"><div class="note-title-line"><h2 class="note-title">' + esc(n.title || '无标题笔记') + '</h2>' + (n.pinned ? '<span class="pin-mark">' + icon('pin') + '<span>置顶</span></span>' : '') + '</div><p class="excerpt">' + esc(plainExcerpt(n.excerpt) || '这篇笔记还没有正文') + '</p><div class="note-meta">' + n.tags.slice(0,3).map((t) => '<span class="tag">' + esc(t) + '</span>').join('') + (n.tags.length > 3 ? '<span class="tag">+' + (n.tags.length - 3) + '</span>' : '') + '<span class="date" title="' + esc(date(order === 'created' ? n.createdAt : n.updatedAt,true)) + '">' + (order === 'created' ? '创建于 ' : '更新于 ') + esc(date(order === 'created' ? n.createdAt : n.updatedAt)) + '</span></div></div>' + icon('chevronRight').replace('class="icon"','class="icon row-arrow"') + '</a>').join('');
    if(!rows) rows = emptyView(q || tag || pinned ? '没有找到相关笔记' : '从一个小小的想法开始', q || tag || pinned ? '试试其他关键词，或返回全部笔记。' : '写下第一篇笔记，让灵感有一个落脚的地方。', q || tag || pinned ? '<a href="/" data-route class="btn">查看全部笔记</a>' : '<a href="/notes/new" data-route class="btn primary">' + icon('plus') + '写第一篇笔记</a>', q ? 'search' : 'notebook');
    $('#main').innerHTML = '<div class="page"><div class="eyebrow">COLLECT YOUR THOUGHTS</div><section class="page-heading"><div><h1>' + esc(title) + '</h1><p>' + esc(subtitle) + '</p></div><a href="/notes/new" data-route class="btn primary">' + icon('plus') + '新建笔记</a></section><div class="list-tools"><div class="list-tools-left"><span>笔记</span><span class="total-badge">' + data.total + '</span>' + chips + '</div><label class="select-wrap">' + icon('sort') + '<select id="sort" aria-label="笔记排序"><option value="updated"' + (order === 'updated' ? ' selected' : '') + '>最近更新</option><option value="created"' + (order === 'created' ? ' selected' : '') + '>最近创建</option></select></label></div><section class="note-list" aria-label="笔记列表">' + rows + '</section><nav class="pagination" aria-label="分页"><span>' + (data.total ? '显示 ' + ((page-1)*pageSize+1) + '–' + ((page-1)*pageSize+data.notes.length) + ' 篇，共 ' + data.total + ' 篇' : '共 0 篇笔记') + '</span><div class="pagination-controls"><button class="btn" data-action="prevPage" ' + (page === 1 ? 'disabled' : '') + ' aria-label="上一页">' + icon('chevronLeft') + '</button><span>' + page + ' / ' + pages + '</span><button class="btn" data-action="nextPage" ' + (!data.hasMore ? 'disabled' : '') + ' aria-label="下一页">' + icon('chevronRight') + '</button></div></nav>' + footer() + '</div>';
    renderTags(); if(restore) window.scrollTo(0,state.listScroll);
  }
  function detailView(n) {
    $('#breadcrumb').textContent = n.title || '笔记详情'; document.title = (n.title || '无标题笔记') + ' · Notebook';
    $('#main').innerHTML = '<div class="page detail-page"><div class="detail-toolbar"><a class="back-link" data-route data-restore href="' + esc(state.lastList) + '">' + icon('arrowLeft') + '返回列表</a><div class="actions"><button class="btn subtle" data-action="immersive" aria-pressed="false" title="沉浸式阅读">' + icon('expand') + '<span class="immersive-label">沉浸式阅读</span></button><button class="btn subtle" data-action="copy">' + icon('copy') + '复制</button><a data-route href="' + noteUrl(n.id) + '/edit" class="btn primary">' + icon('edit') + '编辑笔记</a><details class="menu"><summary class="icon-btn" aria-label="更多操作" title="更多操作">' + icon('more') + '</summary><div class="menu-panel"><button data-action="pin">' + icon('pin') + (n.pinned ? '取消置顶' : '置顶笔记') + '</button><button data-action="share">' + icon('link') + '复制只读文本地址</button><button data-action="refreshKey">' + icon('refresh') + '刷新只读密钥</button><button data-action="shareWrite">' + icon('edit') + '复制读写地址</button><button data-action="refreshWriteKey">' + icon('refresh') + '刷新读写密钥</button><button class="danger" data-action="delete">' + icon('trash') + '删除笔记</button></div></details></div></div><article class="detail-paper"><header class="detail-header"><div class="eyebrow">' + icon(n.pinned ? 'pin' : 'file') + (n.pinned ? 'PINNED NOTE · 置顶笔记' : 'A PAGE OF THOUGHTS') + '</div><h1>' + esc(n.title || '无标题笔记') + '</h1><div class="detail-meta"><span>创建于 ' + esc(date(n.createdAt,true)) + '</span><span>更新于 ' + esc(date(n.updatedAt,true)) + '</span>' + (n.alias ? '<span>@' + esc(n.alias) + '</span>' : '') + '</div>' + (n.tags.length ? '<div class="detail-tags">' + n.tags.map((t) => '<a data-route class="tag" href="/?tag=' + esc(encodeURIComponent(t)) + '"># ' + esc(t) + '</a>').join('') + '</div>' : '') + '</header><div class="detail-tabs" role="group" aria-label="阅读模式"><button class="tab active" data-action="rendered" aria-pressed="true">阅读</button><button class="tab" data-action="raw" aria-pressed="false">原文</button><span class="reading-time">' + n.content.length.toLocaleString('zh-CN') + ' 字符</span></div><div id="note-content" class="markdown"></div><footer class="detail-bottom"><span>' + (n.source ? '来源 · ' + esc(n.source) : '记录于我的私人笔记本') + '</span><span>每一次记录，都是一次积累。</span></footer></article>' + footer() + '</div>';
    showContent(false);
  }
  function noteLang(title) {
    const m = /\.([A-Za-z0-9_+-]+)$/.exec(String(title || ''));
    if (!m) return '';
    const lang = m[1].toLowerCase();
    return (lang === 'md' || lang === 'markdown') ? '' : lang;
  }
  function codeBlockHtml(text, lang) {
    const code = document.createElement('code');
    code.className = 'language-' + lang;
    code.textContent = text || '';
    const pre = document.createElement('pre');
    pre.appendChild(code);
    return pre.outerHTML;
  }
  function renderHtmlFrame(box, html) {
    const frame = document.createElement('iframe');
    frame.className = 'html-note-frame';
    frame.setAttribute('title', 'HTML 笔记预览');
    frame.style.cssText = 'width:100%;border:0;display:block;min-height:60vh;background:transparent';
    frame.srcdoc = html || '';
    frame.addEventListener('load', () => {
      try {
        const doc = frame.contentDocument;
        const height = doc && doc.documentElement ? doc.documentElement.scrollHeight : 0;
        if(height > 0) frame.style.height = height + 'px';
      } catch (e) { /* 读取内容高度失败时保留 min-height:60vh 兜底 */ }
    });
    box.replaceChildren(frame);
  }
  function isHtmlNote(note) {
    const lang = noteLang(note && note.title);
    return lang === 'html' || lang === 'htm';
  }
  function openHtmlOriginal() {
    const note = state.note; if(!note) return;
    const blob = new Blob([note.content || ''],{type:'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const win = window.open(url,'_blank');
    if(!win) { URL.revokeObjectURL(url); toast('新标签页被浏览器拦截，请允许弹出窗口后重试',true); return; }
    try { win.opener = null; } catch (e) { /* 忽略跨窗口属性写入失败 */ }
    setTimeout(() => URL.revokeObjectURL(url),60000);
  }
  function immersiveExitButton() {
    let button = document.querySelector('.immersive-exit');
    if(!button) {
      button = document.createElement('button');
      button.className = 'btn subtle immersive-exit';
      button.dataset.action = 'immersive';
      button.setAttribute('aria-label','退出沉浸式阅读');
      button.innerHTML = icon('collapse') + '<span>退出沉浸式</span>';
      document.body.appendChild(button);
    }
    return button;
  }
  function setImmersive(on) {
    state.immersive = !!on;
    document.body.classList.toggle('immersive',state.immersive);
    const button = document.querySelector('.detail-toolbar [data-action="immersive"]');
    if(button) {
      button.setAttribute('aria-pressed',String(state.immersive));
      const label = button.querySelector('.immersive-label');
      if(label) label.textContent = state.immersive ? '退出沉浸式' : '沉浸式阅读';
    }
    if(state.immersive) { window.scrollTo(0,0); immersiveExitButton().focus({preventScroll:true}); }
    else { const exitButton = document.querySelector('.immersive-exit'); if(exitButton) exitButton.remove(); if(button) button.focus({preventScroll:true}); }
  }
  function toggleImmersive() {
    if(!state.note) return;
    if(isHtmlNote(state.note)) { openHtmlOriginal(); return; }
    setImmersive(!state.immersive);
  }
  let previewMarkdown;
  // 浏览器端唯一的 Markdown 渲染入口：marked 解析 + DOMPurify 白名单，并补齐外链/图片属性
  function markdownFragment(value) {
    if(!window.marked || !window.DOMPurify) return null;
    ensureStyleHook();
    if(!previewMarkdown) previewMarkdown = new window.marked.Marked({gfm:true,breaks:true,renderer:{html:({text}) => text}});
    const fragment = window.DOMPurify.sanitize(previewMarkdown.parse(value,{async:false}),{...DOMPURIFY_CONFIG,RETURN_DOM_FRAGMENT:true});
    fragment.querySelectorAll('a').forEach((el) => { el.target = '_blank'; el.rel = 'noopener noreferrer nofollow'; });
    fragment.querySelectorAll('img').forEach((el) => { el.loading = 'lazy'; el.referrerPolicy = 'no-referrer'; });
    return fragment;
  }
  function showContent(raw) {
    const box = $('#note-content'); if(!box || !state.note) return;
    box.className = raw ? 'raw-content' : 'markdown';
    if(raw) box.textContent = state.note.content || '这篇笔记还没有正文。';
    else {
      const lang = noteLang(state.note.title);
      if(lang === 'html' || lang === 'htm') { renderHtmlFrame(box, state.note.content); }
      else if(lang) { box.innerHTML = codeBlockHtml(state.note.content, lang); highlightIn(box); }
      else {
        const text = state.note.content || '';
        const fragment = text.trim() ? markdownFragment(text) : null;
        if(fragment) { box.replaceChildren(fragment); highlightIn(box); }
        else { box.textContent = text || '这篇笔记还没有正文，点击「编辑笔记」开始书写。'; }
      }
    }
    document.querySelectorAll('.detail-tabs .tab').forEach((button) => { const active = (button.dataset.action === 'raw') === raw; button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active)); });
  }
  function editorView(n) {
    $('#breadcrumb').textContent = n ? '编辑笔记' : '新建笔记'; document.title = $('#breadcrumb').textContent + ' · Notebook';
    state.livePreview = true; state.dirty = false;
    $('#main').innerHTML = '<div class="page editor-page"><div class="detail-toolbar"><a data-route class="back-link" href="' + esc(n ? noteUrl(n.id) : state.lastList) + '">' + icon('arrowLeft') + (n ? '返回笔记' : '返回列表') + '</a><div class="actions"><span id="save-state" class="save-state">修改后记得保存</span><button id="save-note" class="btn primary" data-action="save">' + icon('check') + '保存笔记</button></div></div><section class="editor-card" aria-label="笔记编辑器"><input id="title" class="editor-title" placeholder="给这个想法起个名字…" aria-label="笔记标题" maxlength="512" /><div class="editor-properties"><label><span class="field-label">标签</span><input id="tags" placeholder="用逗号分隔，如：生活, 灵感" /></label><label><span class="field-label">别名</span><input id="alias" placeholder="可选，用于快速访问" maxlength="64" /></label><label class="checkbox-label"><input id="pinned" type="checkbox" />置顶这篇笔记</label></div><div class="editor-bar"><div class="format-tools" role="group" aria-label="Markdown 格式"><button type="button" data-format="heading" title="插入标题" aria-label="插入标题">H</button><button type="button" data-format="bold" title="插入粗体" aria-label="插入粗体"><b>B</b></button><button type="button" data-format="italic" title="插入斜体" aria-label="插入斜体"><i>I</i></button><button type="button" data-format="list" title="插入列表" aria-label="插入列表">' + icon('list') + '</button><button type="button" data-format="code" title="插入代码块" aria-label="插入代码块">' + icon('code') + '</button><button type="button" data-format="link" title="插入链接" aria-label="插入链接">' + icon('link') + '</button></div><button id="preview-toggle" class="btn subtle" data-action="preview" aria-pressed="true">' + icon('eye') + '实时预览</button></div><div id="editor-panes" class="editor-panes"><div class="write-pane"><div class="pane-label">MARKDOWN</div><textarea id="content" aria-label="笔记正文" placeholder="从这里开始，写下你的想法…&#10;&#10;支持 Markdown 标题、列表、代码块与表格。" spellcheck="false"></textarea></div><section id="preview-pane" class="preview-pane" aria-label="实时预览"><div class="pane-label">PREVIEW</div><div id="preview" class="markdown"></div></section></div><footer class="editor-bottom"><span id="char-count">0 字符</span><span>Markdown · Ctrl / ⌘ + S 保存</span></footer></section><p class="editor-tip">' + icon('lock') + '笔记仅你可见。标题留空时，新笔记会自动使用正文首行。</p></div>';
    $('#title').value = n ? n.title : ''; $('#content').value = n ? n.content : ''; $('#tags').value = n ? n.tags.join(', ') : ''; $('#alias').value = n ? n.alias || '' : ''; $('#pinned').checked = !!(n && n.pinned);
    updateCount(); renderPreview(); if(!n) $('#title').focus({preventScroll:true});
  }
  function updateCount() { if($('#char-count')) $('#char-count').textContent = $('#content').value.length.toLocaleString('zh-CN') + ' 字符'; }
  function editorChanged() { state.dirty = true; $('#save-state').textContent = '有未保存的修改'; updateCount(); clearTimeout(state.previewTimer); if(state.livePreview) state.previewTimer = setTimeout(renderPreview,120); }
  function renderPreview() {
    const box = $('#preview'); if(!box || !state.livePreview) return;
    const value = $('#content').value;
    if(!value.trim()) { box.innerHTML = '<p class="muted small">你的文字，将在这里慢慢成形。</p>'; return; }
    if(new TextEncoder().encode(value).length > 100000) { box.textContent = '正文超过 100,000 字节，请缩短后预览和保存。'; return; }
    if(!window.marked || !window.DOMPurify) { box.textContent = '本地预览组件尚未加载，请联网刷新；仍可编辑和保存笔记。'; return; }
    try {
      const lang = noteLang($('#title').value);
      if(lang) { box.innerHTML = codeBlockHtml(value, lang); highlightIn(box); return; }
      const fragment = markdownFragment(value);
      box.replaceChildren(fragment); highlightIn(box);
    } catch(e) { box.textContent = '预览失败：' + e.message; }
  }
  async function saveNote() {
    if(state.saving || !$('#content')) return;
    const body = {title:$('#title').value.trim(),content:$('#content').value,tags:$('#tags').value,alias:$('#alias').value.trim(),pinned:$('#pinned').checked};
    if(!body.title && !body.content.trim()) { toast('请写下标题或正文后再保存',true); $('#title').focus(); return; }
    if(new TextEncoder().encode(body.content).length > 100000) { toast('正文超过 100,000 字节，请缩短后保存',true); return; }
    const id = state.note && state.note.id; const button = $('#save-note');
    state.saving = true; button.disabled = true; button.textContent = '保存中…';
    const fields = document.querySelectorAll('.editor-card input,.editor-card textarea,.editor-card button'); fields.forEach((el) => el.disabled = true);
    try {
      const data = await api(id ? '/api/notes/' + encodeURIComponent(id) : '/api/notes',{method:id ? 'PATCH' : 'POST',body:JSON.stringify(body)});
      if(!id && $('#all-count').textContent) $('#all-count').textContent = String(Number($('#all-count').textContent) + 1);
      state.dirty = false; await navigate(noteUrl(data.note.id),{saved:true}); toast('笔记已保存'); loadTags().catch((e) => toast(e.message,true));
    }
    finally { state.saving = false; button.disabled = false; button.innerHTML = icon('check') + '保存笔记'; fields.forEach((el) => el.disabled = false); }
  }
  async function renderRoute(restore = false) {
    const version = ++state.route; clearTimeout(state.previewTimer); state.note = null; if(state.immersive) setImmersive(false); closeSidebar();
    if(!state.token) { showAuth(); return; }
    showApp(); renderTags(); renderLoading(); window.scrollTo(0,0);
    try {
      if(location.pathname === '/') await renderList(version,restore);
      else if(location.pathname === '/notes/new') editorView(null);
      else {
        const match = location.pathname.match(/^\/notes\/([^/]+)(\/edit)?$/);
        if(!match) throw Object.assign(new Error('这个页面不存在'),{status:404});
        const keyRevision = state.keyRevision;
        const data = await api('/api/notes/' + encodeURIComponent(decodeURIComponent(match[1])));
        if(version !== state.route) return;
        const keyUpdate = state.keyUpdates.get(data.note.id);
        if(keyUpdate && keyUpdate.revision > keyRevision) {
          if(keyUpdate.readKey) data.note.readKey = keyUpdate.readKey;
          if(keyUpdate.writeKey) data.note.writeKey = keyUpdate.writeKey;
        }
        state.note = data.note;
        if(match[2]) editorView(data.note); else detailView(data.note);
      }
    } catch(e) {
      if(version !== state.route) { if(!state.token) $('#auth-error').textContent = e.message; return; }
      $('#breadcrumb').textContent = '暂时无法显示';
      $('#main').innerHTML = '<div class="page">' + emptyView(e.status === 404 ? '这篇笔记不在这里' : '暂时无法加载',e.status === 404 ? '它可能已被删除，或链接地址不正确。' : e.message,'<a href="/" data-route class="btn">返回全部笔记</a> ' + (e.status !== 404 ? '<button class="btn primary" data-action="retry">重新加载</button>' : ''),'file') + '</div>';
    }
  }
  function formatText(kind) {
    const el = $('#content'); const start = el.selectionStart; const end = el.selectionEnd; const selected = el.value.slice(start,end);
    const tick = String.fromCharCode(96);
    const formats = {heading:['## ','','标题'],bold:['**','**','粗体文字'],italic:['*','*','斜体文字'],list:['- ','','列表项'],code:[tick.repeat(3) + '\n','\n' + tick.repeat(3),'代码'],link:['[','](https://)','链接文字']};
    const [before,after,placeholder] = formats[kind]; const text = selected || placeholder;
    el.setRangeText(before + text + after,start,end,'end'); el.focus(); el.setSelectionRange(start+before.length,start+before.length+text.length); editorChanged();
  }
  const actions = {
    theme:() => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'),
    sidebar:() => { $('#sidebar').classList.add('open'); $('#scrim').classList.add('visible'); $('#menu-toggle').setAttribute('aria-expanded','true'); $('#sidebar .sidebar-close').focus(); },
    closeSidebar, logout:async () => { if(await canLeave()) { showAuth(); $('#token').focus(); } },
    prevPage:() => navigate(listUrl({page:Math.max(1,(parseInt(new URLSearchParams(location.search).get('page') || '1',10)||1)-1)},false)),
    nextPage:() => navigate(listUrl({page:(parseInt(new URLSearchParams(location.search).get('page') || '1',10)||1)+1},false)),
    retry:() => renderRoute(), rendered:() => showContent(false), raw:() => showContent(true), save:saveNote, immersive:() => toggleImmersive(),
    preview:() => { state.livePreview = !state.livePreview; clearTimeout(state.previewTimer); $('#preview-pane').hidden = !state.livePreview; $('#editor-panes').classList.toggle('no-preview',!state.livePreview); $('#preview-toggle').setAttribute('aria-pressed',String(state.livePreview)); $('#preview-toggle').innerHTML = icon('eye') + (state.livePreview ? '实时预览' : '开启预览'); if(state.livePreview) renderPreview(); },
    copy:async () => { await navigator.clipboard.writeText(state.note.content); toast('已复制 Markdown 原文'); },
    share:async () => {
      const n = state.note;
      if(state.rotatingKeys.has(n.id)) { toast('密钥正在刷新，请稍候再复制'); return; }
      if(!await confirmAction('分享只读文本','持有这个地址的人无需访问令牌，就能读取这篇笔记的原文。请只分享给可信任的人。','复制地址')) return;
      const url = new URL('/api/notes/' + encodeURIComponent(n.alias || n.id) + '/raw',location.origin); url.searchParams.set('key',n.readKey); await navigator.clipboard.writeText(url.toString()); toast('已复制只读文本地址');
    },
    pin:async () => {
      const n = state.note; const version = state.route;
      const data = await api('/api/notes/' + encodeURIComponent(n.id),{method:'PATCH',body:JSON.stringify({pinned:!n.pinned})});
      if(version !== state.route) return;
      state.note = {...n,pinned:data.note.pinned,updatedAt:data.note.updatedAt}; detailView(state.note); toast(data.note.pinned ? '笔记已置顶' : '已取消置顶');
    },
    refreshKey:async () => {
      const n = state.note;
      if(state.rotatingKeys.has(n.id)) { toast('密钥正在刷新，请稍候'); return; }
      if(!await confirmAction('刷新只读密钥？','之前分享的文本地址将立即失效。刷新后，请重新复制新的地址。','刷新密钥')) return;
      state.rotatingKeys.add(n.id);
      try {
        const data = await api('/api/notes/' + encodeURIComponent(n.id) + '/read-key',{method:'POST'});
        state.keyUpdates.set(n.id,{readKey:data.readKey,revision:++state.keyRevision});
        if(state.note && state.note.id === n.id) state.note.readKey = data.readKey;
        toast('密钥已刷新，旧地址已失效');
      } finally { state.rotatingKeys.delete(n.id); }
    },
    shareWrite:async () => {
      const n = state.note;
      if(state.rotatingKeys.has(n.id)) { toast('密钥正在刷新，请稍候再复制'); return; }
      if(!await confirmAction('分享读写地址','持有这个地址的人无需访问令牌，就能读取并覆盖这篇笔记的正文。请只分享给可信任的人。','复制地址')) return;
      const url = new URL('/api/notes/' + encodeURIComponent(n.alias || n.id) + '/raw',location.origin); url.searchParams.set('key',n.writeKey); await navigator.clipboard.writeText(url.toString()); toast('已复制读写地址');
    },
    refreshWriteKey:async () => {
      const n = state.note;
      if(state.rotatingKeys.has(n.id)) { toast('密钥正在刷新，请稍候'); return; }
      if(!await confirmAction('刷新读写密钥？','之前分享的读写地址将立即失效。刷新后，请重新复制新的地址。','刷新密钥')) return;
      state.rotatingKeys.add(n.id);
      try {
        const data = await api('/api/notes/' + encodeURIComponent(n.id) + '/write-key',{method:'POST'});
        state.keyUpdates.set(n.id,{writeKey:data.writeKey,revision:++state.keyRevision});
        if(state.note && state.note.id === n.id) state.note.writeKey = data.writeKey;
        toast('读写密钥已刷新，旧地址已失效');
      } finally { state.rotatingKeys.delete(n.id); }
    },
    delete:async () => {
      const n = state.note;
      if(!await confirmAction('删除这篇笔记？','「' + (n.title || '无标题笔记') + '」将被永久删除，此操作无法撤销。','删除笔记',true)) return;
      await api('/api/notes/' + encodeURIComponent(n.id),{method:'DELETE'});
      if($('#all-count').textContent) $('#all-count').textContent = String(Math.max(0,Number($('#all-count').textContent)-1));
      await navigate(state.lastList); toast('笔记已删除'); loadTags().catch((e) => toast(e.message,true));
    }
  };
  document.addEventListener('click',async (e) => {
    const link = e.target.closest('a[data-route]');
    if(link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); await navigate(link.getAttribute('href'),{restore:link.hasAttribute('data-restore')}); return; }
    const format = e.target.closest('[data-format]'); if(format && !format.disabled) { formatText(format.dataset.format); return; }
    const button = e.target.closest('[data-action]');
    if(!button || button.disabled) return;
    const action = actions[button.dataset.action]; if(!action) return;
    document.querySelectorAll('details.menu[open]').forEach((el) => el.open = false);
    button.disabled = true;
    try { await action(); } catch(error) { toast(error.message,true); } finally { if(button.isConnected) button.disabled = false; }
  });
  document.addEventListener('input',(e) => { if(e.target.closest('.editor-card')) editorChanged(); });
  document.addEventListener('change',(e) => { if(e.target.id === 'sort') navigate(listUrl({order:e.target.value})); });
  $('#search-form').addEventListener('submit',async (e) => { e.preventDefault(); await navigate(listUrl({q:$('#q').value.trim()})); });
  $('#auth-form').addEventListener('submit',async (e) => {
    e.preventDefault(); const token = $('#token').value.trim(); if(!token) return;
    const button = $('#login-btn'); button.disabled = true; $('#auth-error').textContent = ''; state.token = token;
    try { const data = await api('/api/tags'); localStorage.setItem('nb_token',token); state.tags = data.tags; $('#token').value = ''; await renderRoute(); }
    catch(error) { $('#auth-error').textContent = error.message; } finally { button.disabled = false; }
  });
  document.addEventListener('keydown',(e) => {
    if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !$('#app').hidden) { e.preventDefault(); $('#q').focus(); }
    if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && $('#content')) { e.preventDefault(); saveNote().catch((error) => toast(error.message,true)); }
    if(e.key === 'Escape') { if(state.immersive) setImmersive(false); closeSidebar(); document.querySelectorAll('details.menu[open]').forEach((el) => el.open = false); }
  });
  history.replaceState({index:0},'',location.href);
  window.addEventListener('popstate',() => {
    const index = history.state && history.state.index || 0;
    if(state.reverting) { state.reverting = false; return; }
    if(state.saving || (state.dirty && !confirm('还有未保存的修改，确定离开编辑页？'))) { state.reverting = true; history.go(state.historyIndex-index); return; }
    state.historyIndex = index; state.dirty = false; renderRoute(true);
  });
  window.addEventListener('beforeunload',(e) => { if(state.dirty || state.saving) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('DOMContentLoaded',() => { renderPreview(); highlightIn(document); });
  if(state.token) { renderRoute(); loadTags().catch((error) => { if(state.token) toast(error.message,true); }); } else showAuth();
})();
</script>
</body>
</html>`;
}

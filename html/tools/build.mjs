// Converts the markdown notes into the interactive HTML study pages (same layout as html/06-Cloud-DevOps-AI).
// Zero dependencies. Usage (from the repo root):  node html/tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'html');

// 06 is hand-authored: it is linked from the home page and links into it are rewritten, but it is not regenerated.
const HAND_AUTHORED = [
  {
    folder: '06-Cloud-DevOps-AI', key: '06', emoji: '&#9729;&#65039;', title: 'Cloud, DevOps and AI',
    summary: 'Azure, AWS, Docker and Kubernetes, CI/CD and Git, messaging brokers, AI and GenAI tools.',
  },
];

const SECTIONS = [
  {
    folder: '01-React', key: '01', emoji: '&#9883;&#65039;', title: 'React and Frontend',
    summary: 'JavaScript fundamentals, TypeScript/HTML/CSS, React core, hooks, Redux, performance/security/testing, coding tasks.',
    revealCode: ['07-react-coding-tasks'],
    pages: {
      '01-javascript-fundamentals': '&#128312;', '02-typescript-html-css': '&#127912;', '03-react-core': '&#9883;&#65039;',
      '04-react-hooks': '&#129693;', '05-state-management-redux': '&#128260;', '06-performance-security-testing': '&#128737;&#65039;',
      '07-react-coding-tasks': '&#128187;',
    },
  },
  {
    folder: '02-DotNet', key: '02', emoji: '&#128311;', title: '.NET and C#',
    summary: 'C# fundamentals, OOP, collections and LINQ, CLR and GC, async, ASP.NET Core, DI, REST, security, logging, performance, testing, migration, output questions.',
    pages: {
      '01-csharp-fundamentals': '&#128292;', '02-oops': '&#129521;', '03-collections-linq': '&#128218;', '04-memory-gc-clr': '&#129529;',
      '05-async-multithreading': '&#9889;', '06-aspnetcore-fundamentals': '&#127760;', '07-dependency-injection': '&#128268;',
      '08-rest-api-design': '&#128279;', '09-security-authentication': '&#128274;', '10-exception-handling-logging': '&#128680;',
      '11-performance-troubleshooting': '&#128640;', '12-unit-testing': '&#9989;', '13-legacy-mvc-migration': '&#128666;',
      '14-output-questions': '&#129300;',
    },
  },
  {
    folder: '03-ORM', key: '03', emoji: '&#128451;&#65039;', title: 'ORM and Data Access',
    summary: 'Entity Framework Core, Dapper, ADO.NET and NHibernate.',
    pages: { '01-entity-framework-core': '&#129513;', '02-dapper-adonet': '&#9889;' },
  },
  {
    folder: '04-SQL', key: '04', emoji: '&#128202;', title: 'SQL and Databases',
    summary: 'SQL fundamentals, indexes and performance, transactions and concurrency, database design and NoSQL, SQL query problems.',
    revealCode: ['05-sql-query-problems'],
    pages: {
      '01-sql-fundamentals': '&#128221;', '02-indexes-performance': '&#128640;', '03-transactions-concurrency': '&#128274;',
      '04-database-design-nosql': '&#127959;&#65039;', '05-sql-query-problems': '&#129504;',
    },
  },
  {
    folder: '05-ProblemSolving-Design', key: '05', emoji: '&#129513;', title: 'Problem Solving and Design',
    summary: 'Coding questions (strings, arrays, LINQ), SOLID, design patterns, architecture and microservices, system design scenarios.',
    // coding-question pages: hide solutions behind "try it yourself first"
    revealCode: ['01-coding-strings', '02-coding-arrays-numbers', '03-coding-linq'],
    pages: {
      '01-coding-strings': '&#128292;', '02-coding-arrays-numbers': '&#128290;', '03-coding-linq': '&#128269;', '04-solid-principles': '&#127959;&#65039;',
      '05-design-patterns': '&#129513;', '06-architecture-microservices': '&#127963;&#65039;', '07-system-design-scenarios': '&#128506;&#65039;',
    },
  },
  {
    folder: '07-Behavioral-Scenarios', key: '07', emoji: '&#128483;&#65039;', title: 'Behavioral and Scenarios',
    summary: 'Self-introduction and project explanation, production support, Agile/Scrum, leadership and team scenarios.',
    pages: {
      '01-introduction-and-project': '&#128075;', '02-production-support': '&#128680;', '03-agile-scrum': '&#128260;',
      '04-leadership-team': '&#129309;',
    },
  },
];

const HTML_FOLDERS = new Set([...SECTIONS, ...HAND_AUTHORED].map((s) => s.folder));
const BADGE_LINE = /^\*\*Difficulty:\*\* /; // written under each heading by tools/update_meta.py

// ---------- helpers ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (md) => md.replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const stripNum = (t) => t.replace(/^\d+[a-z]?\.\s+/i, '');

function rewriteHref(href, folder) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [file, hash] = href.split('#');
  if (!file.endsWith('.md')) return href;
  const target = path.normalize(path.join(folder, file)); // relative to repo root
  const targetFolder = target.split(path.sep)[0];
  if (HTML_FOLDERS.has(targetFolder)) {
    const rel = path.relative(folder, target).replace(/\\/g, '/').replace(/\.md$/, '.html');
    return rel + (hash ? '#' + hash : '');
  }
  // Not converted: point at the markdown file in the repo (html/<folder>/ is two levels deep).
  return '../../' + target.replace(/\\/g, '/') + (hash ? '#' + hash : '');
}

// ---------- inline markdown ----------
function inline(md, ctx) {
  const codes = [];
  let s = md.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|<>])/g, (_, c) => '\u0001' + c.charCodeAt(0) + '\u0001');
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => `<a href="${esc(rewriteHref(href, ctx.folder))}">${text}</a>`);
  s = s.replace(/\*\*(?=\S)([\s\S]+?)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^*\w])\*(?!\s)([^*]+?)\*(?!\w)/g, '$1<i>$2</i>');
  s = s.replace(/ {2,}$/gm, '<br>');
  s = s.replace(/\u0001(\d+)\u0001/g, (_, n) => esc(String.fromCharCode(+n)));
  s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${esc(codes[+n])}</code>`);
  return s;
}

// ---------- block parser ----------
const isFence = (l) => /^```/.test(l);
const isHeading = (l) => /^#{1,6}\s/.test(l);
const isHr = (l) => /^(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
const isQuote = (l) => /^>/.test(l);
const isBullet = (l) => /^\s*[-*+]\s+/.test(l);
const isOrdered = (l) => /^\s*\d+[.)]\s+/.test(l);
const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const startsBlock = (l, next) => isFence(l) || isHeading(l) || isHr(l) || isQuote(l) || isBullet(l) || isOrdered(l) ||
  (isTableRow(l) && next !== undefined && isTableSep(next));

function splitRow(line) {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = []; let cur = ''; let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (c === '`') inCode = !inCode;
    if (c === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

// Returns tokens: {type: heading|code|para|list|table|quote|hr, ...}
function lex(lines) {
  const toks = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (isFence(l)) {
      const lang = l.replace(/^```/, '').trim();
      const body = []; i++;
      while (i < lines.length && !isFence(lines[i])) body.push(lines[i++]);
      i++;
      toks.push({ type: 'code', lang, text: body.join('\n') });
    } else if (isHeading(l)) {
      const m = l.match(/^(#+)\s+(.*?)\s*#*\s*$/);
      toks.push({ type: 'heading', level: m[1].length, text: m[2] }); i++;
    } else if (isHr(l)) { toks.push({ type: 'hr' }); i++; }
    else if (isQuote(l)) {
      const body = [];
      while (i < lines.length && isQuote(lines[i])) body.push(lines[i++].replace(/^>\s?/, ''));
      toks.push({ type: 'quote', children: lex(body) });
    } else if (isTableRow(l) && isTableSep(lines[i + 1] || '')) {
      const head = splitRow(l); i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(splitRow(lines[i++]));
      toks.push({ type: 'table', head, rows });
    } else if (isBullet(l) || isOrdered(l)) {
      const ordered = isOrdered(l);
      const start = ordered ? parseInt(l.trim(), 10) : 1;
      const items = [];
      while (i < lines.length && (ordered ? isOrdered(lines[i]) : isBullet(lines[i]))) {
        let item = lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '');
        // lazy continuation lines
        while (i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1])) item += '\n' + lines[i++].trim();
        items.push(item);
        // allow a single blank line between items of the same list
        if (!lines[i]?.trim() && lines[i + 1] && (ordered ? isOrdered(lines[i + 1]) : isBullet(lines[i + 1]))) i++;
      }
      toks.push({ type: 'list', ordered, start, items });
    } else {
      const body = [l]; i++;
      while (i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1])) body.push(lines[i++]);
      toks.push({ type: 'para', text: body.join('\n') });
    }
  }
  return toks;
}

// ---------- rendering with study-friendly transforms ----------
function renderCode(t) {
  const label = t.lang || 'output';
  const cls = t.lang ? ` class="language-${esc(t.lang)}"` : '';
  return `<pre data-lang="${esc(label)}"><code${cls}>${esc(t.text)}</code></pre>`;
}

const BOLD_Q = /^\*\*([^*]+?\?["\u201d']?\)?)\*\*\s*(?:[\u2014\u2013:-]\s*)?([\s\S]+)$/; // **Question?** answer
const OUTPUT_LABEL = /^\*\*(Output|Expected output)[^*]*\*\*:?\s*$/i;
const WHY_LABEL = /^\*\*(Why|Explanation|Reason)[^*]*\*\*/i;
const OUTPUT_INLINE = /^\*\*(Output|Answer):?\*\*:?\s+([\s\S]+)$/;
const ASKED = /^\*(Asked as|Asked)[:\s]/i;

function render(toks, ctx) {
  let html = '';
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type === 'hr') continue;
    if (t.type === 'heading') {
      const lvl = Math.min(Math.max(t.level, 3), 4);
      html += `<h${lvl}>${inline(t.text, ctx)}</h${lvl}>\n`;
    } else if (t.type === 'code') {
      ctx.stats.code++;
      if (ctx.revealCode && t.lang) {
        html += `<div class="qa"><div class="q">Try it yourself first, then click to reveal the solution</div><div class="a">${renderCode(t)}</div></div>\n`;
        ctx.stats.qa++;
      } else {
        html += renderCode(t) + '\n';
      }
    } else if (t.type === 'table') {
      html += '<table>\n<tr>' + t.head.map((c) => `<th>${inline(c, ctx)}</th>`).join('') + '</tr>\n';
      for (const r of t.rows) html += '<tr>' + r.map((c) => `<td>${inline(c, ctx)}</td>`).join('') + '</tr>\n';
      html += '</table>\n';
    } else if (t.type === 'list') {
      const tag = t.ordered ? 'ol' : 'ul';
      const startAttr = t.ordered && t.start !== 1 ? ` start="${t.start}"` : '';
      html += `<${tag}${startAttr}>\n` + t.items.map((it) => `<li>${inline(it, ctx)}</li>`).join('\n') + `\n</${tag}>\n`;
    } else if (t.type === 'quote') {
      html += `<div class="box tip"><b>&#128161; Key point</b>${render(t.children, ctx)}</div>\n`;
    } else if (t.type === 'para') {
      const txt = t.text.trim();
      // "**Output:**" + code block (+ optional "**Why:**" paragraph) -> predict-the-output reveal
      if (OUTPUT_LABEL.test(txt) && toks[i + 1]?.type === 'code') {
        let a = renderCode(toks[i + 1]);
        i++;
        if (toks[i + 1]?.type === 'para' && WHY_LABEL.test(toks[i + 1].text.trim())) { a += `<p>${inline(toks[i + 1].text.trim(), ctx)}</p>`; i++; }
        html += `<div class="qa"><div class="q">Predict the output first, then click to reveal</div><div class="a">${a}</div></div>\n`;
        ctx.stats.qa++;
        continue;
      }
      const out = txt.match(OUTPUT_INLINE);
      if (out) {
        html += `<div class="qa"><div class="q">${out[1] === 'Answer' ? 'Think of your answer' : 'Predict the output'} first, then click to reveal</div><div class="a"><p>${inline(out[2], ctx)}</p></div></div>\n`;
        ctx.stats.qa++;
        continue;
      }
      if (ASKED.test(txt)) {
        const body = txt.replace(/^\*(Asked as|Asked)[:\s]*/i, '*');
        html += `<div class="box story"><b>&#127908; How it was asked</b>${inline(body, ctx)}</div>\n`;
        continue;
      }
      const m = txt.match(BOLD_Q);
      if (m && m[2].trim()) {
        html += `<div class="qa"><div class="q">${inline(m[1], ctx)}</div><div class="a">${inline(m[2], ctx)}</div></div>\n`;
        ctx.stats.qa++;
        continue;
      }
      html += `<p>${inline(txt, ctx)}</p>\n`;
    }
  }
  return html;
}

// ---------- page assembly ----------
function readTitle(folder, name) {
  const first = fs.readFileSync(path.join(ROOT, folder, name + '.md'), 'utf8').split(/\r?\n/).find((l) => /^# /.test(l));
  return first ? first.replace(/^#\s+/, '').trim() : name;
}

function convert(section, name, idx, names) {
  const src = fs.readFileSync(path.join(ROOT, section.folder, name + '.md'), 'utf8').replace(/\r\n/g, '\n');
  const ctx = { folder: section.folder, stats: { code: 0, qa: 0 }, revealCode: (section.revealCode || []).includes(name) };

  // split into intro + H2 chunks, ignoring '#' inside code fences
  let title = name; const chunks = []; let cur = { title: null, lines: [] }; let inFence = false;
  for (const l of src.split('\n')) {
    if (isFence(l)) inFence = !inFence;
    if (!inFence && BADGE_LINE.test(l)) continue; // difficulty/frequency line: shown as a badge by app.js instead
    if (!inFence && /^# /.test(l)) { title = l.replace(/^#\s+/, '').trim(); continue; }
    if (!inFence && /^## /.test(l)) { chunks.push(cur); cur = { title: l.replace(/^##\s+/, '').trim(), lines: [] }; continue; }
    cur.lines.push(l);
  }
  chunks.push(cur);

  const intro = chunks.shift();
  const introHtml = render(lex(intro.lines), ctx).trim();
  const revealPage = ctx.revealCode;
  const topics = chunks.map((c) => {
    const t = stripNum(c.title);
    ctx.revealCode = revealPage && !/^setup\b/i.test(t);
    return `<section class="topic" data-title="${esc(plain(t))}">\n<h2>${inline(t, ctx)}</h2>\n${render(lex(c.lines), ctx)}</section>\n`;
  });

  const emoji = section.pages[name] || '&#128214;';
  const pageKey = section.key + '-' + name;
  const prev = names[idx - 1], next = names[idx + 1];
  const navTitle = (n) => esc(plain(readTitle(section.folder, n)));
  const footer = `<div class="footer-nav">${prev ? `<a href="${prev}.html">&larr; ${navTitle(prev)}</a>` : '<a href="index.html">&larr; Section home</a>'}` +
    `${next ? `<a href="${next}.html">Next: ${navTitle(next)} &rarr;</a>` : '<a href="../index.html">All sections &rarr;</a>'}</div>`;

  const chips = [`${topics.length} topics`];
  if (ctx.stats.code) chips.push(`${ctx.stats.code} code samples`);
  if (ctx.stats.qa) chips.push(`${ctx.stats.qa} click-to-reveal Q&amp;A`);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plain(title))} - Interactive Study Guide</title>
<link rel="stylesheet" href="../assets/style.css">
</head>
<body data-page="${pageKey}">
<button class="menu-btn" onclick="document.querySelector('.sidebar').classList.toggle('open')">&#9776; Topics</button>
<div class="layout">
<aside class="sidebar">
  <a class="back" href="index.html">&larr; ${esc(section.title)} home</a>
  <h1>${emoji} ${inline(title, ctx)}</h1>
  <input type="search" id="search" placeholder="Search this page...">
  <div class="toolbar">
    <button id="expand">Show all answers</button><button id="collapse">Hide answers</button>
    <button onclick="toggleTheme()">&#127769;</button>
  </div>
  <div class="progress"><i></i></div><div class="progress-label"></div>
  <ul class="toc" id="toc"></ul>
</aside>
<main>
<div class="hero">
  <h1>${emoji} ${inline(title, ctx)}</h1>
  <p>${esc(section.title)}: page ${idx + 1} of ${names.length}. Read each topic, try the questions before revealing the answers, then mark the topic as done.</p>
  <div class="chips">${chips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>
</div>
${introHtml ? `<div class="intro">\n${introHtml}\n</div>\n` : ''}
${topics.join('\n')}
${footer}
</main>
</div>
<script src="../assets/app.js"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, section.folder, name + '.html'), html, 'utf8');
  return { name, title, emoji, pageKey, topicTitles: chunks.map((c) => stripNum(plain(c.title))), stats: ctx.stats };
}

const PROGRESS_SCRIPT = `<script>
document.querySelectorAll('.pages a[data-page]').forEach(function (a) {
  var p = JSON.parse(localStorage.getItem('prog:' + a.dataset.page) || 'null');
  if (!p) return;
  var pct = Math.round(p.done / p.total * 100);
  a.querySelector('.progress > i').style.width = pct + '%';
  a.querySelector('.pl').textContent = p.done + ' / ' + p.total + ' topics done';
});
</script>`;

function sectionIndex(section, pages) {
  const cards = pages.map((p) => {
    const desc = p.topicTitles.slice(0, 6).join(', ') + (p.topicTitles.length > 6 ? ', ...' : '.');
    return `  <a class="card" href="${p.name}.html" data-page="${p.pageKey}"><span class="emoji">${p.emoji}</span><h4>${esc(p.name.slice(0, 2))} ${esc(plain(p.title))}</h4>${esc(desc)}<div class="progress"><i></i></div><small class="pl">Not started</small></a>`;
  }).join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(section.title)} - Study Home</title>
<link rel="stylesheet" href="../assets/style.css">
</head>
<body>
<main>
<div class="topbar"><a href="../index.html">&larr; All sections</a><button class="done-btn" onclick="toggleTheme()">&#127769; Light/Dark</button></div>
<div class="hero">
  <h1>${section.emoji} ${esc(section.title)}</h1>
  <p>Interactive study guide. Each page has a topic sidebar, search, highlighted code with copy buttons and click-to-reveal questions. Mark topics done as you go and track your progress here.</p>
</div>
<div class="pages">
${cards}
</div>
</main>
<script src="../assets/app.js"></script>
${PROGRESS_SCRIPT}
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, section.folder, 'index.html'), html, 'utf8');
}

function rootIndex() {
  const all = [...SECTIONS, ...HAND_AUTHORED].sort((a, b) => a.key.localeCompare(b.key));
  const cards = all.map((s) => {
    const n = fs.readdirSync(path.join(OUT, s.folder)).filter((f) => f.endsWith('.html') && f !== 'index.html').length;
    return `  <a class="card" href="${s.folder}/index.html" data-prefix="${s.key}-"><span class="emoji">${s.emoji}</span><h4>${s.key} ${esc(s.title)}</h4>${esc(s.summary)} <small>(${n} pages)</small><div class="progress"><i></i></div><small class="pl">Not started</small></a>`;
  }).join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Interview Prep - Study Home</title>
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<main>
<div style="text-align:right"><button class="done-btn" onclick="toggleTheme()">&#127769; Light/Dark</button></div>
<div class="hero">
  <h1>&#127891; Interview Prep: Interactive Study Guide</h1>
  <p>Pick a section. Every page has a topic sidebar, search, click-to-reveal questions and "Mark as done" tracking. Progress is saved in this browser.</p>
</div>
<div class="pages">
${cards}
</div>
</main>
<script src="assets/app.js"></script>
<script>
document.querySelectorAll('.pages a[data-prefix]').forEach(function (a) {
  var done = 0, total = 0;
  for (var i = 0; i < localStorage.length; i++) {
    var k = localStorage.key(i);
    if (k.indexOf('prog:' + a.dataset.prefix) !== 0) continue;
    var p = JSON.parse(localStorage.getItem(k));
    done += p.done; total += p.total;
  }
  if (!total) return;
  a.querySelector('.progress > i').style.width = Math.round(done / total * 100) + '%';
  a.querySelector('.pl').textContent = done + ' topics done (in pages you have opened)';
});
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
}

for (const section of SECTIONS) {
  fs.mkdirSync(path.join(OUT, section.folder), { recursive: true });
  const names = fs.readdirSync(path.join(ROOT, section.folder)).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort();
  const pages = names.map((n, i) => convert(section, n, i, names));
  sectionIndex(section, pages);
  for (const p of pages) console.log(`${section.folder}/${p.name}.html  topics=${p.topicTitles.length} code=${p.stats.code} qa=${p.stats.qa}`);
}
rootIndex();
console.log('index.html (home)');
writeTopicMeta();

// ---------- difficulty + frequency data for app.js (filters, badges, section question lists) ----------
// Source: meta/topics.json (difficulty labels + counts written by tools/update_meta.py). Output: html/assets/meta.js
function writeTopicMeta() {
  const src = path.join(ROOT, 'meta', 'topics.json');
  if (!fs.existsSync(src)) { console.log('meta/topics.json not found: skipping difficulty/frequency data'); return; }
  const meta = JSON.parse(fs.readFileSync(src, 'utf8'));
  const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
  const all = [...SECTIONS, ...HAND_AUTHORED];
  const out = { rules: meta.difficultyRules, sections: {} };
  let problems = 0;
  for (const page of meta.pages) {
    const [folder, file] = page.file.split('/');
    const name = file.replace(/\.md$/, '');
    const section = all.find((s) => s.folder === folder);
    if (!section) continue;
    const htmlFile = path.join(OUT, folder, name + '.html');
    if (!fs.existsSync(htmlFile)) { console.warn(`meta: no page ${folder}/${name}.html`); problems++; continue; }
    const html = fs.readFileSync(htmlFile, 'utf8');
    const pageKey = (html.match(/<body data-page="([^"]+)"/) || [])[1];
    const onPage = [...html.matchAll(/<section class="topic" data-title="([^"]*)"/g)].map((m) => unesc(m[1]));
    const topics = [];
    for (const t of page.topics) {
      if (!t.difficulty) continue;
      const title = t.htmlTitle || stripNum(plain(t.heading)).trim();
      const i = onPage.indexOf(title) + 1;
      if (!i) { console.warn(`meta: topic not found on ${folder}/${name}.html: ${title}`); problems++; continue; }
      topics.push({ t: title, i, d: t.difficulty, n: t.asked });
    }
    const sec = (out.sections[folder] ||= { title: section.title.replace(/&amp;/g, '&'), pages: [] });
    sec.pages.push({ file: name + '.html', key: pageKey, title: plain(readTitle(folder, name)), topics });
  }
  fs.writeFileSync(path.join(OUT, 'assets', 'meta.js'),
    '// Generated by html/tools/build.mjs from meta/topics.json - do not edit by hand.\nwindow.TOPIC_META = ' + JSON.stringify(out) + ';\n', 'utf8');
  const n = Object.values(out.sections).reduce((a, s) => a + s.pages.reduce((b, p) => b + p.topics.length, 0), 0);
  console.log(`assets/meta.js  topics=${n}${problems ? `  PROBLEMS=${problems}` : ''}`);
  if (problems) process.exitCode = 1;
}

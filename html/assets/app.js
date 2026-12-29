// Base URL of the assets folder (app.js and meta.js live side by side), captured while this script runs.
const ASSETS_BASE = (document.currentScript && document.currentScript.src || '').replace(/app\.js(\?.*)?$/, '');

(function () {
  const page = document.body.dataset.page || location.pathname;
  const theme = localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = theme;

  // Q&A reveal cards
  document.addEventListener('click', (e) => {
    const q = e.target.closest('.qa .q');
    if (q) q.parentElement.classList.toggle('open');
  });

  const topics = [...document.querySelectorAll('section.topic')];
  if (!topics.length) return; // index page has no topics

  const key = 'done:' + page;
  const done = new Set(JSON.parse(localStorage.getItem(key) || '[]'));

  // sidebar
  const toc = document.getElementById('toc');
  const items = topics.map((s, i) => {
    const h = s.querySelector('h2');
    const title = s.dataset.title || h.textContent.trim();
    s.id = s.id || 'topic-' + (i + 1);
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = i + 1;
    h.prepend(num);
    const btn = document.createElement('button');
    btn.className = 'done-btn';
    btn.textContent = 'Mark as done';
    btn.onclick = () => toggle(s.id);
    h.append(btn);
    const li = document.createElement('li');
    li.innerHTML = '<a href="#' + s.id + '"><span class="dot"></span><span>' + title + '</span></a>';
    toc.append(li);
    return { s, li, a: li.querySelector('a'), btn };
  });

  function toggle(id) {
    done.has(id) ? done.delete(id) : done.add(id);
    localStorage.setItem(key, JSON.stringify([...done]));
    render();
  }

  function render() {
    items.forEach(({ s, li, btn }) => {
      const d = done.has(s.id);
      s.classList.toggle('done', d);
      li.classList.toggle('done', d);
      btn.textContent = d ? 'Done \u2713' : 'Mark as done';
    });
    const pct = Math.round((done.size / items.length) * 100);
    document.querySelector('.progress > i').style.width = pct + '%';
    document.querySelector('.progress-label').textContent = done.size + ' / ' + items.length + ' topics done (' + pct + '%)';
    localStorage.setItem('prog:' + page, JSON.stringify({ done: done.size, total: items.length }));
  }
  render();

  // active section highlight
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        items.forEach((it) => it.a.classList.toggle('active', it.s === en.target));
      }
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  items.forEach((it) => io.observe(it.s));

  // search + difficulty filter (a topic is shown only when it passes both)
  const search = document.getElementById('search');
  let level = 'All';
  let emptyNote = null;
  function applyFilters() {
    const term = search.value.trim().toLowerCase();
    let shown = 0;
    items.forEach(({ s, li }) => {
      const hit = (!term || s.textContent.toLowerCase().includes(term)) && (level === 'All' || s.dataset.difficulty === level);
      s.classList.toggle('hidden', !hit);
      li.classList.toggle('hidden', !hit);
      if (hit) shown++;
    });
    // explain an empty page instead of showing nothing (e.g. "Hard" remembered from another page)
    if (!emptyNote) {
      emptyNote = document.createElement('div');
      emptyNote.className = 'box tip empty-note';
      emptyNote.setAttribute('role', 'status');
      items[0].s.before(emptyNote);
    }
    emptyNote.hidden = shown > 0 || level === 'All';
    if (!emptyNote.hidden) {
      emptyNote.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = 'No ' + level + ' topics on this page' + (term ? ' match your search.' : '.');
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'done-btn';
      reset.textContent = 'Show all topics';
      reset.onclick = () => document.querySelector('.filters button[data-level="All"]').click();
      emptyNote.append(b, ' ', reset);
    }
  }
  search.addEventListener('input', applyFilters);

  // difficulty badges, "asked N times" and filter buttons (data from assets/meta.js)
  withTopicMeta((meta) => {
    let entry = null;
    Object.values(meta.sections).forEach((sec) => sec.pages.forEach((p) => { if (p.key === page) entry = p; }));
    if (!entry) return;
    const byTitle = new Map(entry.topics.map((t) => [t.t, t]));
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    items.forEach(({ s, li }, idx) => {
      const title = s.dataset.title || '';
      const t = byTitle.get(title) || entry.topics.find((x) => x.i === idx + 1 && x.t === title);
      if (!t) return;
      counts[t.d]++;
      s.dataset.difficulty = t.d;
      const h = s.querySelector('h2');
      h.querySelector('.done-btn').before(difficultyBadge(t.d), askedBadge(t.n));
      li.querySelector('a').append(difficultyBadge(t.d, true));
    });
    const bar = document.createElement('div');
    bar.className = 'filters';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter topics by difficulty');
    ['All', 'Easy', 'Medium', 'Hard'].forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.level = d;
      b.className = d === 'All' ? '' : 'd-' + d.toLowerCase();
      b.textContent = d === 'All' ? 'All' : d + ' (' + counts[d] + ')';
      b.onclick = () => setLevel(d);
      bar.append(b);
    });
    document.querySelector('.sidebar .toolbar').after(bar);
    function setLevel(d) {
      level = d;
      bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === d)));
      try { localStorage.setItem('difficultyFilter', d); } catch (e) { /* storage unavailable: filter just isn't remembered */ }
      applyFilters();
    }
    let saved = 'All';
    try { saved = localStorage.getItem('difficultyFilter') || 'All'; } catch (e) { /* ignore */ }
    if (!['All', 'Easy', 'Medium', 'Hard'].includes(saved)) saved = 'All';
    // a link to a specific topic must not land on a topic the remembered filter hides
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target && target.dataset.difficulty && saved !== 'All' && target.dataset.difficulty !== saved) saved = 'All';
    setLevel(saved);
    scrollToHash();
  });

  // topic ids are created by this script, so jump to #topic-N ourselves (the browser may have tried before they existed)
  function scrollToHash() {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.matches('section.topic')) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  scrollToHash();

  // expand/collapse all answers
  document.getElementById('expand').onclick = () => document.querySelectorAll('.qa').forEach((q) => q.classList.add('open'));
  document.getElementById('collapse').onclick = () => document.querySelectorAll('.qa').forEach((q) => q.classList.remove('open'));
})();

// ---------- difficulty / frequency helpers ----------
// Loads assets/meta.js once (works on GitHub Pages and when opening the files from disk) and calls back with the data.
function withTopicMeta(cb) {
  if (window.TOPIC_META) { cb(window.TOPIC_META); return; }
  const waiting = (window.__topicMetaWaiting ||= []);
  waiting.push(cb);
  if (waiting.length > 1) return;
  const s = document.createElement('script');
  s.src = ASSETS_BASE + 'meta.js';
  s.onload = () => { if (window.TOPIC_META) waiting.splice(0).forEach((f) => f(window.TOPIC_META)); };
  document.head.append(s);
}

function difficultyBadge(d, short) {
  const b = document.createElement('span');
  b.className = 'badge d-' + d.toLowerCase() + (short ? ' short' : '');
  b.textContent = short ? d[0] : d;
  b.title = d;
  return b;
}

function askedBadge(n) {
  const b = document.createElement('span');
  b.className = 'badge asked';
  b.textContent = 'Asked ' + n + '×';
  b.title = 'Mentioned ' + n + ' time' + (n === 1 ? '' : 's') + ' in the interview question bank (all companies)';
  return b;
}

// Section home pages: a filterable, sortable list of every question in the section.
(function () {
  const cards = document.querySelector('.pages');
  if (!cards || document.querySelector('section.topic')) return;
  const parts = location.pathname.split('/').filter(Boolean);
  const folder = decodeURIComponent(parts[parts.length - 2] || '');
  withTopicMeta((meta) => {
    const sec = meta.sections[folder];
    if (!sec) return;
    const rows = [];
    sec.pages.forEach((p) => p.topics.forEach((t) => rows.push({ ...t, file: p.file, page: p.title })));
    if (!rows.length) return;

    const wrap = document.createElement('section');
    wrap.className = 'qlist';
    wrap.innerHTML = '<h2>All questions in this section</h2>' +
      '<p class="muted">Difficulty is a study label; "Asked" is how many times the topic appears in the interview question bank across all companies.</p>' +
      '<div class="qlist-controls"><div class="filters" role="group" aria-label="Filter questions by difficulty"></div>' +
      '<label>Sort <select><option value="page">Page order</option><option value="asked">Most asked first</option></select></label></div>' +
      '<ol class="qrows"></ol>';
    cards.after(wrap);

    const bar = wrap.querySelector('.filters');
    const sortSel = wrap.querySelector('select');
    const list = wrap.querySelector('.qrows');
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    rows.forEach((r) => counts[r.d]++);
    let level = 'All';
    try { level = localStorage.getItem('difficultyFilter') || 'All'; } catch (e) { /* ignore */ }
    if (!['All', 'Easy', 'Medium', 'Hard'].includes(level)) level = 'All';

    ['All', 'Easy', 'Medium', 'Hard'].forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.level = d;
      b.className = d === 'All' ? '' : 'd-' + d.toLowerCase();
      b.textContent = d === 'All' ? 'All (' + rows.length + ')' : d + ' (' + counts[d] + ')';
      b.onclick = () => {
        level = d;
        try { localStorage.setItem('difficultyFilter', d); } catch (e) { /* ignore */ }
        render();
      };
      bar.append(b);
    });
    sortSel.onchange = render;

    function render() {
      bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
      const shown = rows.filter((r) => level === 'All' || r.d === level);
      if (sortSel.value === 'asked') shown.sort((a, b) => (b.n || 0) - (a.n || 0));
      list.replaceChildren(...shown.map((r) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = r.file + '#topic-' + r.i;
        a.textContent = r.t;
        const page = document.createElement('small');
        page.textContent = r.page;
        li.append(difficultyBadge(r.d, true), a, askedBadge(r.n), page);
        return li;
      }));
    }
    render();
  });
})();

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
  if (window.mermaid) location.reload();
}

// Lightweight C# syntax highlighting + copy buttons (no CDN needed)
(function () {
  const KW = new Set(('abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double ' +
    'else enum event explicit extern false finally fixed float for foreach get goto if implicit in init int interface internal is lock long ' +
    'namespace new null object operator out override params private protected public readonly record ref required return sbyte sealed set short ' +
    'sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void volatile ' +
    'when where while yield with select from let join on equals orderby descending ascending group by into value nameof dynamic global partial').split(' '));
  const RE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(\$?@?"(?:[^"\\\n]|\\.|"")*"|'(?:[^'\\\n]|\\.)')|(\b\d[\d_]*(?:\.\d+)?[mMfFdDlLuU]?\b)|(\b[A-Za-z_]\w*\b)/g;
  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function highlight(code) {
    const src = code.textContent;
    let out = '', last = 0, m;
    RE.lastIndex = 0;
    while ((m = RE.exec(src))) {
      out += escHtml(src.slice(last, m.index));
      const t = escHtml(m[0]);
      if (m[1]) out += '<span class="tk-c">' + t + '</span>';
      else if (m[2]) out += '<span class="tk-s">' + t + '</span>';
      else if (m[3]) out += '<span class="tk-n">' + t + '</span>';
      else if (KW.has(m[4])) out += '<span class="tk-k">' + t + '</span>';
      else if (/^[A-Z]/.test(m[4])) out += '<span class="tk-t">' + t + '</span>';
      else out += t;
      last = m.index + m[0].length;
    }
    code.innerHTML = out + escHtml(src.slice(last));
  }

  document.querySelectorAll('pre').forEach((pre) => {
    const code = pre.querySelector('code');
    if (!code) return;
    const lang = (pre.dataset.lang || '').toLowerCase();
    if (/language-(csharp|cs|c#)/.test(code.className) || /^c#/.test(lang)) highlight(code);
    const btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.onclick = (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(code.textContent).then(() => {
        btn.textContent = 'Copied!';
        setTimeout(() => (btn.textContent = 'Copy'), 1500);
      });
    };
    pre.append(btn);
  });
})();

// Mermaid diagrams (needs internet for the CDN; pages still work without it)
(function () {
  if (!document.querySelector('.mermaid')) return;
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
  s.onload = () => {
    mermaid.initialize({ startOnLoad: false, theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default' });
    mermaid.run();
  };
  document.head.append(s);
})();

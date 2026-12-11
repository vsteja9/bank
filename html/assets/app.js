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

  // search
  const search = document.getElementById('search');
  search.addEventListener('input', () => {
    const term = search.value.trim().toLowerCase();
    items.forEach(({ s, li }) => {
      const hit = !term || s.textContent.toLowerCase().includes(term);
      s.classList.toggle('hidden', !hit);
      li.classList.toggle('hidden', !hit);
    });
  });

  // expand/collapse all answers
  document.getElementById('expand').onclick = () => document.querySelectorAll('.qa').forEach((q) => q.classList.add('open'));
  document.getElementById('collapse').onclick = () => document.querySelectorAll('.qa').forEach((q) => q.classList.remove('open'));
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

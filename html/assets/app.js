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

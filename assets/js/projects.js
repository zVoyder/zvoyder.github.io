(async function() {
  const home = document.getElementById('featured-projects'),
    all = document.getElementById('all-projects'),
    technical = document.getElementById('technical-projects'),
    targets = [
      {element: home, filter: p => p.featured},
      {element: all, filter: p => p.id !== 'astart-pathfinding'},
      {element: technical, filter: p => p.id === 'astart-pathfinding'}
    ].filter(x => x.element);
  if (!targets.length) return;
  const esc = s => String(s || '').replace(/[&<>\"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;'
  } [c]));
  try {
    const res = await fetch('data/projects.json');
    if (!res.ok) throw Error();
    const data = await res.json();
    targets.forEach(({element, filter}) => {
      const selected = data.filter(filter);
      element.innerHTML = selected.map(p => {
        const img = p.image || p.screenshots?.[0] || '';
        const panel = element === home && p.panel && document.getElementById(p.panel) ? p.panel :
          element === all && p.id === 'vuedk' ? 'project-1' :
          element === all && p.id === 'vudk' ? 'project-2' : '';
        const framework = p.id === 'vuedk' || p.id === 'vudk';
        return [
          '<div class="col d-flex justify-content-center"><article class="card project-card flex-fill" role="group"',
          ' aria-label="', esc(p.title), ' project card" data-panel="', esc(panel), '" data-project="', esc(p.id), '">',
          img ? '<img class="project-img' + (framework ? ' project-img-contained' : '') + '" src="' + esc(img) + '" alt="' + esc(p.title) + '" loading="lazy">' : '<div class="project-placeholder" aria-hidden="true"></div>',
          '<div class="card-content project-card">',
          '<h2>', esc(p.title), '</h2><p>', esc(p.description), '</p>',
          '<a href="#', panel || 'project-preview', '" class="button fnd-out" data-open>Find out more<span class="material-symbols-outlined" aria-hidden="true">arrow_right_alt</span></a>',
          '</div><script type="application/json" data-props>',
          JSON.stringify(p).replace(/</g, '\\u003c'),
          '</script></article></div>'
        ].join('');
      }).join('');
      element.querySelectorAll('[data-project]').forEach(card => {
        const p = JSON.parse(card.querySelector('[data-props]').textContent);
        const img = card.querySelector('.project-img');
        if (img && p.gif) {
          card.addEventListener('mouseenter', () => img.src = p.gif);
          card.addEventListener('mouseleave', () => img.src = p.image || p.screenshots[0]);
        }
        card.addEventListener('click', e => {
          if (e.target.closest('[data-open]') && card.dataset.panel) return;
          if (e.target.closest('[data-open]')) e.preventDefault();
          if (card.dataset.panel) location.hash = card.dataset.panel;
          else show(p);
        });
      });
    });
  } catch (e) {
    targets.forEach(x => x.element.innerHTML = '<p class="text-white">Projects could not be loaded.</p>')
  }

  function show(p) {
    let m = document.getElementById('project-preview');
    if (!m) {
      m = document.createElement('div');
      m.id = 'project-preview';
      m.className = 'portfolio-modal';
      m.innerHTML = [
        '<div class="portfolio-modal-backdrop" data-close></div>',
        '<section class="portfolio-modal-box" role="dialog" aria-modal="true"',
        ' aria-labelledby="preview-title">',
        '<button class="portfolio-modal-close" aria-label="Close" data-close>×</button>',
        '<div id="preview-body"></div></section>'
      ].join('');
      document.body.append(m);
      m.addEventListener('click', e => {
        if (e.target.hasAttribute('data-close')) close()
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') close()
      })
    }
    const yt = p.gameplay && p.gameplay.includes('youtube.com/embed/'),
      ytSrc = yt ? p.gameplay + (p.gameplay.includes('?') ? '&' : '?') + 'autoplay=1' : '';
    const body = m.querySelector('#preview-body');
    let media = '';
    if (p.gameplay && p.gameplay.includes('.mp4')) {
      media = '<video controls autoplay playsinline class="preview-media" poster="' +
        esc(p.screenshots?.[0] || p.image) + '"><source src="' + esc(p.gameplay) +
        '" type="video/mp4"></video>';
    } else if (yt) {
      media = '<iframe class="preview-media" src="' + esc(ytSrc) + '" title="' +
        esc(p.title) + ' gameplay" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
    } else if ((p.screenshots || []).length) {
      media = '<div class="preview-gallery">' + p.screenshots.map(u =>
        '<img src="' + esc(u) + '" alt="' + esc(p.title) + ' gameplay screenshot">'
      ).join('') + '</div>';
    }
    const links = (p.links || []).map(u => {
      const label = u.includes('github') ? 'GitHub repository' :
        u.includes('steampowered') ? 'View on Steam' : 'Project link';
      return '<a class="button fnd-out" href="' + esc(u) +
        '" target="_blank" rel="noopener">' + label + '</a>';
    }).join(' ');
    body.innerHTML = [
      '<h2 id="preview-title">', esc(p.title), '</h2>', media,
      '<p>', esc(p.description), '</p>',
      p.role ? '<p><strong>Role:</strong> ' + esc(p.role) + '</p>' : '',
      p.status ? '<p><strong>Status:</strong> ' + esc(p.status) + '</p>' : '',
      '<div class="preview-links">', links, '</div>'
    ].join('');
    m.classList.add('open');
    document.body.classList.add('no-scroll');
    const v = m.querySelector('video');
    if (v) v.play().catch(() => {});
    m.querySelector('[data-close]').focus();
  }

  function close() {
    const m = document.getElementById('project-preview');
    if (!m) return;
    m.querySelectorAll('iframe').forEach(x => x.src = 'about:blank');
    m.querySelectorAll('video').forEach(x => {
      x.pause();
      x.removeAttribute('src');
      x.load()
    });
    m.classList.remove('open');
    document.body.classList.remove('no-scroll')
  }
})();

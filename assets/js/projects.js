(async function() {
  const home = document.getElementById('featured-projects'),
    all = document.getElementById('all-projects'),
    technical = document.getElementById('technical-projects'),
    targets = [
      {element: home, filter: p => p.featured},
      {element: all, filter: p => !p.featured && p.id !== 'astart-pathfinding'},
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
      const back = element === home ? '#Works' : element === technical ? '#technical-projects' : '#all-projects';
      element.innerHTML = selected.map(p => {
        const img = p.image || p.screenshots?.[0] || '';
        const native = p.id === 'vuedk' ? 'works.html#project-1' :
          p.id === 'vudk' ? 'works.html#project-2' : p.panel ? 'index.html#' + p.panel : '';
        const detail = 'project-detail-' + p.id;
        const href = native ? native.replace(home ? /^index\.html(?=#)/ : /^works\.html(?=#)/, '') : '#' + detail;
        if (!native) mountDetail(p, detail, back);
        const framework = p.id === 'vuedk' || p.id === 'vudk';
        return [
          '<div class="col d-flex justify-content-center"><article class="card project-card flex-fill" role="group"',
          ' aria-label="', esc(p.title), ' project card" data-project="', esc(p.id), '">',
          img ? '<img class="project-img' + (framework ? ' project-img-contained' : '') + '" src="' + esc(img) + '" alt="' + esc(p.title) + '" loading="lazy">' : '<div class="project-placeholder" aria-hidden="true"></div>',
          '<div class="card-content project-card">',
          '<h2>', esc(p.title), '</h2><p>', esc(p.description), '</p>',
          '<a href="', esc(href), '" class="button fnd-out" data-open>Find out more<span class="material-symbols-outlined" aria-hidden="true">arrow_right_alt</span></a>',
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
          if (!e.target.closest('a')) card.querySelector('[data-open]').click();
        });
      });
    });
  } catch (e) {
    targets.forEach(x => x.element.innerHTML = '<p class="text-white">Projects could not be loaded.</p>')
  }

  function safeUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, document.baseURI);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch { return ''; }
  }

  function mountDetail(p, id, back) {
    if (document.getElementById(id)) return;
    const element = document.createElement('div');
    element.className = 'panel dynamic-project-panel';
    element.id = id;
    element.setAttribute('aria-labelledby', id + '-title');
    const video = safeUrl(p.gameplay);
    const cover = safeUrl(p.screenshots?.[0] || p.image);
    const media = video && /\.mp4(?:\?|$)/i.test(video) ?
      '<video class="project-video" controls playsinline preload="none"' +
      (cover ? ' poster="' + esc(cover) + '"' : '') + ' src="' + esc(video) + '"></video>' :
      video && /^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\//i.test(video) ?
      '<iframe class="project-video" loading="lazy" src="' + esc(video) + '" title="' + esc(p.title) +
      ' gameplay" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>' :
      cover ? '<img class="project-video project-detail-cover" loading="lazy" src="' + esc(cover) +
      '" alt="' + esc(p.title) + ' cover">' : '';
    const sections = (p.contributions || []).filter(s => s.title && s.bullets?.length);
    const links = (p.links || []).map(safeUrl).filter(Boolean).map(url => {
      const hostname = new URL(url).hostname;
      const label = hostname === 'github.com' ? 'GitHub repository' :
        hostname === 'store.steampowered.com' ? (url.includes('_Demo') ? 'Play the Steam demo' : 'View on Steam') :
        hostname.endsWith('.itch.io') ? 'View on itch.io' : 'Project link';
      const icon = hostname === 'store.steampowered.com' ? 'assets/images/Logo/steam_logo.png' :
        hostname.endsWith('.itch.io') ? 'assets/images/Logo/itch-logo.png' :
        hostname === 'github.com' ? 'assets/images/Logo/github-white-icon.png' : '';
      return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(label) + '">' +
        (icon ? '<img src="' + icon + '" alt="' + esc(label) + '" class="logo-link project-logo-link">' :
          '<span class="material-symbols-outlined" aria-hidden="true">open_in_new</span>') + '</a>';
    }).join('');
    const shots = (p.screenshots || []).map(safeUrl).filter(Boolean);
    element.innerHTML = [
      '<div class="panel__content">',
      '<a href="' + back + '" class="project-back-btn"><span class="material-symbols-outlined" aria-hidden="true">arrow_left_alt</span> Go Back</a>',
      '<h1 class="visually-hidden" id="' + id + '-title">' + esc(p.title) + '</h1>',
      media, '<div class="project-info-row"><div class="project-about"><h4>About</h4><p>' + esc(p.description) + '</p></div>',
      '<div class="project-details"><h4>Info</h4><ul>',
      p.role ? '<li><span class="material-symbols-outlined">badge</span>' + esc(p.role) + '</li>' : '',
      p.status ? '<li><span class="material-symbols-outlined">schedule</span>' + esc(p.status) + '</li>' : '',
      links ? '<li><span class="material-symbols-outlined">link</span><div class="d-flex align-items-center project-links-box">' + links + '</div></li>' : '',
      '</ul></div></div>',
      ...sections.map(s => '<div class="project-section"><div class="project-section-content">' +
        '<div class="project-section-title">' + esc(s.title) + '</div><ul>' +
        s.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul></div></div>'),
      shots.length > 1 ? '<div class="project-section"><div class="project-section-content"><div class="project-section-title">Media</div>' +
        '<div class="preview-gallery">' + shots.map(url => '<img loading="lazy" src="' + esc(url) +
          '" alt="' + esc(p.title) + ' screenshot">').join('') + '</div></div></div>' : '',
      '</div>'
    ].join('');
    document.body.append(element);
  }

  const steamTrailer = document.querySelector('.project-trailer');
  if (steamTrailer) {
    const video = steamTrailer.querySelector('[data-steam-hls]');
    const play = steamTrailer.querySelector('[data-load-trailer]');
    const status = steamTrailer.querySelector('[role=status]');
    let player;
    const fail = () => {
      player?.destroy();
      player = null;
      status.textContent = 'The trailer is available on Steam.';
      play.disabled = false;
      play.hidden = false;
    };
    const ready = () => {
      play.hidden = true;
      status.textContent = '';
      video.play().catch(() => video.focus());
    };
    const loadHls = () => new Promise((resolve, reject) => {
      if (window.Hls) return resolve(window.Hls);
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.light.min.js';
      script.integrity = 'sha384-/BeMujhYypqhHfF/9NoUd/mu4azOqthJxhAorPzxz/v+J/NBslwnsuXAKDjKNGMv';
      script.crossOrigin = 'anonymous';
      script.onload = () => window.Hls ? resolve(window.Hls) : reject(Error('HLS unavailable'));
      script.onerror = reject;
      document.head.append(script);
    });
    play.addEventListener('click', async () => {
      play.disabled = true;
      status.textContent = 'Loading trailer…';
      const source = video.dataset.steamHls;
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = source;
        video.addEventListener('error', fail, { once: true });
        ready();
        return;
      }
      try {
        const Hls = await loadHls();
        if (!Hls.isSupported()) return fail();
        player = new Hls({ enableWorker: false });
        player.on(Hls.Events.MANIFEST_PARSED, ready);
        player.on(Hls.Events.ERROR, (_, error) => { if (error.fatal) fail(); });
        player.loadSource(source);
        player.attachMedia(video);
      } catch { fail(); }
    });
    window.addEventListener('hashchange', () => { if (location.hash !== '#project-1') video.pause(); });
  }

  window.addEventListener('hashchange', () => {
    document.querySelectorAll('.dynamic-project-panel video').forEach(video => {
      if ('#' + video.closest('.dynamic-project-panel').id !== location.hash) video.pause();
    });
  });
})();

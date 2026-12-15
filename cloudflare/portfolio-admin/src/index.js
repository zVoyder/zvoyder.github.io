const API = 'https://api.github.com',
  PATH = 'data/projects.json',
  COOKIE = 'portfolio_session';
export default {
  async fetch(req, e) {
    try {
      return await route(req, e)
    } catch (err) {
      return reply({
        error: err.message || 'Internal error'
      }, 500, e)
    }
  }
};
async function route(r, e) {
  const u = new URL(r.url);
  if (u.pathname === '/auth/login') return login(r, e);
  if (u.pathname === '/auth/callback') return callback(r, e);
  if (u.pathname === '/api/session') return apiSession(r, e);
  if (u.pathname === '/api/projects' && r.method === 'GET') return projects(r, e);
  if (u.pathname === '/api/projects/pr' && r.method === 'POST') return makePR(r, e);
  if (u.pathname === '/auth/logout' && r.method === 'POST') return logout(r, e);
  if (u.pathname === '/' || u.pathname === '/admin') return page(r, e);
  return new Response('Not found', {
    status: 404
  })
}

function reply(x, s, e, extra = {}) {
  return Response.json(x, {
    status: s,
    headers: {
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': e.ALLOWED_ORIGIN,
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin',
      ...extra
    }
  })
}

function ck(v, n) {
  return 'portfolio_session=' + v + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + n
}

function origin(r, e) {
  return r.headers.get('Origin') === e.ALLOWED_ORIGIN
}
async function login(r, e) {
  if (r.headers.get('Origin') && !origin(r, e)) return new Response('Forbidden', {
    status: 403
  });
  let state = rand(),
    ver = rand();
  await e.SESSIONS.put('o:' + state, ver, {
    expirationTtl: 600
  });
  let q = new URLSearchParams({
    client_id: e.OAUTH_CLIENT_ID,
    redirect_uri: e.ALLOWED_ORIGIN + '/auth/callback',
    scope: 'read:user',
    state,
    code_challenge: await sha(ver),
    code_challenge_method: 'S256'
  });
  return Response.redirect('https://github.com/login/oauth/authorize?' + q, 302)
}
async function callback(r, e) {
  let u = new URL(r.url),
    st = u.searchParams.get('state'),
    code = u.searchParams.get('code'),
    ver = st && await e.SESSIONS.get('o:' + st);
  if (!ver || !code) return new Response('Invalid OAuth state', {
    status: 400
  });
  await e.SESSIONS.delete('o:' + st);
  let t = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      client_id: e.OAUTH_CLIENT_ID,
      client_secret: e.OAUTH_CLIENT_SECRET,
      code,
      redirect_uri: e.ALLOWED_ORIGIN + '/auth/callback',
      code_verifier: ver
    })
  }).then(x => x.json());
  if (!t.access_token) return new Response('OAuth failed', {
    status: 401
  });
  let user = await fetch(API + '/user', {
    headers: {
      Authorization: 'Bearer ' + t.access_token,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'portfolio-admin'
    }
  }).then(x => x.json());
  if (user.login?.toLowerCase() !== e.GITHUB_OWNER.toLowerCase()) return new Response('Owner access only', {
    status: 403
  });
  let sid = rand(),
    csrf = rand();
  await e.SESSIONS.put('s:' + sid, JSON.stringify({
    login: user.login,
    csrf
  }), {
    expirationTtl: 28800
  });
  return new Response('', {
    status: 302,
    headers: {
      Location: e.ALLOWED_ORIGIN + '/',
      'Set-Cookie': ck(sid, 28800),
      'Cache-Control': 'no-store'
    }
  })
}
async function sess(r, e) {
  let id = (r.headers.get('Cookie') || '').match(/portfolio_session=([^;]+)/)?.[1];
  if (!id) return null;
  let x = await e.SESSIONS.get('s:' + id, 'json');
  return x ? {
    ...x,
    id
  } : null
}
async function apiSession(r, e) {
  let s = await sess(r, e);
  return s ? reply({
    login: s.login,
    csrf: s.csrf
  }, 200, e) : reply({
    error: 'Please sign in'
  }, 401, e)
}

function csrf(r, e, s) {
  return origin(r, e) && r.headers.get('X-CSRF-Token') === s.csrf
}
async function logout(r, e) {
  let s = await sess(r, e);
  if (s && !csrf(r, e, s)) return reply({
    error: 'CSRF rejected'
  }, 403, e);
  if (s) await e.SESSIONS.delete('s:' + s.id);
  return reply({
    ok: true
  }, 200, e, {
    'Set-Cookie': ck('', 0)
  })
}
async function projects(r, e) {
  if (!await sess(r, e)) return reply({
    error: 'Sign in required'
  }, 401, e);
  let t = await appToken(e),
    f = await gh('/repos/' + e.GITHUB_OWNER + '/' + e.GITHUB_REPO + '/contents/' + PATH + '?ref=main', t);
  if (!f.content) return reply({
    error: 'Project data could not be read'
  }, 502, e);
  return reply({
    projects: JSON.parse(atob(f.content.replace(/\n/g, '')))
  }, 200, e)
}
async function makePR(r, e) {
  let s = await sess(r, e);
  if (!s) return reply({
    error: 'Sign in required'
  }, 401, e);
  if (!csrf(r, e, s)) return reply({
    error: 'CSRF rejected'
  }, 403, e);
  let b = await r.json().catch(() => ({})),
    a = b.projects;
  if (!Array.isArray(a) || a.length > 100) return reply({
    error: 'Project list invalid'
  }, 400, e);
  let ids = new Set();
  for (let p of a) {
    const invalid = !p || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(p.id || '') ||
      ids.has(p.id) || !p.title || p.title.length > 120 ||
      typeof p.description !== 'string' || typeof p.featured !== 'boolean' ||
      !Array.isArray(p.links) || !Array.isArray(p.screenshots);
    if (invalid) return reply({
      error: 'Project fields invalid'
    }, 400, e);
    ids.add(p.id);
    for (let x of [p.image, p.gif, p.gameplay, ...p.links, ...p.screenshots])
      if (x && !safe(x)) return reply({
        error: 'Only HTTPS media URLs and local asset paths are allowed'
      }, 400, e)
  }
  let t = await appToken(e),
    repo = '/repos/' + e.GITHUB_OWNER + '/' + e.GITHUB_REPO,
    base = await gh(repo + '/git/ref/heads/main', t);
  if (!base.object?.sha) return reply({
    error: 'Cannot read main'
  }, 502, e);
  let branch = 'portfolio/edit-' + Date.now(),
    ref = await post(repo + '/git/refs', t, {
      ref: 'refs/heads/' + branch,
      sha: base.object.sha
    });
  if (!ref.ref) return reply({
    error: 'Cannot create branch'
  }, 502, e);
  let f = await gh(repo + '/contents/' + PATH + '?ref=main', t),
    commit = await put(repo + '/contents/' + PATH, t, {
      message: 'Update portfolio projects',
      content: btoa(unescape(encodeURIComponent(JSON.stringify(a, null, 2) + '\n'))),
      branch,
      sha: f.sha
    });
  if (!commit.commit) return reply({
    error: 'Cannot save project data'
  }, 502, e);
  let pr = await post(repo + '/pulls', t, {
    title: 'Update portfolio projects',
    head: branch,
    base: 'main',
    body: 'Portfolio changes by @' + s.login + '. Review project media and copy before merging.'
  });
  return pr.html_url ? reply({
    url: pr.html_url,
    number: pr.number
  }, 201, e) : reply({
    error: pr.message || 'Cannot open pull request'
  }, 502, e)
}

function safe(x) {
  return typeof x === 'string' && (x.startsWith('https://') || /^[\w./-]+\.(png|jpe?g|gif|webp|mp4|webm)$/i.test(x)) && !x.startsWith('//')
}

function rand() {
  let b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, '').slice(0, 43)
}
async function sha(s) {
  let b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function ghHeaders(t) {
  return {
    Authorization: 'Bearer ' + t,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'portfolio-admin'
  }
}
async function gh(p, t) {
  return fetch(API + p, {
    headers: ghHeaders(t)
  }).then(r => r.json())
}
async function post(p, t, b) {
  return fetch(API + p, {
    method: 'POST',
    headers: {
      ...ghHeaders(t),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(b)
  }).then(r => r.json())
}
async function put(p, t, b) {
  return fetch(API + p, {
    method: 'PUT',
    headers: {
      ...ghHeaders(t),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(b)
  }).then(r => r.json())
}

function pem(s) {
  return Uint8Array.from(atob(s.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), c => c.charCodeAt(0))
}

function derLength(n) {
  if (n < 128) return [n];
  const bytes = [];
  while (n) {
    bytes.unshift(n & 255);
    n >>>= 8;
  }
  return [128 | bytes.length, ...bytes];
}

function privateKeyDer(pemText) {
  const der = pem(pemText);
  if (!pemText.includes('BEGIN RSA PRIVATE KEY')) return der;
  const algorithm = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const octets = [0x04, ...derLength(der.length), ...der];
  const body = [0x02, 0x01, 0x00, ...algorithm, ...octets];
  return Uint8Array.from([0x30, ...derLength(body.length), ...body]);
}
async function appToken(e) {
  let key = await crypto.subtle.importKey('pkcs8', privateKeyDer(e.GITHUB_APP_PRIVATE_KEY), {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256'
    }, false, ['sign']),
    now = Math.floor(Date.now() / 1000),
    enc = x => btoa(JSON.stringify(x)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'),
    h = enc({
      alg: 'RS256',
      typ: 'JWT'
    }),
    p = enc({
      iat: now - 30,
      exp: now + 540,
      iss: e.GITHUB_APP_ID
    }),
    sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + p)),
    jwt = h + '.' + p + '.' + btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'),
    r = await fetch(API + '/app/installations/' + e.GITHUB_INSTALLATION_ID + '/access_tokens', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + jwt,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    }),
    d = await r.json();
  if (!d.token) throw Error('GitHub App authentication failed');
  return d.token
}
async function page(r, e) {
  if (!await sess(r, e)) return Response.redirect(e.ALLOWED_ORIGIN + '/auth/login', 302);
  let a = await e.ASSETS.fetch(new Request(new URL('/index.html', r.url), r));
  let h = new Headers(a.headers);
  h.set('Cache-Control', 'no-store');
  h.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'no-referrer');
  return new Response(a.body, {
    status: a.status,
    headers: h
  })
}

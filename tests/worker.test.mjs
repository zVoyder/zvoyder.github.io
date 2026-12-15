import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateKeyPairSync,
  verify
} from 'node:crypto';
import worker from '../cloudflare/portfolio-admin/src/index.js';

function kv(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    async get(k, kind) {
      let v = m.get(k);
      return kind === 'json' && typeof v === 'string' ? JSON.parse(v) : v ?? null
    },
    async put(k, v) {
      m.set(k, v)
    },
    async delete(k) {
      m.delete(k)
    }
  }
}
const origin = 'https://portfolio-admin.example.workers.dev';
test('panel and project API reject unauthenticated visitors', async () => {
  const env = {
    ALLOWED_ORIGIN: origin,
    SESSIONS: kv()
  };
  let r = await worker.fetch(new Request(origin + '/admin'), env);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), origin + '/auth/login');
  r = await worker.fetch(new Request(origin + '/api/projects'), env);
  assert.equal(r.status, 401);
});
test('CSRF token is required before a project PR can be created', async () => {
  const env = {
    ALLOWED_ORIGIN: origin,
    SESSIONS: kv({
      's:abc': JSON.stringify({
        login: 'zVoyder',
        csrf: 'expected'
      })
    })
  };
  const r = await worker.fetch(new Request(origin + '/api/projects/pr', {
    method: 'POST',
    headers: {
      Cookie: 'portfolio_session=abc',
      Origin: origin,
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'wrong'
    },
    body: JSON.stringify({
      projects: []
    })
  }), env);
  assert.equal(r.status, 403);
});
test('OAuth callback rejects accounts other than the repository owner', async (t) => {
  const records = new Map([
    ['o:known-state', 'code-verifier']
  ]);
  const sessions = {
    async get(k, kind) {
      let v = records.get(k);
      return kind === 'json' && typeof v === 'string' ? JSON.parse(v) : v ?? null
    },
    async put(k, v) {
      records.set(k, v)
    },
    async delete(k) {
      records.delete(k)
    }
  };
  const env = {
    ALLOWED_ORIGIN: origin,
    GITHUB_OWNER: 'zVoyder',
    OAUTH_CLIENT_ID: 'client-id',
    OAUTH_CLIENT_SECRET: 'secret',
    SESSIONS: sessions
  };
  const old = globalThis.fetch;
  t.after(() => globalThis.fetch = old);
  globalThis.fetch = async (url) => String(url).includes('access_token') ? Response.json({
    access_token: 'oauth-token'
  }) : Response.json({
    login: 'someone-else'
  });
  const r = await worker.fetch(new Request(origin + '/auth/callback?state=known-state&code=sample-code'), env);
  assert.equal(r.status, 403);
  assert.equal([...records.keys()].some(k => k.startsWith('s:')), false);
});
test('valid owner session creates an isolated branch commit and PR', async (t) => {
  const {
    privateKey,
    publicKey
  } = generateKeyPairSync('rsa', {
    modulusLength: 2048
  });
  const key = privateKey.export({
    type: 'pkcs1',
    format: 'pem'
  });
  const env = {
    ALLOWED_ORIGIN: origin,
    GITHUB_OWNER: 'zVoyder',
    GITHUB_REPO: 'zvoyder.github.io',
    GITHUB_APP_ID: '123',
    GITHUB_INSTALLATION_ID: '456',
    GITHUB_APP_PRIVATE_KEY: key,
    SESSIONS: kv({
      's:abc': JSON.stringify({
        login: 'zVoyder',
        csrf: 'csrf'
      })
    })
  };
  const old = globalThis.fetch;
  t.after(() => globalThis.fetch = old);
  globalThis.fetch = async (url, init = {}) => {
    let u = String(url),
      method = init.method || 'GET';
    if (u.includes('/app/installations/456/access_tokens')) {
      let jwt = init.headers.Authorization.slice(7),
        parts = jwt.split('.');
      assert.equal(JSON.parse(Buffer.from(parts[0], 'base64url')).alg, 'RS256');
      assert.equal(verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), publicKey, Buffer.from(parts[2], 'base64url')), true);
      return Response.json({
        token: 'installation-token'
      })
    }
    if (u.endsWith('/git/ref/heads/main')) return Response.json({
      object: {
        sha: 'base-sha'
      }
    });
    if (u.endsWith('/git/refs') && method === 'POST') return Response.json({
      ref: 'refs/heads/portfolio/edit-test'
    });
    if (u.includes('/contents/data/projects.json?ref=main')) return Response.json({
      sha: 'blob-sha'
    });
    if (u.includes('/contents/data/projects.json') && method === 'PUT') return Response.json({
      commit: {
        sha: 'commit-sha'
      }
    });
    if (u.endsWith('/pulls') && method === 'POST') return Response.json({
      html_url: 'https://github.com/zVoyder/zvoyder.github.io/pull/999',
      number: 999
    });
    throw Error('Unexpected mocked GitHub request ' + method + ' ' + u)
  };
  const project = {
    id: 'test-game',
    title: 'Test Game',
    description: 'Test description',
    image: 'cover.jpg',
    gif: 'hover.gif',
    gameplay: 'https://youtu.be/example',
    links: ['https://example.com'],
    screenshots: [],
    featured: true
  };
  const r = await worker.fetch(new Request(origin + '/api/projects/pr', {
    method: 'POST',
    headers: {
      Cookie: 'portfolio_session=abc',
      Origin: origin,
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'csrf'
    },
    body: JSON.stringify({
      projects: [project]
    })
  }), env);
  assert.equal(r.status, 201);
  assert.equal((await r.json()).url, 'https://github.com/zVoyder/zvoyder.github.io/pull/999');
});
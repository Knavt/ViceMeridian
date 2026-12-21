// Leonida Map — Private Cloudflare Worker Proxy backed by GitHub Private Repo + Releases
// 100% GRATIS (sin R2, sin tarjeta de crédito, 100.000 req/día gratis).
// Protegido con clave privada `API_KEY` (Worker Secret) y lee el repo privado usando `GH_TOKEN` (Worker Secret).
// Si algún día hacés público el repo de GitHub, sigue funcionando idéntico sin tocar nada.

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.apk': 'application/vnd.android.package-archive',
  '.exe': 'application/octet-stream',
};

function guessMime(path) {
  const i = path.lastIndexOf('.');
  return i >= 0 ? (MIME[path.slice(i).toLowerCase()] || 'application/octet-stream') : 'application/octet-stream';
}

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Leonida-Key',
    'Access-Control-Allow-Private-Network': 'true',
    ...extra,
  };
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

function checkAuth(request, url, env) {
  const expected = env.API_KEY;
  if (!expected) return false;
  const provided = request.headers.get('X-Leonida-Key') || url.searchParams.get('key') || '';
  return timingSafeEqualStr(provided, expected);
}

function ghHeaders(env, accept = 'application/vnd.github+json') {
  const h = {
    'User-Agent': 'LeonidaMapUpdater/1.5',
    'Accept': accept,
  };
  if (env.GH_TOKEN) h['Authorization'] = `Bearer ${env.GH_TOKEN}`;
  return h;
}

async function fetchRepoRaw(env, repoPath, cacheControl = 'public, max-age=3600') {
  const rawUrl = `https://raw.githubusercontent.com/${env.GH_OWNER}/${env.GH_REPO}/${env.GH_BRANCH || 'main'}/${repoPath}`;
  const res = await fetch(rawUrl, { headers: ghHeaders(env, '*/*') });
  if (!res.ok) {
    return new Response('Not found', { status: res.status === 404 ? 404 : 502, headers: corsHeaders() });
  }
  return new Response(res.body, {
    status: 200,
    headers: corsHeaders({
      'Content-Type': guessMime(repoPath),
      'Cache-Control': cacheControl,
    }),
  });
}

async function fetchReleaseAsset(env, assetName, opts = {}) {
  const tag = env.GH_RELEASE_TAG || 'latest';
  const relApi = tag === 'latest'
    ? `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/releases/latest`
    : `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/releases/tags/${encodeURIComponent(tag)}`;

  const relRes = await fetch(relApi, { headers: ghHeaders(env) });
  if (!relRes.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: `GitHub Release no encontrado (${relRes.status})` }),
      { status: 404, headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8' }) }
    );
  }
  const rel = await relRes.json();
  const asset = (rel.assets || []).find(a => a.name === assetName);
  if (!asset) {
    return new Response('Asset not found', { status: 404, headers: corsHeaders() });
  }

  // GitHub API returns a 302 redirect to a signed Azure/AWS blob URL when Accept: application/octet-stream
  const assetRes = await fetch(asset.url, {
    headers: ghHeaders(env, 'application/octet-stream'),
    redirect: 'manual',
  });

  let finalRes = assetRes;
  if (assetRes.status >= 300 && assetRes.status < 400) {
    const loc = assetRes.headers.get('location');
    if (loc) {
      // Do NOT send Authorization header to the signed blob storage URL
      finalRes = await fetch(loc);
    }
  }
  if (!finalRes.ok) {
    return new Response('Error descargando asset', { status: 502, headers: corsHeaders() });
  }

  const headers = new Headers(corsHeaders({
    'Content-Type': opts.contentType || guessMime(assetName),
    'Cache-Control': opts.cacheControl || 'no-cache',
  }));
  if (asset.size) headers.set('Content-Length', String(asset.size));
  if (opts.downloadName) {
    headers.set('Content-Disposition', `attachment; filename="${opts.downloadName}"`);
  }
  return new Response(finalRes.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders() });
    }

    // Public showcase landing page & images at / and /presentacion (no private key needed!)
    if (p === '/' || p === '/presentacion' || p === '/presentacion/') {
      const res = await fetchRepoRaw(env, 'docs/index.html', 'no-cache');
      if (!res.ok) return res;
      let html = await res.text();
      html = html.replace(/(src|href)="img\//g, '$1="/presentacion/img/');
      html = html.replace(/'img\/(shot_[^'\s]+|ref_[^'\s]+|logo\.png)'/g, `'/presentacion/img/$1'`);
      return new Response(html, {
        status: 200,
        headers: corsHeaders({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }),
      });
    }

    if (p.startsWith('/presentacion/img/')) {
      const fn = decodeURIComponent(p.slice('/presentacion/img/'.length)).replace(/^\/+/, '');
      if (!fn || fn.includes('..')) return new Response('Forbidden', { status: 403, headers: corsHeaders() });
      return fetchRepoRaw(env, 'docs/img/' + fn, 'public, max-age=86400');
    }

    // All API, data, mobile UI and direct binary downloads stay protected behind API_KEY
    if (!checkAuth(request, url, env)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Clave privada inválida o faltante (X-Leonida-Key o ?key=)' }),
        { status: 403, headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8' }) }
      );
    }

    if (p === '/api/ping') {
      return new Response(
        JSON.stringify({
          ok: true,
          app: 'Leonida Cloud Updater (GitHub + Cloudflare)',
          cloud: true,
          server_url: url.origin,
        }),
        { status: 200, headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }) }
      );
    }

    if (p === '/api/manifest') {
      const res = await fetchReleaseAsset(env, 'manifest.json', { contentType: 'application/json; charset=utf-8' });
      if (!res.ok) return res;
      let txt = await res.text();
      try {
        const j = JSON.parse(txt);
        j.server_url = url.origin;
        j.cloud = true;
        txt = JSON.stringify(j);
      } catch {}
      return new Response(txt, {
        status: 200,
        headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }),
      });
    }

    if (p === '/ui/mobile/index.html' || p === '/mobile' || p === '/mobile/') {
      return fetchRepoRaw(env, 'data/mobile_ui.html', 'no-cache');
    }

    if (p === '/download/desktop') {
      return fetchReleaseAsset(env, 'LeonidaMap-Desktop.exe', {
        contentType: 'application/octet-stream',
        downloadName: 'Leonida Map - Mapa Interactivo.exe',
      });
    }

    if (p === '/download/installer' || p === '/download/windows-zip') {
      return fetchReleaseAsset(env, 'LeonidaMap-Setup.exe', {
        contentType: 'application/octet-stream',
        downloadName: 'Leonida Map - Instalador.exe',
      });
    }

    if (p === '/download/android') {
      return fetchReleaseAsset(env, 'LeonidaMap-Android.apk', {
        contentType: 'application/vnd.android.package-archive',
        downloadName: 'Leonida Map - Mapa Interactivo.apk',
      });
    }

    if (p.startsWith('/data/')) {
      const rel = decodeURIComponent(p.slice('/data/'.length)).replace(/^\/+/, '');
      if (!rel || rel.includes('..')) return new Response('Forbidden', { status: 403, headers: corsHeaders() });
      return fetchRepoRaw(env, 'data/' + rel, rel.endsWith('.json') ? 'no-cache' : 'public, max-age=86400');
    }

    return new Response('Not found', { status: 404, headers: corsHeaders() });
  },
};

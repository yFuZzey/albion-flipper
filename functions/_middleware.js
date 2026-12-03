// Portão de acesso do Mercador de Flips: só entra quem está na guild do Discord.
// Roda no Cloudflare Pages (Functions). Variáveis do projeto:
//   DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET  (app do Discord Developer Portal)
//   DISCORD_GUILD_ID                          (ID do servidor)
//   DISCORD_ROLE_IDS   opcional: IDs de cargos aceitos, separados por vírgula
//   DISCORD_INVITE     opcional: link de convite mostrado para quem não está na guild
//   SESSION_SECRET     texto aleatório longo (assina o cookie de sessão)
const API = 'https://discord.com/api/v10';
const SESSION_HOURS = 24;
const COOKIE = 'mf_s', STATE = 'mf_st';
const HAD_ON = 'mf_had=1; Path=/; Max-Age=31536000; Secure; SameSite=Lax', HAD_OFF = 'mf_had=; Path=/; Max-Age=0; Secure; SameSite=Lax';
const enc = new TextEncoder();

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const keyCache = new Map();
async function hmacKey(secret) {
  if (!keyCache.has(secret)) keyCache.set(secret, crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));
  return keyCache.get(secret);
}
export async function signSession(data, secret) {
  const body = b64u(enc.encode(JSON.stringify(data)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
  return body + '.' + b64u(sig);
}
export async function readSession(token, secret) {
  if (!token || !secret) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return data && data.x > Date.now() ? data : null;
  } catch { return null; }
}
function cookies(req) {
  const out = {};
  for (const p of (req.headers.get('Cookie') || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  }
  return out;
}
const setCookie = (name, val, maxAge, path = '/') => `${name}=${encodeURIComponent(val)}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)[^\s\\]*$/.test(n) && !n.startsWith('/auth/') ? n : '/');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function page(title, msg, { button = true, next = '/', invite = '', status = 200, auto = false, cookies: extra = [] } = {}) {
  const href = `/auth/login?next=${encodeURIComponent(next)}`;
  const autoHref = `${href}&silent=1`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} · Mercador de Flips</title>${auto ? `<meta http-equiv="refresh" content="0;url=${esc(autoHref)}">` : ''}
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2a1f16;font:17px/1.5 Georgia,serif;color:#2a1a0c}
.c{max-width:420px;margin:20px;padding:28px 26px;border-radius:14px;background:linear-gradient(#f4e8cc,#e3cb9c);border:2px solid #8a6a43;box-shadow:0 10px 40px rgba(0,0,0,.5);text-align:center}
h1{margin:0 0 6px;font-size:26px;color:#36220f}p{margin:10px 0}.b{display:inline-flex;align-items:center;gap:10px;margin-top:12px;padding:12px 20px;border-radius:9px;background:#5865f2;color:#fff;font:700 17px system-ui,sans-serif;text-decoration:none}
.b:hover{background:#4752c4}.l{color:#5865f2;font-weight:700}small{color:#6b5236}</style></head><body><main class="c">
<h1>Mercador de Flips</h1><p>${msg}</p>
${button ? `<a class="b" href="${esc(href)}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1A19.9 19.9 0 0 0 6.2 21l1.3-2a13 13 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.7-3.5-13.7ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>Entrar com Discord</a>` : ''}
${invite ? `<p><a class="l" href="${esc(invite)}" rel="noopener">Entrar na guild pelo convite</a></p>` : ''}
<p><small>O site só vê seu nome no Discord e se você está na guild.</small></p></main></body></html>`;
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  for (const c of extra) h.append('Set-Cookie', c);
  return new Response(html, { status, headers: h });
}
const redirect = (to, headers = []) => {
  const h = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  for (const c of headers) h.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers: h });
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function configOk(env) {
  return env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET && env.DISCORD_GUILD_ID && env.SESSION_SECRET && env.SESSION_SECRET.length >= 24;
}

async function login(url, env) {
  const st = b64u(crypto.getRandomValues(new Uint8Array(18)));
  const next = safeNext(url.searchParams.get('next'));
  const silent = url.searchParams.get('silent') === '1';
  const q = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID, response_type: 'code', redirect_uri: `${url.origin}/auth/callback`,
    scope: 'identify guilds.members.read', state: st,
  });
  if (silent) q.set('prompt', 'none'); // quem já autorizou volta sem ver a tela do Discord
  return redirect(`https://discord.com/oauth2/authorize?${q}`, [setCookie(STATE, `${st}|${next}|${silent ? 1 : 0}`, 600, '/auth/')]);
}

async function callback(req, url, env) {
  const parts = (cookies(req)[STATE] || '').split('|');
  const st = parts[0], silent = parts.length > 2 ? parts[parts.length - 1] : '0', next = parts.slice(1, parts.length > 2 ? -1 : undefined).join('|');
  const clear = setCookie(STATE, '', 0, '/auth/');
  if (url.searchParams.get('error')) {
    // falha na volta automática: mostra o botão e não tenta sozinho de novo
    if (silent === '1') return page('Entrar', 'O site é só para quem está na guild do Discord.', { next: safeNext(next), cookies: [clear, HAD_OFF] });
    return page('Login cancelado', 'Você cancelou o login no Discord. Para usar o site, entre com a sua conta.', { next: safeNext(next), cookies: [clear] });
  }
  const code = url.searchParams.get('code');
  if (!code || !st || url.searchParams.get('state') !== st) return page('Tente de novo', 'O login expirou ou veio de outra aba. Tente entrar de novo.', { next: safeNext(next), status: 400 });
  const tok = await fetch(`${API}/oauth2/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: `${url.origin}/auth/callback` }),
  });
  if (!tok.ok) return page('Erro no Discord', 'O Discord não confirmou o login agora. Tente de novo em instantes.', { next: safeNext(next), status: 502 });
  const { access_token: at } = await tok.json();
  const auth = { Authorization: `Bearer ${at}` };
  const mr = await fetch(`${API}/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`, { headers: auth });
  if (mr.status === 429 || mr.status >= 500) return page('Discord ocupado', 'O Discord pediu uma pausa. Espere alguns segundos e tente de novo.', { next: safeNext(next), status: 503 });
  if (!mr.ok) return page('Só para a guild', 'Sua conta do Discord não está na guild. Entre na guild e tente de novo.', { next: safeNext(next), invite: env.DISCORD_INVITE || '', status: 403 });
  const m = await mr.json();
  const roles = (env.DISCORD_ROLE_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (roles.length && !(m.roles || []).some((r) => roles.includes(r))) return page('Sem o cargo', 'Você está na guild, mas ainda não tem o cargo que libera o site. Fale com a staff.', { next: safeNext(next), status: 403 });
  let u = m.user;
  if (!u) { const ur = await fetch(`${API}/users/@me`, { headers: auth }); u = ur.ok ? await ur.json() : {}; }
  const sess = { i: String(u.id || ''), n: String(m.nick || u.global_name || u.username || 'membro').slice(0, 40), a: u.avatar || '', x: Date.now() + SESSION_HOURS * 3600e3 };
  if (!sess.i) return page('Erro no Discord', 'Não consegui ler sua conta do Discord. Tente de novo.', { next: safeNext(next), status: 502 });
  const tokn = await signSession(sess, env.SESSION_SECRET);
  return redirect(safeNext(next), [clear, setCookie(COOKIE, tokn, SESSION_HOURS * 3600), HAD_ON]);
}

export async function onRequest(context) {
  const { request: req, env, next, data } = context;
  const url = new URL(req.url);
  const p = url.pathname;
  if (!configOk(env)) return page('Configuração pendente', 'O login com Discord ainda não foi configurado neste site.', { button: false, status: 503 });
  if (p === '/auth/login') return login(url, env);
  if (p === '/auth/callback') return callback(req, url, env);
  if (p === '/auth/logout') return redirect('/auth/saiu', [setCookie(COOKIE, '', 0), HAD_OFF]);
  if (p === '/auth/saiu') return page('Você saiu', 'Você saiu do Mercador de Flips neste navegador.');
  const sess = await readSession(cookies(req)[COOKIE], env.SESSION_SECRET);
  if (p === '/auth/me') return sess ? json({ id: sess.i, name: sess.n, avatar: sess.a, exp: sess.x }) : json({ error: 'login' }, 401);
  if (!sess) {
    if (p.startsWith('/api/')) return json({ error: 'login' }, 401);
    const back = safeNext(p + url.search);
    // quem já entrou antes volta direto (o Discord pula a tela de permissão)
    const had = cookies(req)['mf_had'] === '1';
    return page('Entrar', 'O site é só para quem está na guild do Discord.', { next: back, auto: had });
  }
  data.user = sess;
  const res = await next();
  if (!(res.headers.get('Content-Type') || '').includes('text/html')) return res;
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  return out;
}

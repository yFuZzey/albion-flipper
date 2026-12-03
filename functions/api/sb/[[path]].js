// Ponte para o banco (Supabase): só membros logados chegam aqui (o _middleware.js barra o resto).
// Variáveis: SUPABASE_URL (https://xxxx.supabase.co) e SUPABASE_SECRET_KEY (chave secreta, nunca vai para o navegador).
const ALLOW = {
  'rest/v1/prices': ['GET'],
  'rest/v1/zone_reports': ['GET'],
  'rest/v1/rpc/add_report': ['POST'],
};

export async function onRequest({ request, env, params, data }) {
  const path = [].concat(params.path || []).join('/');
  const methods = ALLOW[path];
  if (!methods) return new Response('{"error":"rota"}', { status: 404, headers: { 'Content-Type': 'application/json' } });
  if (!methods.includes(request.method)) return new Response('{"error":"metodo"}', { status: 405, headers: { 'Content-Type': 'application/json' } });
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return new Response('{"error":"config"}', { status: 503, headers: { 'Content-Type': 'application/json' } });
  if (!data.user || !data.user.i) return new Response('{"error":"login"}', { status: 401, headers: { 'Content-Type': 'application/json' } });
  const url = new URL(request.url);
  const headers = { apikey: env.SUPABASE_SECRET_KEY, Accept: 'application/json', 'x-mf-user': data.user.i };
  if (env.SUPABASE_SECRET_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${env.SUPABASE_SECRET_KEY}`;
  const init = { method: request.method, headers };
  if (request.method === 'POST') {
    const body = await request.text();
    if (body.length > 2000) return new Response('{"error":"grande"}', { status: 413, headers: { 'Content-Type': 'application/json' } });
    headers['Content-Type'] = 'application/json';
    init.body = body;
  }
  const r = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/${path}${url.search}`, init);
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' } });
}

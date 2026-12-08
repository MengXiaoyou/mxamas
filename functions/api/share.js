// 腾讯云 EdgeOne Pages 边缘函数（基于 Blob Storage：免审核、免手动绑定、1GB 免费额度）
// 自动将祝福语与照片存入 Blob，生成极短一句话分享链接 ?g=6位短码
import { getStore } from '@edgeone/pages-blob';

function randomId(len = 6) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const store = getStore('christmas-gifts');
  const url = new URL(request.url);

  if (request.method === 'POST') {
    try {
      const text = await request.text();
      if (!text || text.length > 5 * 1024 * 1024) {
        return new Response(JSON.stringify({ ok: false, error: 'PAYLOAD_TOO_LARGE' }), {
          status: 413,
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
        });
      }
      const id = randomId(6);
      await store.set(`gifts/${id}.json`, text);
      return new Response(JSON.stringify({ ok: true, id }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, error: String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
      });
    }
  }

  if (request.method === 'GET') {
    const id = (url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) {
      return new Response(JSON.stringify({ ok: false, error: 'MISSING_ID' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
      });
    }
    try {
      const content = await store.get(`gifts/${id}.json`, { consistency: 'strong' });
      if (!content) {
        return new Response(JSON.stringify({ ok: false, error: 'NOT_FOUND' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
        });
      }
      return new Response(content, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, error: String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
      });
    }
  }

  return new Response('Method Not Allowed', { status: 405, headers: CORS });
}

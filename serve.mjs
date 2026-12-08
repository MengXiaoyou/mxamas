// 本地静态与个人祝福服务：100% 本地运行，不依赖任何第三方服务器
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const GIFTS_DIR = path.join(ROOT, 'local-gifts');
const ARGS = process.argv.slice(2);
const PORT = Number(ARGS.find((a) => /^\d+$/.test(a)) || 8083);
const NO_OPEN = ARGS.includes('--no-open');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
  '.binarypb': 'application/octet-stream',
};

function ensureGiftsDir() {
  if (!fs.existsSync(GIFTS_DIR)) {
    fs.mkdirSync(GIFTS_DIR, { recursive: true });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  // 本地摄像头日志
  if (req.method === 'POST' && pathname === '/__camera-report') {
    const buf = await readBody(req);
    try {
      fs.appendFileSync(
        path.join(ROOT, 'camera-report.log'),
        JSON.stringify({ at: new Date().toISOString(), body: buf.toString('utf8') }) + '\n'
      );
    } catch {}
    res.writeHead(204).end();
    return;
  }

  // 本地短链接分享接口 /api/share（与 EdgeOne Pages Functions 保持完全一致）
  if (pathname === '/api/share') {
    ensureGiftsDir();
    if (req.method === 'POST') {
      try {
        const buf = await readBody(req);
        const id = crypto.randomBytes(3).toString('hex');
        fs.writeFileSync(path.join(GIFTS_DIR, `s-${id}.json`), buf.toString('utf8'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, id }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: String(err) }));
      }
      return;
    }
    if (req.method === 'GET') {
      const id = (urlObj.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const target = path.join(GIFTS_DIR, `s-${id}.json`);
      if (!id || !fs.existsSync(target)) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'NOT_FOUND' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(target));
      return;
    }
  }

  // 本地个人祝福/单页导出 API（完全取代第三方 Netlify 服务）
  if (pathname === '/api/gift') {
    ensureGiftsDir();
    if (req.method === 'POST') {
      try {
        const buf = await readBody(req);
        const data = JSON.parse(buf.toString('utf8'));
        const id = crypto.randomBytes(4).toString('hex');
        if (data.audioBase64) {
          const audioBuf = Buffer.from(data.audioBase64, 'base64');
          fs.writeFileSync(path.join(GIFTS_DIR, `${id}.audio`), audioBuf);
          delete data.audioBase64;
          data.hasAudio = true;
        }
        fs.writeFileSync(path.join(GIFTS_DIR, `${id}.json`), JSON.stringify(data), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ id, ok: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: String(err) }));
      }
      return;
    }

    if (req.method === 'GET') {
      const id = (urlObj.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const isAudio = urlObj.searchParams.get('audio') === '1';
      if (!id) {
        res.writeHead(400).end('Missing id');
        return;
      }
      const target = path.join(GIFTS_DIR, isAudio ? `${id}.audio` : `${id}.json`);
      if (!fs.existsSync(target)) {
        res.writeHead(404).end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': isAudio ? 'audio/mpeg' : 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(fs.readFileSync(target));
      return;
    }
  }

  // 静态文件服务
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    rel = '/';
  }
  if (rel === '/' || rel === '') rel = '/index.html';
  const filePath = path.join(ROOT, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 ' + rel);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(content);
  });
}).listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log('我的极光圣诞树已启动：' + url);
  console.log('关闭这个窗口即停止服务。');
  if (!NO_OPEN) exec(`start "" "${url}"`);
});

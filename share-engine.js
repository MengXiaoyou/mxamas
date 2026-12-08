// 一句话短链接分享引擎：
// 1. 优先调用 /api/share（EdgeOne Pages KV 或本机服务），含照片也能生成极短一句话链接 ?g=6位短码
// 2. 若未绑定 KV，纯祝福自动生成超短一句话链接 ?n=名字&m=祝福语
// 3. 收到链接的人打开即可看到你的效果，并可自由二次编辑、保存并继续送给别人
(function () {
  const DB_NAME = 'christmas-tree';
  const STORE_NAME = 'gallery';
  const SITE_KEY = 'my-xmas:site-cfg:v1';

  function bytesToBase64Url(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function compressText(text) {
    const raw = new TextEncoder().encode(text);
    if (typeof CompressionStream === 'function') {
      try {
        const cs = new CompressionStream('gzip');
        const writer = cs.writable.getWriter();
        writer.write(raw);
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return 'z.' + bytesToBase64Url(new Uint8Array(buf));
      } catch {}
    }
    return 'u.' + bytesToBase64Url(raw);
  }

  async function decompressText(encoded) {
    if (encoded.startsWith('z.') && typeof DecompressionStream === 'function') {
      const bytes = base64UrlToBytes(encoded.slice(2));
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder().decode(buf);
    }
    const payload = encoded.startsWith('u.') ? encoded.slice(2) : encoded;
    return new TextDecoder().decode(base64UrlToBytes(payload));
  }

  function openGalleryDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function readAllGalleryPhotos() {
    const db = await openGalleryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      tx.oncomplete = () => { db.close(); resolve(req.result || []); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  async function replaceGalleryPhotos(items) {
    const db = await openGalleryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of items) store.put(item);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function compressBlobForShare(blob, maxDim, quality) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(''); return; }
        ctx.drawImage(img, 0, 0, w, h);
        let out = canvas.toDataURL('image/webp', quality);
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(''); };
      img.src = url;
    });
  }

  function readLsJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  async function applySharedData(data) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.n === 'string') {
      localStorage.setItem('aurora-noel:name', JSON.stringify(data.n));
    }
    if (typeof data.m === 'string' && data.m) {
      localStorage.setItem('aurora-noel:message', JSON.stringify(data.m));
    }
    if (Array.isArray(data.r)) {
      localStorage.setItem('ct_removed_defaults', JSON.stringify(data.r));
    }
    if (data.s && typeof data.s === 'object') {
      localStorage.setItem(SITE_KEY, JSON.stringify(data.s));
    }
    if (Array.isArray(data.p) && data.p.length > 0) {
      const records = data.p.map((item, idx) => ({
        id: 'shared-' + Date.now() + '-' + idx,
        name: item.n || '好友照片 ' + (idx + 1),
        blob: dataUrlToBlob(item.d),
      }));
      await replaceGalleryPhotos(records);
    }
    window.__RECEIVED_SHARED_TREE__ = {
      fromName: data.n || '',
      photoCount: Array.isArray(data.p) ? data.p.length : 0,
    };
    return true;
  }

  async function buildShareLink(options) {
    const includePhotos = !options || options.includePhotos !== false;
    const name = readLsJson('aurora-noel:name', '') || '';
    const message = readLsJson('aurora-noel:message', '') || '';
    const removed = readLsJson('ct_removed_defaults', []);
    const siteCfg = readLsJson(SITE_KEY, null);
    const base = location.origin + location.pathname;

    let photos = [];
    if (includePhotos) {
      try {
        const all = await readAllGalleryPhotos();
        const picked = all.slice(0, 6);
        const maxDim = picked.length <= 2 ? 480 : picked.length <= 4 ? 380 : 320;
        const quality = 0.78;
        for (let i = 0; i < picked.length; i++) {
          const p = picked[i];
          if (!p || !p.blob) continue;
          const d = await compressBlobForShare(p.blob, maxDim, quality);
          if (d) photos.push({ n: (p.name || '照片').slice(0, 18), d });
        }
      } catch {}
    }

    const payload = {
      v: 1,
      n: name,
      m: message,
      r: Array.isArray(removed) ? removed : [],
      s: siteCfg || null,
      p: photos,
    };

    // 1. 优先尝试 /api/share（EdgeOne KV 或本地服务）-> 极短一句话链接 ?g=6位短码
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const j = await res.json();
        if (j && j.ok && j.id) {
          return {
            url: base + '?g=' + j.id,
            photoCount: photos.length,
            mode: 'short-kv',
          };
        }
      }
    } catch {}

    // 2. 如果未绑定 EdgeOne KV：生成极简一句话文案短链接（不塞超长 Base64）
    const sp = new URLSearchParams();
    if (name) sp.set('n', name);
    if (message && message !== '愿今夜的星光，落在你身旁。') sp.set('m', message);
    if (siteCfg && siteCfg.headline && siteCfg.headline !== 'Merry Christmas') {
      sp.set('h', siteCfg.headline);
    }
    const qs = sp.toString();
    return {
      url: qs ? base + '?' + qs : base,
      photoCount: 0,
      skippedPhotosForShortLink: photos.length,
      mode: 'short-query',
    };
  }

  async function hydrateBeforeBoot() {
    const sp = new URLSearchParams(location.search);
    const shortId = sp.get('g');

    // A. 短码 ?g=xxxx 从 /api/share 拉取完整祝福 + 照片
    if (shortId) {
      try {
        const res = await fetch('/api/share?id=' + encodeURIComponent(shortId), { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          await applySharedData(data);
          try {
            sp.delete('g');
            const rest = sp.toString();
            history.replaceState(null, '', location.pathname + (rest ? '?' + rest : ''));
          } catch {}
          return;
        }
      } catch {}
    }

    // B. 极简一句话参数 ?n=名字&m=祝福语&h=主标题
    if (sp.has('n') || sp.has('m') || sp.has('h')) {
      const curSite = readLsJson(SITE_KEY, {
        pageTitle: '我的极光圣诞树',
        brandName: 'My Christmas',
        showBrand: true,
        headline: 'Merry Christmas',
      });
      if (sp.get('h')) curSite.headline = sp.get('h');
      await applySharedData({
        n: sp.get('n') || '',
        m: sp.get('m') || '愿今夜的星光，落在你身旁。',
        s: curSite,
      });
      try {
        sp.delete('n');
        sp.delete('m');
        sp.delete('h');
        const rest = sp.toString();
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : ''));
      } catch {}
      return;
    }

    // C. 兼容旧版 #share=...
    const hash = location.hash || '';
    const match = hash.match(/[#&]share=([^&]+)/);
    if (match) {
      try {
        const jsonStr = await decompressText(decodeURIComponent(match[1]));
        await applySharedData(JSON.parse(jsonStr));
        history.replaceState(null, '', location.pathname + location.search);
      } catch {}
    }
  }

  window.__MY_XMAS_SHARE__ = { buildShareLink };

  function loadMainBundle() {
    const s = document.createElement('script');
    s.type = 'module';
    s.crossOrigin = 'anonymous';
    s.src = './assets/index-Cg_oghAg.js';
    document.head.appendChild(s);
  }

  const sp = new URLSearchParams(location.search);
  const needsHydrate = sp.has('g') || sp.has('n') || sp.has('m') || sp.has('h') || /[#&]share=/.test(location.hash || '');
  if (needsHydrate) {
    hydrateBeforeBoot().finally(loadMainBundle);
  } else {
    loadMainBundle();
  }
})();

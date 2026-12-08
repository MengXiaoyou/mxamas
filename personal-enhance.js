(() => {
  const GESTURE_KEY = 'my-xmas:gesture-cfg:v1';
  const SITE_KEY = 'my-xmas:site-cfg:v1';

  const DEFAULT_GESTURE = {
    sensitivity: 0.64,
    pinchEnter: 0.58,
    openFingers: 3,
    debounceMs: 30,
    showCursor: true,
    mirrorX: true,
    showBadge: true,
  };

  const DEFAULT_SITE = {
    pageTitle: '我的极光圣诞树',
    brandName: 'My Christmas',
    showBrand: true,
    headline: 'Merry Christmas',
  };

  function loadJson(key, fallback) {
    try {
      return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key) || '{}'));
    } catch {
      return Object.assign({}, fallback);
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  let gestureCfg = loadJson(GESTURE_KEY, DEFAULT_GESTURE);
  let siteCfg = loadJson(SITE_KEY, DEFAULT_SITE);

  function applyGestureCfg() {
    window.__GESTURE_CFG__ = gestureCfg;
    document.body.classList.toggle('hide-hand-cursor', !gestureCfg.showCursor);
    saveJson(GESTURE_KEY, gestureCfg);
  }

  function applySiteCfg() {
    if (siteCfg.pageTitle) document.title = siteCfg.pageTitle;
    document.body.classList.toggle('hide-brand', !siteCfg.showBrand);

    const brandSpan = document.querySelector('.brand > span');
    if (brandSpan && siteCfg.brandName) {
      brandSpan.textContent = siteCfg.brandName;
    }
    const h1 = document.querySelector('.hero h1');
    if (h1 && siteCfg.headline && h1.dataset.customApplied !== siteCfg.headline) {
      h1.textContent = siteCfg.headline;
      h1.dataset.customApplied = siteCfg.headline;
    }
    saveJson(SITE_KEY, siteCfg);
  }

  // Keep applying site config when React mounts/re-renders
  const observer = new MutationObserver(() => {
    const brandSpan = document.querySelector('.brand > span');
    if (brandSpan && siteCfg.brandName && brandSpan.textContent !== siteCfg.brandName) {
      brandSpan.textContent = siteCfg.brandName;
    }
    const h1 = document.querySelector('.hero h1');
    if (h1 && siteCfg.headline && h1.textContent !== siteCfg.headline) {
      h1.textContent = siteCfg.headline;
    }
  });

  function injectStyles() {
    if (document.getElementById('my-xmas-enhance-style')) return;
    const style = document.createElement('style');
    style.id = 'my-xmas-enhance-style';
    style.textContent = `
      .my-xmas-trigger {
        position: fixed;
        left: max(20px, env(safe-area-inset-left));
        bottom: max(18px, env(safe-area-inset-bottom));
        z-index: 40;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 9px 15px;
        border-radius: 999px;
        border: 1px solid rgba(242, 213, 166, 0.36);
        background: rgba(8, 22, 34, 0.78);
        color: #f9ebd2;
        font: 500 13px/1 system-ui, -apple-system, "Microsoft YaHei", sans-serif;
        cursor: pointer;
        backdrop-filter: blur(12px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
        transition: transform .15s ease, border-color .15s ease, background .15s ease;
      }
      .my-xmas-trigger:hover {
        border-color: rgba(113, 240, 186, 0.8);
        background: rgba(12, 32, 48, 0.92);
        transform: translateY(-1px);
      }
      @media (max-width: 759px) {
        .my-xmas-trigger {
          left: max(12px, env(safe-area-inset-left));
          bottom: calc(max(16px, env(safe-area-inset-bottom)) + 64px);
          padding: 7px 12px;
          font-size: 12px;
        }
      }
      .my-xmas-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9000;
        background: rgba(3, 10, 18, 0.56);
        backdrop-filter: blur(4px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .my-xmas-backdrop.open { display: flex; }
      .my-xmas-modal {
        width: min(440px, 94vw);
        max-height: 86vh;
        overflow-y: auto;
        border-radius: 18px;
        border: 1px solid rgba(242, 213, 166, 0.32);
        background: rgba(8, 20, 32, 0.94);
        color: #f4eee1;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        font: 13px/1.55 system-ui, -apple-system, "Microsoft YaHei", sans-serif;
      }
      .my-xmas-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid rgba(242, 213, 166, 0.16);
      }
      .my-xmas-head h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        color: #f9e9cc;
      }
      .my-xmas-close {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 1px solid rgba(242, 213, 166, 0.28);
        background: transparent;
        color: #f9e9cc;
        font-size: 16px;
        cursor: pointer;
      }
      .my-xmas-tabs {
        display: flex;
        gap: 6px;
        padding: 12px 20px 0;
      }
      .my-xmas-tab {
        flex: 1;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid rgba(242, 213, 166, 0.2);
        background: rgba(255, 255, 255, 0.03);
        color: rgba(244, 238, 225, 0.72);
        font-size: 12px;
        cursor: pointer;
        transition: all .15s ease;
      }
      .my-xmas-tab.active {
        border-color: rgba(113, 240, 186, 0.75);
        background: rgba(113, 240, 186, 0.14);
        color: #fff;
        font-weight: 600;
      }
      .my-xmas-body {
        padding: 16px 20px 20px;
      }
      .my-xmas-pane { display: none; }
      .my-xmas-pane.active { display: block; }
      .my-xmas-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      }
      .my-xmas-row:last-child { border-bottom: none; }
      .my-xmas-field {
        padding: 8px 0;
      }
      .my-xmas-field label {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: rgba(249, 233, 204, 0.88);
        margin-bottom: 6px;
      }
      .my-xmas-field input[type="range"] {
        width: 100%;
        accent-color: #71f0ba;
      }
      .my-xmas-field input[type="text"], .my-xmas-field select {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 11px;
        border-radius: 10px;
        border: 1px solid rgba(242, 213, 166, 0.28);
        background: rgba(4, 12, 20, 0.85);
        color: #fff;
        font-size: 13px;
        outline: none;
      }
      .my-xmas-field input[type="text"]:focus {
        border-color: #71f0ba;
      }
      .my-xmas-live {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        margin-bottom: 10px;
        border-radius: 10px;
        background: rgba(113, 240, 186, 0.1);
        border: 1px solid rgba(113, 240, 186, 0.28);
        font-size: 12px;
      }
      .my-xmas-btn {
        width: 100%;
        margin-top: 10px;
        padding: 10px 14px;
        border-radius: 10px;
        border: 1px solid rgba(242, 213, 166, 0.45);
        background: rgba(242, 213, 166, 0.14);
        color: #f9e9cc;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background .15s ease;
      }
      .my-xmas-btn:hover {
        background: rgba(242, 213, 166, 0.26);
      }
      .my-xmas-btn.primary {
        border-color: #71f0ba;
        background: rgba(113, 240, 186, 0.2);
        color: #e8fff4;
      }
      .my-xmas-drop-hint {
        position: fixed;
        inset: 16px;
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: center;
        border: 2px dashed #71f0ba;
        border-radius: 20px;
        background: rgba(6, 18, 28, 0.82);
        color: #f9e9cc;
        font: 600 20px/1.4 system-ui, "Microsoft YaHei", sans-serif;
        pointer-events: none;
      }
      .my-xmas-drop-hint.show { display: flex; }
    `;
    document.head.appendChild(style);
  }

  function clickNativeButtonByText(regex) {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find((b) => regex.test((b.textContent || '').trim()));
    if (target) {
      target.click();
      return true;
    }
    return false;
  }

  function buildUI() {
    injectStyles();

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'my-xmas-trigger';
    trigger.innerHTML = '<span>⚙</span><span>我的设置 · 手势 / 照片</span>';
    document.body.appendChild(trigger);

    const dropHint = document.createElement('div');
    dropHint.className = 'my-xmas-drop-hint';
    dropHint.textContent = '松开鼠标，立即把照片挂到我的圣诞树上';
    document.body.appendChild(dropHint);

    const backdrop = document.createElement('div');
    backdrop.className = 'my-xmas-backdrop';
    backdrop.innerHTML = `
      <div class="my-xmas-modal" role="dialog" aria-modal="true" aria-label="手势与个人网站设置">
        <div class="my-xmas-head">
          <h3>我的极光圣诞 · 专属控制中心</h3>
          <button type="button" class="my-xmas-close" aria-label="关闭">×</button>
        </div>
        <div class="my-xmas-tabs">
          <button type="button" class="my-xmas-tab active" data-tab="share">🎁 分享送人</button>
          <button type="button" class="my-xmas-tab" data-tab="photo">🖼️ 挂照片</button>
          <button type="button" class="my-xmas-tab" data-tab="gesture">✋ 手势</button>
          <button type="button" class="my-xmas-tab" data-tab="site">✨ 定制</button>
        </div>
        <div class="my-xmas-body">
          <div class="my-xmas-pane active" data-pane="share">
            <p style="margin:0 0 10px;color:rgba(244,238,225,.85)">
              把你改好的<strong>标题、名字、祝福语和上传的照片</strong>打包成一条专属链接发给朋友；对方打开后不仅能看到你的圣诞树，还可以<strong>自己继续编辑、保存并转送给下一个人</strong>！
            </p>
            <div class="my-xmas-row">
              <span>分享链接中包含我上传的照片（最多6张）</span>
              <input id="mx-share-photos" type="checkbox" checked />
            </div>
            <button type="button" id="mx-gen-share" class="my-xmas-btn primary">🎁 一键生成并复制我的专属分享链接</button>
            <div id="mx-share-result" style="display:none;margin-top:10px">
              <div class="my-xmas-field" style="padding:0">
                <label><span id="mx-share-meta" style="color:#71f0ba">已复制链接，直接发给朋友即可！</span></label>
                <input id="mx-share-url" type="text" readonly />
              </div>
            </div>
            <p style="margin:12px 0 0;font-size:12px;color:rgba(249,233,204,.65)">
              💡 操作流程：先在「挂照片」和「定制」里改好你的内容（会自动保存），再点上方按钮生成链接发给朋友即可。
            </p>
          </div>

          <div class="my-xmas-pane" data-pane="gesture">
            <div class="my-xmas-live">
              <span>当前识别状态</span>
              <strong id="mx-live-gesture" style="color:#71f0ba">等待开启摄像头</strong>
            </div>

            <div class="my-xmas-row">
              <span>显示指尖星光光标（方便瞄准照片）</span>
              <input id="mx-show-cursor" type="checkbox" />
            </div>
            <div class="my-xmas-row">
              <span>摄像头画面显示中文手势提示</span>
              <input id="mx-show-badge" type="checkbox" />
            </div>
            <div class="my-xmas-row">
              <span>手势左右镜像翻转</span>
              <input id="mx-mirror-x" type="checkbox" />
            </div>

            <div class="my-xmas-field">
              <label><span>指尖跟手灵敏度</span><span id="mx-sens-val"></span></label>
              <input id="mx-sens" type="range" min="0.25" max="0.95" step="0.01" />
            </div>

            <div class="my-xmas-field">
              <label><span>捏合抓取宽松度（越大越容易捏住）</span><span id="mx-pinch-val"></span></label>
              <input id="mx-pinch" type="range" min="0.42" max="0.74" step="0.01" />
            </div>

            <div class="my-xmas-field">
              <label><span>防误触延迟（越小响应越快）</span><span id="mx-db-val"></span></label>
              <input id="mx-db" type="range" min="0" max="100" step="5" />
            </div>

            <div class="my-xmas-field">
              <label><span>张掌散开判定模式</span></label>
              <select id="mx-open-mode">
                <option value="3">轻松模式（伸直 3 根手指即可触发）</option>
                <option value="4">精准模式（需 4 根手指完全张开）</option>
              </select>
            </div>

            <button type="button" id="mx-toggle-hand" class="my-xmas-btn primary">一键开启 / 关闭手势控制</button>
            <button type="button" id="mx-reset-gesture" class="my-xmas-btn">恢复推荐手势参数</button>
          </div>

          <div class="my-xmas-pane" data-pane="photo">
            <p style="margin:0 0 12px;color:rgba(244,238,225,.78)">
              上传的照片会自动挂在圣诞树彩灯串和外围星环上，并保存在本机浏览器中（完全私有，不上传任何第三方服务器）。
            </p>
            <button type="button" id="mx-open-gallery" class="my-xmas-btn primary">打开「回忆相册」上传 / 管理照片</button>
            <p style="margin:12px 0 0;font-size:12px;color:rgba(113,240,186,.82)">
              💡 快捷技巧：也可以直接把电脑里的 JPG / PNG 图片拖到圣诞树画面上，松手即可自动上传！
            </p>
          </div>

          <div class="my-xmas-pane" data-pane="site">
            <div class="my-xmas-field">
              <label><span>浏览器标签页标题</span></label>
              <input id="mx-page-title" type="text" maxlength="32" />
            </div>
            <div class="my-xmas-field">
              <label><span>顶部主标题（默认 Merry Christmas）</span></label>
              <input id="mx-headline" type="text" maxlength="36" />
            </div>
            <div class="my-xmas-field">
              <label><span>左上角专属品牌角标</span></label>
              <input id="mx-brand-name" type="text" maxlength="24" />
            </div>
            <div class="my-xmas-row">
              <span>显示左上角专属品牌角标</span>
              <input id="mx-show-brand" type="checkbox" />
            </div>
            <button type="button" id="mx-open-wish" class="my-xmas-btn primary">编辑专属名字与圣诞祝福语</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    // Elements
    const elShowCursor = backdrop.querySelector('#mx-show-cursor');
    const elShowBadge = backdrop.querySelector('#mx-show-badge');
    const elMirrorX = backdrop.querySelector('#mx-mirror-x');
    const elSens = backdrop.querySelector('#mx-sens');
    const elSensVal = backdrop.querySelector('#mx-sens-val');
    const elPinch = backdrop.querySelector('#mx-pinch');
    const elPinchVal = backdrop.querySelector('#mx-pinch-val');
    const elDb = backdrop.querySelector('#mx-db');
    const elDbVal = backdrop.querySelector('#mx-db-val');
    const elOpenMode = backdrop.querySelector('#mx-open-mode');
    const elLive = backdrop.querySelector('#mx-live-gesture');

    const elPageTitle = backdrop.querySelector('#mx-page-title');
    const elHeadline = backdrop.querySelector('#mx-headline');
    const elBrandName = backdrop.querySelector('#mx-brand-name');
    const elShowBrand = backdrop.querySelector('#mx-show-brand');

    function syncInputs() {
      elShowCursor.checked = Boolean(gestureCfg.showCursor);
      elShowBadge.checked = gestureCfg.showBadge !== false;
      elMirrorX.checked = gestureCfg.mirrorX !== false;
      elSens.value = String(gestureCfg.sensitivity);
      elSensVal.textContent = Math.round(gestureCfg.sensitivity * 100) + '%';
      elPinch.value = String(gestureCfg.pinchEnter);
      elPinchVal.textContent = gestureCfg.pinchEnter.toFixed(2);
      elDb.value = String(gestureCfg.debounceMs);
      elDbVal.textContent = gestureCfg.debounceMs + 'ms';
      elOpenMode.value = String(gestureCfg.openFingers || 3);

      elPageTitle.value = siteCfg.pageTitle;
      elHeadline.value = siteCfg.headline;
      elBrandName.value = siteCfg.brandName;
      elShowBrand.checked = Boolean(siteCfg.showBrand);
    }

    syncInputs();

    // Tab switching
    const tabs = Array.from(backdrop.querySelectorAll('.my-xmas-tab'));
    const panes = Array.from(backdrop.querySelectorAll('.my-xmas-pane'));
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const id = tab.dataset.tab;
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        panes.forEach((p) => p.classList.toggle('active', p.dataset.pane === id));
      });
    });

    // Gesture bindings
    elShowCursor.addEventListener('change', () => {
      gestureCfg.showCursor = elShowCursor.checked;
      applyGestureCfg();
    });
    elShowBadge.addEventListener('change', () => {
      gestureCfg.showBadge = elShowBadge.checked;
      applyGestureCfg();
    });
    elMirrorX.addEventListener('change', () => {
      gestureCfg.mirrorX = elMirrorX.checked;
      applyGestureCfg();
    });
    elSens.addEventListener('input', () => {
      gestureCfg.sensitivity = Number(elSens.value);
      elSensVal.textContent = Math.round(gestureCfg.sensitivity * 100) + '%';
      applyGestureCfg();
    });
    elPinch.addEventListener('input', () => {
      gestureCfg.pinchEnter = Number(elPinch.value);
      elPinchVal.textContent = gestureCfg.pinchEnter.toFixed(2);
      applyGestureCfg();
    });
    elDb.addEventListener('input', () => {
      gestureCfg.debounceMs = Number(elDb.value);
      elDbVal.textContent = gestureCfg.debounceMs + 'ms';
      applyGestureCfg();
    });
    elOpenMode.addEventListener('change', () => {
      gestureCfg.openFingers = Number(elOpenMode.value);
      applyGestureCfg();
    });

    backdrop.querySelector('#mx-reset-gesture').addEventListener('click', () => {
      gestureCfg = Object.assign({}, DEFAULT_GESTURE);
      applyGestureCfg();
      syncInputs();
    });

    backdrop.querySelector('#mx-toggle-hand').addEventListener('click', () => {
      clickNativeButtonByText(/手势控制/);
    });

    backdrop.querySelector('#mx-open-gallery').addEventListener('click', () => {
      backdrop.classList.remove('open');
      clickNativeButtonByText(/回忆相册/);
    });

    backdrop.querySelector('#mx-open-wish').addEventListener('click', () => {
      backdrop.classList.remove('open');
      clickNativeButtonByText(/定制祝福/);
    });

    // Zero-backend chain-gifting share link generator
    const elSharePhotos = backdrop.querySelector('#mx-share-photos');
    const elGenShare = backdrop.querySelector('#mx-gen-share');
    const elShareRes = backdrop.querySelector('#mx-share-result');
    const elShareMeta = backdrop.querySelector('#mx-share-meta');
    const elShareUrl = backdrop.querySelector('#mx-share-url');

    elGenShare.addEventListener('click', async () => {
      if (!window.__MY_XMAS_SHARE__) return;
      elGenShare.disabled = true;
      elGenShare.textContent = '正在打包照片与祝福…';
      try {
        const res = await window.__MY_XMAS_SHARE__.buildShareLink({
          includePhotos: elSharePhotos.checked,
        });
        elShareUrl.value = res.url;
        elShareRes.style.display = 'block';
        elShareUrl.focus();
        elShareUrl.select();
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(res.url);
            copied = true;
          }
        } catch {}
        elShareMeta.textContent =
          (copied ? '✅ 已复制极短分享链接！' : '✅ 短链接已生成，请复制下方网址：') +
          (res.photoCount > 0
            ? `（含 ${res.photoCount} 张照片）`
            : res.skippedPhotosForShortLink > 0
              ? '（已精简为一句短链；在 EdgeOne 绑定 KV「GIFT_KV」即可同时带照片）'
              : '（一句短链，直接发微信即可）');
      } catch (err) {
        elShareRes.style.display = 'block';
        elShareMeta.textContent = '生成失败：' + (err && err.message ? err.message : err);
      } finally {
        elGenShare.disabled = false;
        elGenShare.textContent = '🎁 一键生成并复制我的专属分享链接';
      }
    });

    // Intercept the native yellow "生成分享链接" button in 「祝福与分享」 drawer
    // so it works 100% on static hosting (EdgeOne Pages / Netlify) without Netlify Functions!
    document.addEventListener(
      'click',
      async (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn || btn.id === 'mx-gen-share') return;
        const text = (btn.textContent || '').trim();
        if (!text.includes('生成分享链接')) return;
        if (!window.__MY_XMAS_SHARE__) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        // Auto-save any typed 祝福对象 / 祝福语 inside the drawer before building the link
        const drawer = btn.closest('aside, section, dialog, [role="dialog"], .panel') || btn.parentElement?.parentElement;
        if (drawer) {
          const saveBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
            (b.textContent || '').includes('保存祝福')
          );
          if (saveBtn) saveBtn.click();
        }

        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = '正在打包祝福与照片…';

        try {
          // Wait one tick for 保存祝福 to persist localStorage
          await new Promise((r) => setTimeout(r, 60));
          const res = await window.__MY_XMAS_SHARE__.buildShareLink({ includePhotos: true });

          let copied = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(res.url);
              copied = true;
            }
          } catch {}

          // Remove any old error hint & mount clean result box right under the button
          const parent = btn.parentElement;
          if (parent) {
            let box = parent.querySelector('.my-xmas-inline-share');
            if (!box) {
              box = document.createElement('div');
              box.className = 'my-xmas-inline-share';
              box.style.cssText =
                'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(113,240,186,.45);' +
                'background:rgba(113,240,186,.1);color:#e8fff4;font-size:12px;line-height:1.5;';
              parent.appendChild(box);
            }
            box.innerHTML = `
              <div style="margin-bottom:6px;color:#71f0ba;font-weight:600">
                ${copied ? '✅ 已复制极短分享链接！' : '✅ 极短分享链接已生成（请长按复制）：'}
                ${res.photoCount > 0
                  ? '（含 ' + res.photoCount + ' 张照片）'
                  : res.skippedPhotosForShortLink > 0
                    ? '（一句短链；在 EdgeOne 绑定 KV「GIFT_KV」后可带照片）'
                    : '（一句短链）'}
              </div>
              <input type="text" readonly value="${res.url.replace(/"/g, '&quot;')}"
                style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;border:1px solid rgba(242,213,166,.35);background:rgba(4,12,20,.9);color:#fff;font-size:12px;" />
              <div style="margin-top:6px;color:rgba(244,238,225,.75);font-size:11px">
                发给朋友即可打开你的圣诞树，对方也能继续编辑并转送给别人！
              </div>
            `;
            const inp = box.querySelector('input');
            if (inp) {
              inp.addEventListener('click', () => inp.select());
              inp.select();
            }
          }
        } catch (err) {
          alert('生成链接失败：' + (err && err.message ? err.message : err));
        } finally {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
      },
      true
    );

    // Show welcome toast when recipient opens a friend's shared tree
    if (window.__RECEIVED_SHARED_TREE__) {
      const toast = document.createElement('div');
      toast.style.cssText =
        'position:fixed;left:50%;top:68px;transform:translateX(-50%);z-index:9998;max-width:calc(100vw - 28px);' +
        'padding:9px 14px;border-radius:14px;border:1px solid rgba(113,240,186,.5);text-align:center;' +
        'background:rgba(8,22,34,.92);color:#e8fff4;font:500 12px/1.45 system-ui,"Microsoft YaHei",sans-serif;' +
        'backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,.45);';
      toast.textContent = '🎁 已加载好友送你的专属圣诞树！点左下角可二次编辑并转送给别人';
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 5500);
    }

    // Site customization bindings
    elPageTitle.addEventListener('input', () => {
      siteCfg.pageTitle = elPageTitle.value.trim() || DEFAULT_SITE.pageTitle;
      applySiteCfg();
    });
    elHeadline.addEventListener('input', () => {
      siteCfg.headline = elHeadline.value.trim() || DEFAULT_SITE.headline;
      applySiteCfg();
    });
    elBrandName.addEventListener('input', () => {
      siteCfg.brandName = elBrandName.value.trim() || DEFAULT_SITE.brandName;
      applySiteCfg();
    });
    elShowBrand.addEventListener('change', () => {
      siteCfg.showBrand = elShowBrand.checked;
      applySiteCfg();
    });

    // Modal open / close
    trigger.addEventListener('click', () => {
      syncInputs();
      backdrop.classList.add('open');
    });
    backdrop.querySelector('.my-xmas-close').addEventListener('click', () => {
      backdrop.classList.remove('open');
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });

    // Live hand status monitor
    const NAMES = {
      open: '张掌 · 星河绽放',
      fist: '握拳 · 聚拢成树',
      pinch: '捏合 · 抓取照片',
      hover: '指尖 · 操控球球',
      idle: '未检测到手部',
    };
    setInterval(() => {
      if (!backdrop.classList.contains('open')) return;
      const hs = window.__LAST_HAND_STATE__;
      if (!hs || !hs.present) {
        elLive.textContent = '未检测到手部（请先开启手势控制）';
        return;
      }
      const ratio = typeof hs.pinchRatio === 'number' ? ' · 捏合值 ' + hs.pinchRatio.toFixed(2) : '';
      elLive.textContent = (NAMES[hs.gesture] || hs.gesture) + ratio;
    }, 150);

    // Drag-and-drop photo anywhere on screen to mount directly into 回忆相册
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragCounter++;
        dropHint.classList.add('show');
      }
    });
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    window.addEventListener('dragleave', () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) dropHint.classList.remove('show');
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dropHint.classList.remove('show');
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || files.length === 0) return;

      const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (imgs.length === 0) return;

      // Open native 回忆相册 drawer if file input is not currently mounted
      let fileInput = document.querySelector('input[type="file"][accept*="image"]');
      if (!fileInput) {
        clickNativeButtonByText(/回忆相册/);
      }
      setTimeout(() => {
        fileInput = document.querySelector('input[type="file"][accept*="image"]');
        if (!fileInput) return;
        const dt = new DataTransfer();
        imgs.forEach((f) => dt.items.add(f));
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      }, 180);
    });
  }

  function init() {
    applyGestureCfg();
    applySiteCfg();
    buildUI();
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

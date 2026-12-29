// Snap Translate: everything drawn on the page. Added only when you ask for a
// translation, and drawn inside a shadow root so the site's CSS can't reach it.

(() => {
  if (window.__snapTranslate) return;
  window.__snapTranslate = true;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .ui {
      color-scheme: dark;
      --bg: oklch(0.185 0.008 290);
      --panel: oklch(0.225 0.010 290);
      --panel-hover: oklch(0.255 0.012 290);
      --line: oklch(0.29 0.012 290);
      --line-strong: oklch(0.36 0.014 290);
      --text: oklch(0.94 0.006 290);
      --muted: oklch(0.70 0.014 290);
      --faint: oklch(0.56 0.014 290);
      --accent: oklch(0.54 0.23 293);
      --accent-hover: oklch(0.60 0.21 293);
      --accent-soft: oklch(0.54 0.23 293 / .22);
      --thumb: oklch(0.97 0.004 290);
      --success: oklch(0.86 0.13 150);
      --danger: oklch(0.72 0.16 22);
      --shadow: oklch(0.1 0.01 290 / .45);
      --shadow-strong: oklch(0.1 0.01 290 / .55);
      --shadow-thumb: 0 1px 2px oklch(0.1 0.01 290 / .4);
      --ease: cubic-bezier(.25, 1, .5, 1);
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
      color: var(--text);
    }
    /* Same light look as the popup (popup.css). Only our panels change: the dimmed page while
       picking and the marks drawn on the picture stay white with a dark edge, to read on any picture. */
    .ui[data-theme="light"] {
      color-scheme: light;
      --bg: oklch(0.99 0.003 290);
      --panel: oklch(0.96 0.006 290);
      --panel-hover: oklch(0.935 0.008 290);
      --line: oklch(0.90 0.008 290);
      --line-strong: oklch(0.83 0.012 290);
      --text: oklch(0.22 0.015 290);
      --muted: oklch(0.46 0.018 290);
      --faint: oklch(0.55 0.016 290);
      --accent-hover: oklch(0.48 0.23 293);
      --accent-soft: oklch(0.54 0.23 293 / .18);
      --success: oklch(0.52 0.14 150);
      --danger: oklch(0.55 0.19 25);
      --thumb: oklch(1 0 0);
      --shadow: oklch(0.25 0.03 290 / .16);
      --shadow-strong: oklch(0.25 0.03 290 / .2);
      --shadow-thumb: 0 1px 2px oklch(0.25 0.02 290 / .16), 0 0 0 1px oklch(0.25 0.02 290 / .06);
    }

    /* ---------- picking an area ---------- */

    .pick { position: fixed; inset: 0; cursor: crosshair; background: oklch(0.1 0.01 290 / .38); }
    .pick.dragging { background: transparent; }
    .box {
      position: fixed; display: none; border: 1.5px solid var(--thumb); border-radius: 4px;
      box-shadow: 0 0 0 9999px oklch(0.1 0.01 290 / .38), 0 0 0 1px oklch(0.1 0.01 290 / .5) inset;
    }
    .pick.dragging .box { display: block; }
    .tip {
      position: fixed; top: 16px; left: 50%; transform: translateX(-50%); padding: 7px 12px;
      background: var(--bg); border: 1px solid var(--line); border-radius: 999px;
      box-shadow: 0 8px 24px var(--shadow); white-space: nowrap; pointer-events: none;
    }
    .tip kbd { font: 600 11px/1 system-ui, sans-serif; padding: 2px 5px; border-radius: 5px; background: var(--panel); border: 1px solid var(--line-strong); }

    /* ---------- the result ---------- */

    /* An outline, not a border: a border would push what is set inside it off the picture's pixels. */
    .frame { position: absolute; outline: 1.5px solid var(--accent); border-radius: 4px; pointer-events: none; }
    /* The translation has taken the original's place: nothing should say this is a layer. */
    .frame.replaced { outline-color: transparent; }
    /* The picture with its text wiped away, see-through wherever nothing was wiped. */
    .wiped { position: absolute; inset: 0; width: 100%; height: 100%; display: block; animation: fade .2s var(--ease); }
    /* A translation set where the original was. Its colour, size, weight and alignment come from lib/typeset.js. */
    .label {
      position: absolute; pointer-events: auto; cursor: text; user-select: text; white-space: pre-line;
      overflow-wrap: normal; hyphens: manual; animation: fade .2s var(--ease);
    }
    @keyframes fade { from { opacity: 0; } }
    /* Too long to fit its spot: the original stays visible, outlined, with a line to a bubble. */
    .spot { position: absolute; border: 1.5px solid var(--thumb); border-radius: 3px; box-shadow: 0 0 0 1px oklch(0.1 0.01 290 / .45), inset 0 0 0 1px oklch(0.1 0.01 290 / .45); }
    .links { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; }
    .links path { fill: none; stroke: var(--thumb); stroke-width: 1.5; }
    .links path.halo { stroke: oklch(0.1 0.01 290 / .5); stroke-width: 4; }
    .links circle { fill: var(--thumb); stroke: oklch(0.1 0.01 290 / .5); stroke-width: 1; }
    .callout {
      /* max-content: the same size wherever it goes. Left to the browser, a bubble near or past the
         picture's right edge gets narrower and taller than the size it was placed by. */
      position: absolute; width: max-content; max-width: 240px; padding: 6px 9px; pointer-events: auto; cursor: default;
      background: var(--bg); color: var(--text); border: 1px solid var(--line-strong); border-radius: 8px;
      box-shadow: 0 6px 18px var(--shadow); font-size: 13px; line-height: 1.35; font-weight: 500;
      white-space: pre-wrap; overflow-wrap: break-word; animation: fade .2s var(--ease);
    }

    .card {
      position: absolute; width: 340px; max-height: min(60vh, 520px); display: flex; flex-direction: column;
      background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
      box-shadow: 0 12px 36px var(--shadow-strong);
      animation: in .18s var(--ease);
    }
    @keyframes in { from { opacity: 0; transform: translateY(4px); } }
    .head { display: flex; align-items: center; gap: 8px; padding: 9px 8px 9px 12px; border-bottom: 1px solid var(--line); }
    .title { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .card.collapsed .head { border-bottom: 0; }
    .body { overflow-y: auto; padding: 4px 12px; }
    .foot { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 5px 6px 5px 12px; border-top: 1px solid var(--line); }
    .model { flex: 1; min-width: 0; font-size: 11px; color: var(--faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    button {
      font: inherit; color: var(--text); background: var(--panel); border: 1px solid var(--line);
      border-radius: 8px; padding: 4px 9px; cursor: pointer;
      transition: background-color .15s var(--ease), border-color .15s var(--ease), color .15s var(--ease);
    }
    button:hover { background: var(--panel-hover); border-color: var(--line-strong); }
    button.primary { background: var(--accent); border-color: var(--accent); color: oklch(0.99 0.003 290); font-weight: 600; }
    button.primary:hover { background: var(--accent-hover); border-color: var(--accent-hover); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .icon { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; color: var(--muted); background: transparent; border-color: transparent; }
    .icon:hover { color: var(--text); }
    .icon.done { color: var(--success); }

    .segmented { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 2px; background: var(--panel); border: 1px solid var(--line); border-radius: 999px; }
    .segmented button { border: 0; border-radius: 999px; background: transparent; color: var(--muted); padding: 3px 9px; font-size: 11.5px; white-space: nowrap; }
    .segmented button:hover { background: var(--panel-hover); color: var(--text); }
    .segmented button[aria-pressed="true"] { background: var(--thumb); color: oklch(0.2 0.012 290); font-weight: 600; box-shadow: var(--shadow-thumb); }

    .block { padding: 9px 0; cursor: copy; }
    .block + .block { border-top: 1px solid var(--line); }
        /* The original on top, small and grey; the translation under it is what you read. */
    .src { margin: 0 0 3px; font-size: 12px; color: var(--muted); white-space: pre-wrap; }
    .tr { margin: 0; font-size: 14px; line-height: 1.45; white-space: pre-wrap; }
    .block.copied .tr::after { content: "  " attr(data-copied); color: var(--success); font-size: 11px; font-weight: 600; }
    .empty { margin: 10px 0; color: var(--muted); }
    .note { margin: 9px 0 0; padding-bottom: 9px; border-bottom: 1px solid var(--line); font-size: 12px; color: var(--muted); }
    .note.unread { margin: 0; padding: 8px 12px; border: 0; border-top: 1px solid var(--line); }
    .error { margin: 10px 0 8px; color: var(--danger); }
    .actions { display: flex; gap: 6px; margin-bottom: 10px; }

    /* The language question for someone new (targetQuestion). */
    .ask { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; background: var(--accent-soft); border-bottom: 1px solid var(--line); }
    .ask p { margin: 0; }
    .ask .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .ask .chip { border-radius: 999px; padding: 3px 10px; font-size: 12px; background: var(--bg); }
    .ask .chip.on { border-color: var(--accent); font-weight: 600; }
    .ask .keep { align-self: flex-start; padding: 5px 12px; }

    .loading { display: flex; align-items: center; gap: 10px; padding: 12px 0; color: var(--muted); }
    .spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--line-strong); border-top-color: var(--accent); animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* ---------- the review card, top right on the page in every language (as Subtitle Overlay's card over the video) ---------- */

    .rate {
      position: fixed; top: 16px; right: 16px; width: 300px; display: flex; flex-direction: column; gap: 10px;
      padding: 14px 12px 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
      box-shadow: 0 12px 36px var(--shadow-strong); animation: rate-in .4s var(--ease) both;
    }
    @keyframes rate-in { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
    .rate .x { position: absolute; top: 8px; inset-inline-end: 8px; width: 24px; height: 24px; }
    .rate .hello { display: flex; align-items: flex-start; gap: 11px; padding-inline-end: 24px; }
    .rate .hello img { flex: none; width: 40px; height: 40px; border-radius: 50%; object-fit: cover; display: block; }
    .rate .hello div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .rate .hello strong { font-size: 14px; font-weight: 700; }
    .rate .hello span { font-size: 12px; color: var(--muted); line-height: 1.45; }
    .rate .store { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; padding: 9px 10px; }
    .rate .stars { display: flex; gap: 2px; color: oklch(0.86 0.16 85); }
    /* on the button the stars fill 1 to 5 and empty again: it says "a rating", not "five stars" */
    .rate .store .stars svg { color: rgb(255 255 255 / .32); transition: color .18s, transform .18s var(--ease); }
    .rate .store .stars svg.on { color: oklch(0.86 0.16 85); transform: scale(1.12); }
    .rate .row { display: flex; gap: 6px; }
    .rate .row button { flex: 1; display: flex; align-items: flex-start; justify-content: flex-start; gap: 7px; padding: 7px 10px; font-size: 12px; text-align: start; }
    .rate .row svg { flex: none; margin-top: calc((1lh - 13px) / 2); }
    .rate .heart { color: oklch(0.68 0.2 15); }
    .rate.thanks { flex-direction: row; align-items: flex-start; gap: 10px; padding-inline-end: 36px; }
    .rate.thanks div { display: flex; flex-direction: column; gap: 2px; }
    .rate.thanks div span { font-size: 12px; color: var(--muted); line-height: 1.4; }

    /* the Subtitle Overlay card (as Subtitle Overlay's own card about Snap Translate, variant D):
       Filip with the Subtitle Overlay icon, then a frame from the film in its store screenshots whose
       subtitle turns into the reader's language by itself, as Subtitle Overlay does; three facts */
    .rate .who { display: flex; align-items: flex-start; gap: 10px; padding-inline-end: 24px; }
    .rate .pic { position: relative; flex: none; width: 38px; height: 38px; }
    .rate .pic img { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; display: block; }
    .rate .pic svg { position: absolute; right: -5px; bottom: -4px; width: 20px; height: 20px; border-radius: 5px; box-shadow: 0 0 0 2px var(--bg); }
    .rate .who div { display: flex; flex-direction: column; gap: 2px; }
    .rate .who strong { font-size: 13.5px; font-weight: 700; }
    .rate .who span { font-size: 12px; color: var(--muted); line-height: 1.45; }
    .rate .who span b { color: var(--text); font-weight: 650; }
    .rate .film { position: relative; aspect-ratio: 16 / 9; border-radius: 9px; overflow: hidden; background: #111 center / cover; direction: ltr; }
    .rate .film .line {
      position: absolute; left: 8px; right: 8px; bottom: 16px; text-align: center; color: #fff;
      font-size: 13px; font-weight: 600; line-height: 1.25; text-shadow: 0 1px 2px #000, 0 0 6px rgb(0 0 0 / .7);
    }
    /* The two subtitles: the original is wiped away as the translation comes in. */
    .rate .film .orig, .rate .film .tr { transition: clip-path .9s cubic-bezier(.45, 0, .2, 1); }
    .rate .film .orig { clip-path: inset(0 0 0 0); }
    .rate .film .tr { clip-path: inset(0 100% 0 0); }
    .rate .film.translated .orig { clip-path: inset(0 0 0 100%); }
    .rate .film.translated .tr { clip-path: inset(0 0 0 0); }
    .rate .film .scan { position: absolute; left: 0; bottom: 8px; height: 42px; width: 2px; background: #a78bfa; box-shadow: 0 0 12px 3px rgb(167 139 250 / .7); opacity: 0; }
    .rate .film.translated .scan { animation: so-scan .9s cubic-bezier(.45, 0, .2, 1) both; }
    .rate .film.back .scan { animation: so-scan-back .9s cubic-bezier(.45, 0, .2, 1) both; }
    @keyframes so-scan { 0% { opacity: 1; transform: translateX(0); } 90% { opacity: 1; } 100% { opacity: 0; transform: translateX(276px); } }
    @keyframes so-scan-back { 0% { opacity: 1; transform: translateX(276px); } 90% { opacity: 1; } 100% { opacity: 0; transform: translateX(0); } }
    .rate .film .pair {
      position: absolute; right: 8px; top: 8px; display: inline-flex; align-items: center; gap: 4px; padding-block: 3px; padding-inline: 4px 7px;
      border-radius: 99px; background: rgb(20 20 20 / .82); color: #fff; font-size: 10.5px; font-weight: 600;
    }
    .rate .film .pair svg { flex: none; width: 14px; height: 14px; border-radius: 4px; }
    .rate .film .pair i { color: #c4b5fd; font-style: normal; }
    .rate .film .pair span { unicode-bidi: isolate; opacity: .5; transition: opacity .4s .45s; }
    .rate .film:not(.translated) .pair .from, .rate .film.translated .pair .to { opacity: 1; }
    .rate .film .pair i { display: inline-block; transition: transform .9s cubic-bezier(.45, 0, .2, 1); }
    .rate .film.translated .pair i { transform: translateX(2px); }
    .rate .film.back .pair i { transform: translateX(-2px); }
    .rate .film .bar { position: absolute; left: 8px; right: 8px; bottom: 6px; height: 2px; border-radius: 2px; background: rgb(255 255 255 / .3); }
    .rate .film .bar::after { content: ""; position: absolute; inset: 0; width: 53%; border-radius: 2px; background: #fff; animation: so-play 12s linear both; }
    @keyframes so-play { from { width: 47%; } }
    .rate .credit { margin-top: -6px; font-size: 9.5px; color: var(--muted); text-align: center; opacity: .8; }
    .rate .facts { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; font-size: 12px; }
    .rate .facts li { display: flex; align-items: flex-start; gap: 7px; line-height: 1.35; }
    .rate .facts svg { flex: none; margin-top: 1px; color: var(--success); }
    .rate .add { width: 100%; padding: 9px 10px; }
    .rate.thanks .pic { margin-top: 1px; }

    /* The whole page (translatePage): a bar at the bottom with the progress and "Show original". */
    .pagebar {
      /* Bottom centre: the bottom right corner is where many sites keep their chat button. */
      position: fixed; bottom: 16px; left: 0; right: 0; margin-inline: auto; width: max-content; max-width: calc(100vw - 32px); display: flex; align-items: center; gap: 10px;
      padding: 7px 7px 7px 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
      box-shadow: 0 12px 36px var(--shadow-strong); animation: in .18s var(--ease);
    }
    .pagebar .state { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .pagebar .state .spinner { flex: none; width: 14px; height: 14px; }
    .pagebar .state .done { flex: none; display: flex; color: var(--success); }
    .pagebar .text { display: flex; flex-direction: column; min-width: 0; }
    .pagebar .what { font-weight: 600; white-space: nowrap; }
    .pagebar .langs, .pagebar .count { color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
    .pagebar .err { color: var(--danger); font-size: 12px; }
    .pagebar .improve { color: var(--accent-hover); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .pagebar .btns { display: flex; align-items: center; gap: 4px; flex: none; }
    .pagebar button.toggle, .pagebar button.retry { padding: 5px 10px; white-space: nowrap; }

    @media (prefers-reduced-motion: reduce) {
      * { transition: none !important; animation: none !important; }
      .rate .film .orig { clip-path: inset(0 0 0 100%); }
      .rate .film .tr { clip-path: none; }
      .rate .film .pair .from { opacity: .5; }
      .rate .film .pair .to { opacity: 1; }
    }
  `;

  const ICON = {
    copy: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 3.2V3a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    check: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  };

  let host, ui;

  function ensureHost() {
    if (host && host.isConnected) {
      ui.dir = SnapI18n.dir;
      return;
    }
    host = document.createElement('snap-translate');
    // Marked important so the site's CSS can't touch it: Reddit hides every element it doesn't know
    // (:not(:defined) { visibility: hidden }), which hid the whole picker there.
    host.style.cssText = ['all:initial', 'display:block', 'visibility:visible', 'position:absolute', 'top:0', 'left:0',
      'width:0', 'height:0', 'z-index:2147483647'].map((d) => d + ' !important').join(';');
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${CSS}</style><div class="ui"></div>`;
    ui = root.querySelector('.ui');
    ui.dir = SnapI18n.dir;
    SnapTheme.apply(ui);
    document.documentElement.appendChild(host);
  }

  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const send = (msg) => chrome.runtime.sendMessage(msg).catch((e) => ({ ok: false, error: e.message }));

  const t = SnapI18n.t;

  // Not async, and only these three: on the welcome page this script also hears the messages the
  // extension sends to itself (the text reader's, say), and a promise returned here would answer them first.
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== 'pick' && msg.type !== 'image' && msg.type !== 'page') return false;
    Promise.all([SnapI18n.load(), SnapTheme.load()]).then(() => {
      if (msg.type === 'pick') pick();
      else if (msg.type === 'page') translatePage();
      else image(msg.src);
    });
    return false;
  });

  // ---------- picking an area ----------

  let stopPick = null;

  function pick(tipText = t('Drag over the text you want translated')) {
    ensureHost();
    if (stopPick) stopPick();
    const layer = el('div', 'pick', `<div class="tip">${esc(tipText)} · <kbd>Esc</kbd> ${esc(t('to cancel'))}</div>`);
    const box = el('div', 'box');
    layer.append(box);
    ui.append(layer);
    let from = null, rect = null;

    const draw = (e) => {
      const x = Math.min(from.x, e.clientX), y = Math.min(from.y, e.clientY);
      rect = { x, y, w: Math.abs(e.clientX - from.x), h: Math.abs(e.clientY - from.y) };
      Object.assign(box.style, { left: x + 'px', top: y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
    };
    layer.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      from = { x: e.clientX, y: e.clientY };
      layer.setPointerCapture(e.pointerId);
      layer.classList.add('dragging');
      draw(e);
    });
    layer.addEventListener('pointermove', (e) => { if (from) draw(e); });
    layer.addEventListener('pointerup', () => {
      if (!from) return;
      stop();
      const area = rect && visible(rect);
      if (area) run(area);
    });
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
    window.addEventListener('keydown', onKey, true);

    function stop() {
      layer.remove();
      window.removeEventListener('keydown', onKey, true);
      stopPick = null;
    }
    stopPick = stop;
  }

  // ---------- a right-clicked picture ----------

  async function image(src) {
    ensureHost();
    const area = (i) => { const r = i.getBoundingClientRect(); return r.width * r.height; };
    // How much of it is on screen: the right-clicked copy always is.
    const onScreen = (i) => {
      const r = i.getBoundingClientRect(), v = visualViewport;
      return Math.max(0, Math.min(v.offsetLeft + v.width, r.right) - Math.max(v.offsetLeft, r.left))
        * Math.max(0, Math.min(v.offsetTop + v.height, r.bottom) - Math.max(v.offsetTop, r.top));
    };
    const same = [...document.images].filter((i) => i.currentSrc === src || i.src === src);
    // Pages can hold invisible copies of the same picture, e.g. in a hidden tab, so prefer the ones the user can see.
    const seen = same.filter((i) => i.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const img = (seen.length ? seen : same).sort((a, b) => onScreen(b) - onScreen(a) || area(b) - area(a))[0];
    if (!img) return pick(t('Couldn’t find that picture. Drag over it instead'));
    let r = img.getBoundingClientRect();
    const v = visualViewport;
    if ((r.top < v.offsetTop || r.bottom > v.offsetTop + v.height) && r.height <= v.height) {
      img.scrollIntoView({ block: 'center', behavior: 'instant' });
      await frames();
      r = img.getBoundingClientRect();
    }
    const rect = visible({ x: r.left, y: r.top, w: r.width, h: r.height });
    if (!rect) return pick();
    run(rect);
  }

  // Only what is on screen can be captured. A page pinch-zoomed with the trackpad shows just part
  // of the window, which clientX and getBoundingClientRect measure from, so visualViewport says
  // which part. The area that is on screen, or null when too little is.
  function visible(r) {
    const v = visualViewport;
    const x = Math.max(r.x, v.offsetLeft), y = Math.max(r.y, v.offsetTop);
    const w = Math.min(r.x + r.w, v.offsetLeft + v.width) - x, h = Math.min(r.y + r.h, v.offsetTop + v.height) - y;
    return w >= 8 && h >= 8 ? { x, y, w, h } : null;
  }

  // The same, in page coordinates: where the card and the bubbles can go.
  function viewport() {
    const v = visualViewport;
    return { x: v.pageLeft, y: v.pageTop, w: v.width, h: v.height };
  }

  // ---------- capture, ask, show ----------

  let current = null; // the result on screen: { frame, card, onKey }

  async function run(rect) {
    clear();
    // Our own picker and old results must not be in the screenshot.
    host.style.setProperty('visibility', 'hidden', 'important');
    await frames();
    // Real text in the area is translated as text at the same time, to be put into the page itself.
    const live = liveText(rect);
    // The screenshot is of the zoomed-in part only, so the area is measured from its corner and
    // the screenshot's width is that part's width (a scrollbar doesn't zoom). Measured from the
    // window instead, a zoomed page gave translations bigger than the text and off to one side.
    const v = visualViewport;
    let shot = await send({
      type: 'capture',
      rect: { x: rect.x - v.offsetLeft, y: rect.y - v.offsetTop, w: rect.w, h: rect.h },
      vw: v.width + (innerWidth - document.documentElement.clientWidth) / v.scale,
    });
    // The welcome page may not be screenshot (no activeTab on the extension's own page): it draws its practice picture itself (welcome.js).
    if (!shot.ok && window.snapOwnCapture) shot = await window.snapOwnCapture(rect).catch((e) => ({ ok: false, error: e.message }));
    host.style.setProperty('visibility', 'visible', 'important');
    // Page position, so the result stays on the picture when the page scrolls.
    const pos = { x: rect.x + scrollX, y: rect.y + scrollY, w: rect.w, h: rect.h };
    const view = show(pos, live);
    if (!shot.ok) return view.error(shot.error, null);
    view.ask(shot.img);
  }

  function clear() {
    if (!current) return;
    current.restore();
    current.frame.remove();
    current.card.remove();
    window.removeEventListener('keydown', current.onKey, true);
    current = null;
  }

  function show(pos, live) {
    const frame = el('div', 'frame');
    Object.assign(frame.style, { left: pos.x + 'px', top: pos.y + 'px', width: pos.w + 'px', height: pos.h + 'px' });
    const card = el('div', 'card', `
      <div class="head">
        <span class="title">${esc(t('Translating…'))}</span>
        <button class="icon copy" title="${esc(t('Copy translation'))}" aria-label="${esc(t('Copy translation'))}" hidden>${ICON.copy}</button>
        <button class="icon close" title="${esc(t('Close (Esc)'))}" aria-label="${esc(t('Close'))}">${ICON.close}</button>
      </div>
      <div class="body"></div>
      <div class="foot" hidden>
        <span class="model"></span>
        <div class="segmented" role="group" aria-label="${esc(t('Show translation'))}" hidden>
          <button data-view="list" aria-pressed="true">${esc(t('List'))}</button>
          <button data-view="picture" aria-pressed="false">${esc(t('On picture'))}</button>
        </div>
      </div>`);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', t('Translation'));
    ui.append(frame, card);
    const $ = (s) => card.querySelector(s);
    const body = $('.body');

    const onKey = (e) => { if (e.key === 'Escape' && !stopPick) clear(); };
    window.addEventListener('keydown', onKey, true);
    current = { frame, card, onKey, restore: () => live && live.restore() };
    $('.close').addEventListener('click', clear);

    // Beside the picture if there is room, otherwise below or above it, always on screen.
    const place = () => {
      const W = 340, gap = 10, m = 8, h = card.offsetHeight;
      const { x: vx, y: vy, w: vw, h: vh } = viewport();
      let left, top;
      if (pos.x + pos.w + gap + W <= vx + vw - m) { left = pos.x + pos.w + gap; top = pos.y; }
      else if (pos.x - gap - W >= vx + m) { left = pos.x - gap - W; top = pos.y; }
      else {
        left = Math.min(Math.max(pos.x, vx + m), vx + vw - W - m);
        top = pos.y + pos.h + gap + h <= vy + vh - m ? pos.y + pos.h + gap : pos.y - gap - h;
      }
      top = Math.min(Math.max(top, vy + m), vy + vh - h - m);
      Object.assign(card.style, { left: left + 'px', top: top + 'px' });
    };

    const loading = () => {
      $('.title').textContent = t('Translating…');
      body.innerHTML = `<div class="loading" role="status"><div class="spinner"></div>${esc(t('Reading the picture…'))}</div>`;
      place();
    };

    const error = (message, img) => {
      $('.title').textContent = t('Couldn’t translate');
      body.innerHTML = `<p class="error">${esc(message)}</p><div class="actions"></div>`;
      const actions = body.querySelector('.actions');
      if (img) {
        const retry = el('button', 'primary', esc(t('Try again')));
        retry.addEventListener('click', () => ask(img));
        actions.append(retry);
      }
      const settings = el('button', '', esc(t('Open settings')));
      settings.addEventListener('click', () => send({ type: 'options' }));
      actions.append(settings);
      place();
    };

    // The picture's pixels (for "On picture") are made ready while the translation is on its way.
    let opening = null;
    const ask = async (img) => {
      loading();
      const asking = send({ type: 'ask', img }); // sent first, so the pixels don't hold it up
      opening = SnapPixels.open(img).catch(() => null);
      const res = await asking;
      if (!current || current.card !== card) return; // closed while waiting
      if (!res.ok) return error(res.error, img);
      render(res, img);
      if (res.askTarget) targetQuestion(res.askTarget, img);
      if (res.rate) rateCard(res.rate, res.storeUrl);
      else if (res.sister) sisterCard();
    };

    const render = ({ result, source, target, model }, img) => {
      const { blocks } = result;
      const name = (l) => `${l.flag} ${l.name.charAt(0).toLocaleUpperCase() + l.name.slice(1)}`.trim();
      $('.title').textContent = source ? `${name(source)} ${SnapI18n.dir === 'rtl' ? '←' : '→'} ${name(target)}` : name(target);
      $('.model').textContent = model;
      $('.foot').hidden = false;
      // Letters Quick doesn't know (Hebrew, Bengali…) are not "no text": it says so, and where to turn.
      const unread = result.unread && t('There seems to be text here that Quick can’t read. An AI translator reads almost any language.');
      if (!blocks.length) {
        body.innerHTML = `<p class="empty">${esc(unread || t('No text found in this area.'))}</p>`;
        if (unread) {
          const settings = el('button', 'primary', esc(t('Open settings')));
          settings.addEventListener('click', () => send({ type: 'options' }));
          const actions = el('div', 'actions');
          actions.append(settings);
          body.append(actions);
        }
        // The page's own text in the area is translated all the same.
        if (live) setupViews(blocks, img, target, source);
        return place();
      }
      body.innerHTML = '';
      // Some of it read, most not. Under the list, so it stays when the card folds up for "On picture".
      if (unread && !live) $('.foot').before(el('p', 'note unread', esc(unread)));
      // The same text in several places (a product name on every card) is listed once;
      // "On picture" still shows it in each place.
      const shown = new Set();
      const listed = blocks.filter((b) => {
        const key = (b.text || b.translation).replace(/\s+/g, ' ').trim();
        if (shown.has(key)) return false;
        shown.add(key);
        return true;
      });
      for (const b of listed) {
        const row = el('div', 'block', `${b.text && b.text !== b.translation ? `<p class="src" dir="auto">${esc(b.text)}</p>` : ''}<p class="tr" dir="auto" data-copied="${esc(t('Copied'))}">${esc(b.translation)}</p>`);
        row.title = t('Click to copy');
        row.addEventListener('click', () => copy(b.translation).then(() => {
          row.classList.add('copied');
          setTimeout(() => row.classList.remove('copied'), 1200);
        }));
        body.append(row);
      }
      const copyAll = $('.copy');
      copyAll.hidden = false;
      copyAll.onclick = () => copy(listed.map((b) => b.translation).join('\n\n')).then(() => {
        copyAll.innerHTML = ICON.check;
        copyAll.classList.add('done');
        setTimeout(() => { copyAll.innerHTML = ICON.copy; copyAll.classList.remove('done'); }, 1200);
      });
      if (blocks.some((b) => b.box) || live) setupViews(blocks, img, target, source);
      place();
    };

    // "On picture" takes the original text out of the picture and sets the translation in its
    // place, in the same colour, size and alignment (lib/pixels.js, lib/typeset.js).
    // The choice is remembered for the next translation.
    const setupViews = async (blocks, img, target, source) => {
      const seg = $('.segmented');
      const px = await (opening || SnapPixels.open(img).catch(() => null));
      if (!px || !current || current.card !== card) return;
      seg.hidden = false;
      // Positions the model only guessed would put translations in the wrong places: the list
      // stays, with a word on why. On picture is still one click away.
      const unsure = guessed(blocks, px.colours);
      if (unsure) {
        body.prepend(el('p', 'note', esc(t('This model only guesses where the text is, so on the picture the translations would sit in the wrong places. Quick or Gemini put them in the right place.'))));
        place();
      }
      const rectOf = ([y1, x1, y2, x2]) => ({ x: (x1 / 1000) * pos.w, y: (y1 / 1000) * pos.h, w: ((x2 - x1) / 1000) * pos.w, h: ((y2 - y1) / 1000) * pos.h });
      // Text the translation leaves as it was (names, prices, text already in your language)
      // stays as it is on the picture: nothing is gained by redrawing it.
      // Accents don't count: misread lettering often comes back the same with them dropped.
      const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
      for (const b of blocks) b.same = plain(b.text) === plain(b.translation);
      // Where the area holds real text, that text is translated in the page itself and nothing
      // is painted over it (liveText). Painted are only the blocks in pictures.
      const texts = live ? await live.ready : null;
      if (!current || current.card !== card) return;
      const covered = (b) => texts && b.box && live.covers(rectOf(b.box));
      // Real text on the page, rather than in a picture, already says which font it is in.
      const fontAt = (box) => {
        const r = rectOf(box);
        const x = pos.x + r.x + r.w / 2 - scrollX, y = pos.y + r.y + r.h / 2 - scrollY;
        for (const n of document.elementsFromPoint(x, y)) {
          if (n === host) continue;
          if (/^(IMG|CANVAS|VIDEO|SVG|PICTURE)$/i.test(n.tagName)) return null;
          if ([...n.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim())) {
            const s = getComputedStyle(n);
            return { family: s.fontFamily, weight: s.fontWeight };
          }
        }
        return null;
      };
      let wiped = null, wipedFor = ''; // wiping takes a moment, so it is kept for switching back and forth
      const paint = () => {
        if (texts) texts.apply();
        // With guessed positions only the page's own text changes: paint would land in the wrong places.
        for (const b of blocks) b.skip = b.same || covered(b) || Boolean(unsure && texts);
        const { erase, keep, tooLong } = SnapTypeset.set({
          blocks, px, frame, size: { w: pos.w, h: pos.h }, target: target.code, source: source && source.code, fontAt,
          makeLabel: (u) => {
            const n = el('div', 'label onpic');
            n.textContent = u.text;
            n.title = u.b.text;
            return n;
          },
        });
        const key = JSON.stringify(erase);
        if (erase.length && key !== wipedFor) {
          wiped = px.erase(erase, keep);
          wiped.className = 'wiped onpic';
          wipedFor = key;
          // The wiped picture is a still of the area: where the page's own text now reflows, it
          // must not cover it. Only the wiped spots of the pictures show.
          if (texts) {
            const rects = erase.map(rectOf).map((r) => `<rect x="${r.x - 3}" y="${r.y - 3}" width="${r.w + 6}" height="${r.h + 6}"/>`).join('');
            const mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${pos.w}" height="${pos.h}">${rects}</svg>`)}")`;
            wiped.style.maskImage = wiped.style.webkitMaskImage = mask;
            wiped.style.maskSize = wiped.style.webkitMaskSize = '100% 100%';
          }
        }
        if (erase.length) frame.prepend(wiped);
        frame.classList.add('replaced');
        callouts(tooLong);
      };
      // A translation too long for its spot goes in a bubble next to it, with a line to the
      // original, which stays visible and outlined. Each bubble takes the nearest place where it
      // covers nothing else: no other bubble, painted translation, outline or the card.
      const callouts = (list) => {
        if (!list.length) return;
        const taken = [...frame.querySelectorAll('.label')].map((n) => ({ x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight }));
        taken.push({ x: card.offsetLeft - frame.offsetLeft, y: card.offsetTop - frame.offsetTop, w: card.offsetWidth, h: card.offsetHeight });
        list.forEach((b) => b.spots.forEach((s) => taken.push(rectOf(s))));
        const pad = 6; // the least room between two things
        const free = (a) => taken.every((o) => a.x + a.w + pad <= o.x || o.x + o.w + pad <= a.x || a.y + a.h + pad <= o.y || o.y + o.h + pad <= a.y);
        // What's on screen right now, in the frame's own coordinates.
        const seen = viewport();
        const minX = seen.x - pos.x + 8, maxX = seen.x - pos.x + seen.w - 8;
        const minY = seen.y - pos.y + 8, maxY = seen.y - pos.y + seen.h - 8;
        const links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        links.setAttribute('class', 'links onpic');
        frame.append(links);
        for (const b of list.sort((p, q) => p.box[0] - q.box[0] || p.box[1] - q.box[1])) {
          const r = rectOf(b.box);
          for (const s of b.spots.map(rectOf)) {
            const spot = el('div', 'spot onpic');
            Object.assign(spot.style, { left: s.x - 2 + 'px', top: s.y - 2 + 'px', width: s.w + 4 + 'px', height: s.h + 4 + 'px' });
            frame.append(spot);
          }
          const bubble = el('div', 'callout onpic');
          bubble.textContent = b.translation;
          bubble.dir = 'auto';
          bubble.title = b.text;
          frame.append(bubble);
          const w = bubble.offsetWidth, h = bubble.offsetHeight, gap = 14, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
          // Places to try: around the original, beside the picture, and right next to everything
          // already placed. One of them is always free: below all the rest.
          const xs = [cx - w / 2, r.x + r.w + gap, r.x - gap - w, pos.w + gap, -gap - w];
          const ys = [r.y + r.h + gap, r.y - gap - h, cy - h / 2];
          for (const o of taken) {
            xs.push(o.x + o.w + pad, o.x - pad - w);
            ys.push(o.y + o.h + pad, o.y - pad - h);
          }
          const tries = [];
          for (const x of new Set(xs.map((v) => Math.max(minX, Math.min(v, maxX - w))))) {
            for (const y of new Set(ys.map((v) => Math.max(v, minY)))) {
              // Below the bottom of the screen only when there is no room left on it.
              tries.push({ x, y, w, h, score: Math.hypot(x + w / 2 - cx, y + h / 2 - cy) + (y + h > maxY ? 1e6 : 0) });
            }
          }
          const at = tries.sort((p, q) => p.score - q.score).find(free);
          Object.assign(bubble.style, { left: at.x + 'px', top: at.y + 'px' });
          taken.push(at);
          // From the edge of the original to the nearest edge of the bubble.
          const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
          const bx = at.x + w / 2, by = at.y + h / 2;
          const from = [clamp(bx, r.x - 2, r.x + r.w + 2), clamp(by, r.y - 2, r.y + r.h + 2)];
          const to = [clamp(from[0], at.x, at.x + w), clamp(from[1], at.y, at.y + h)];
          const d = `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
          links.insertAdjacentHTML('beforeend', `<path class="halo" d="${d}"/><path d="${d}"/><circle cx="${from[0]}" cy="${from[1]}" r="2.5"/>`);
        }
      };
      const choose = (view) => {
        const onPicture = view === 'picture';
        seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.view === view)));
        frame.querySelectorAll('.onpic').forEach((n) => n.remove());
        frame.classList.remove('replaced');
        if (live) live.restore();
        body.hidden = onPicture;
        card.classList.toggle('collapsed', onPicture);
        // The card goes first, so the bubbles can keep clear of it.
        place();
        if (onPicture) paint();
      };
      seg.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
        choose(btn.dataset.view);
        chrome.storage.local.set({ view: btn.dataset.view }).catch(() => {});
      }));
      // On the picture is what this is for: the list opens by itself only if you chose it, or when positions can't be trusted.
      const { view = 'picture' } = await chrome.storage.local.get('view').catch(() => ({}));
      if (view === 'picture' && (!unsure || texts) && current && current.card === card) choose('picture');
    };

    // For someone new who hasn't chosen a language yet (background.js decides): is this the right
    // one? Under the title, so it stays when the card folds up for "On picture". Another language
    // translates the picture again; "Other…" opens the settings.
    const targetQuestion = (choices, img) => {
      card.querySelector('.ask')?.remove();
      const [now] = choices;
      const name = (l) => l.name.charAt(0).toLocaleUpperCase(SnapI18n.lang) + l.name.slice(1);
      const box = el('div', 'ask', `<p>${esc(t('Translation language: {language}. Is that right?', { language: name(now) }))}</p><div class="chips"></div>`);
      box.setAttribute('role', 'group');
      const chips = box.querySelector('.chips');
      for (const l of choices) {
        const b = el('button', l.code === now.code ? 'chip on' : 'chip');
        b.textContent = `${l.flag} ${name(l)}`.trim();
        b.setAttribute('aria-pressed', String(l.code === now.code));
        b.addEventListener('click', async () => {
          box.remove();
          place();
          await send({ type: 'target', code: l.code });
          if (l.code !== now.code && current && current.card === card) ask(img);
        });
        chips.append(b);
      }
      const other = el('button', 'chip', esc(t('Other…')));
      other.addEventListener('click', () => send({ type: 'options' }));
      chips.append(other);
      const keep = el('button', 'primary keep', esc(t('Yes, keep it')));
      keep.addEventListener('click', () => { box.remove(); place(); send({ type: 'target' }); });
      box.append(keep);
      $('.head').after(box);
      place();
    };

    return { ask, error };
  }

  // ---------- the review card ----------

  // After the 10th translated picture, and once more after the 100th for anyone who didn't act
  // (background.js counts and decides). Rate, share and support each end it for good; × only
  // closes it. It stays when the translation is closed: it isn't part of it.
  function rateCard(n, storeUrl) {
    const star = '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.6l1.95 4.02 4.43.62-3.22 3.1.78 4.4L8 11.65l-3.94 2.09.78-4.4L1.62 6.24l4.43-.62L8 1.6Z" fill="currentColor"/></svg>';
    const heart = '<svg class="heart" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.5S2 10 2 6a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 4-6 7.5-6 7.5Z" fill="currentColor"/></svg>';
    const link = '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M7.2 4.6l1.1-1.1a2.8 2.8 0 0 1 4 4l-1.1 1.1M8.8 11.4l-1.1 1.1a2.8 2.8 0 0 1-4-4l1.1-1.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    const count = n.toLocaleString(SnapI18n.lang);
    const card = el('div', 'rate', `
      <button class="icon x" title="${esc(t('Not now'))}" aria-label="${esc(t('Not now'))}">${ICON.close}</button>
      <div class="hello">
        <img src="${chrome.runtime.getURL('icons/filip.jpg')}" alt="" width="40" height="40">
        <div><strong>${esc(t('{n} pictures translated', { n: count }))}</strong><span>${esc(t('I make Snap Translate on my own. Any honest rating helps: it shows me what to improve and helps other people find it.'))}</span></div>
      </div>
      <button class="primary store"><span class="stars">${star.repeat(5)}</span><span>${esc(t('Rate it in the Chrome Web Store'))}</span></button>
      <div class="row">
        <button class="support">${heart}<span>${esc(t('Support the creator'))}</span></button>
        <button class="share">${link}<span>${esc(t('Share with a friend'))}</span></button>
      </div>`);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', t('Rate it in the Chrome Web Store'));
    ui.querySelector('.rate')?.remove();
    ui.append(card);
    const $ = (s) => card.querySelector(s);
    $('.x').addEventListener('click', () => card.remove());
    // The stars fill one by one and empty again, three times, then stay empty: any number of
    // stars is welcome. Without motion they stay empty from the start.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const stars = [...card.querySelectorAll('.store .stars svg')];
      const seq = [0, 1, 2, 3, 4, 5, 5, 5, 5, 4, 3, 2, 1, 0, 0, 0];
      let i = 0;
      const tick = setInterval(() => {
        if (!card.isConnected || i >= seq.length * 3) return clearInterval(tick);
        const lit = seq[i++ % seq.length];
        stars.forEach((x, k) => x.classList.toggle('on', k < lit));
      }, 170);
    }
    $('.store').addEventListener('click', () => { send({ type: 'rated', open: 'store' }); card.remove(); });
    $('.support').addEventListener('click', () => { send({ type: 'rated', open: 'support' }); card.remove(); });
    $('.share').addEventListener('click', async () => {
      await copy(storeUrl);
      send({ type: 'rated' });
      card.className = 'rate thanks';
      card.innerHTML = `<button class="icon x" title="${esc(t('Close'))}" aria-label="${esc(t('Close'))}">${ICON.close}</button>
        <span class="stars">${star}</span><div><strong>${esc(t('Thank you!'))}</strong><span>${esc(t('The link is copied. Send it to someone who’d like it.'))}</span></div>`;
      $('.x').addEventListener('click', () => card.remove());
      setTimeout(() => card.remove(), 8000);
    });
  }

  // ---------- Subtitle Overlay, the creator's other extension ----------

  // Once, after the 30th translated picture (background.js decides). Both the button and ×
  // end it for good, and the popup's footer card about it with it. The same card as Subtitle
  // Overlay's about Snap Translate, turned around: Filip's photo, a frame from Tears of Steel
  // (as in Subtitle Overlay's store screenshots) whose subtitle turns into the reader's
  // language, three facts. The subtitle starts in Japanese, or in French for anyone who reads
  // Japanese, Chinese or Korean. The lines are the ones Subtitle Overlay's screenshots show.
  const FILM_FROM = { ja: 'あなたなしでは出発しません。', fr: 'Je ne pars pas sans toi.' };
  function sisterCard() {
    const so = '<svg viewBox="0 0 128 128" aria-hidden="true"><rect width="128" height="128" rx="28" fill="#7c3aed"/><rect x="26" y="66" width="76" height="12" fill="#fff"/><rect x="38" y="90" width="52" height="12" fill="#fff"/></svg>';
    const pic = `<div class="pic"><img src="${chrome.runtime.getURL('icons/filip.jpg')}" alt="" width="38" height="38">${so}</div>`;
    const check = '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const lang = SnapI18n.lang;
    const from = /^(ja|zh|ko)/.test(lang) ? 'fr' : 'ja';
    const name = (code) => {
      let n = code;
      try { n = new Intl.DisplayNames([lang], { type: 'language' }).of(code); } catch (e) {}
      return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1);
    };
    // "Subtitle Overlay" in the sentence is bold: the sentence is split around the name.
    const intro = esc(t('I also make Subtitle Overlay: subtitles on any video, translated into your language.')).replace('Subtitle Overlay', '<b>Subtitle Overlay</b>');
    const card = el('div', 'rate', `
      <button class="icon x" title="${esc(t('Not now'))}" aria-label="${esc(t('Not now'))}">${ICON.close}</button>
      <div class="who">${pic}<div><strong>${esc(t('Hi, Filip here'))}</strong><span>${intro}</span></div></div>
      <div class="film" aria-hidden="true" style="background-image: url('${chrome.runtime.getURL('icons/film.jpg')}')">
        <div class="line orig" lang="${from}">${esc(FILM_FROM[from])}</div>
        <div class="line tr" lang="${lang}" dir="${SnapI18n.dir}">${esc(t('I’m not leaving without you.'))}</div>
        <div class="scan"></div>
        <div class="pair" dir="${SnapI18n.dir}">${so}<span class="from">${esc(name(from))}</span><i>${SnapI18n.dir === 'rtl' ? '←' : '→'}</i><span class="to">${esc(name(lang))}</span></div>
        <div class="bar"></div>
      </div>
      <span class="credit">Tears of Steel © Blender Foundation · CC BY 3.0</span>
      <ul class="facts">
        <li>${check}${esc(t('The same languages as Snap Translate'))}</li>
        <li>${check}${esc(t('Free and open source'))}</li>
        <li>${check}${esc(t('YouTube, Netflix and other video sites'))}</li>
      </ul>
      <button class="primary add">${esc(t('Add to Chrome'))}</button>`);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Subtitle Overlay');
    // A page that refuses the photo gets the icon alone.
    card.querySelector('.pic img').addEventListener('error', (e) => e.target.remove());
    ui.querySelector('.rate')?.remove();
    ui.append(card);
    const $ = (s) => card.querySelector(s);
    // The subtitle switches between the original and the reader's language by itself, over and
    // over while the card is open (nobody has to hover): the translation stays longer.
    const film = $('.film');
    const step = (translated) => {
      if (!film.isConnected) return; // the card is gone (closed, or thanked)
      film.classList.toggle('translated', translated);
      film.classList.toggle('back', !translated);
      setTimeout(() => step(!translated), translated ? 3600 : 2000);
    };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(() => step(true), 1400);
    $('.x').addEventListener('click', () => { send({ type: 'sister' }); card.remove(); });
    $('.add').addEventListener('click', () => {
      send({ type: 'sister', open: true });
      card.className = 'rate thanks';
      card.innerHTML = `<button class="icon x" title="${esc(t('Close'))}" aria-label="${esc(t('Close'))}">${ICON.close}</button>
        ${pic}<div><strong>${esc(t('Thanks, that makes me happy ♥'))}</strong><span>${esc(t('Subtitle Overlay opened in a new tab.'))}</span></div>`;
      card.querySelector('.pic img').addEventListener('error', (e) => e.target.remove());
      $('.x').addEventListener('click', () => card.remove());
      setTimeout(() => card.remove(), 8000);
    });
  }

  // Some models read a picture well but only guess where its text is (gemma3 put made-up boxes
  // in one corner, or stepped them across the picture). Such a box gives itself away: too small
  // for letters the model could have read (under 6 px of the picture per line), blank inside,
  // or mostly on the same place as another piece of text. When most boxes look like that,
  // none can be trusted.
  // ---------- the whole page ----------

  // Every text on the page translated in the page itself, the same way as real text in an area
  // (liveText): only the words of each text node change, so the page keeps its layout, links and
  // styles, and lays itself out again. What is on screen (and a screen around it) goes first; the
  // rest of the page follows in the background while you read, so it is ready when you scroll.
  // Text the page adds later (more results, an opened menu) is translated when it shows up.
  // A paragraph on its way pulses gently. The bar at the bottom shows the progress, switches back
  // to the original and closes it all.
  //
  // With an AI translator a whole page takes a while, so by default it goes in two passes, as in
  // Subtitle Overlay: Google Translate's quick draft first, in a moment, then the AI improves it
  // paragraph by paragraph, in the same order (what is on screen first). Each pass is a "lane"
  // with its own queue and progress. The draft never replaces a paragraph already improved.
  let page = null;
  // Translations stay for as long as you are on this page: turned on again after ×, the page is
  // translated at once, with no new requests. Kept per translator and language.
  const memory = new Map();

  async function translatePage() {
    ensureHost();
    if (page) return page.showTranslation();
    const known = new Map(); // text node -> { node, orig, now, g }
    const groups = new Map(); // paragraph, button, heading -> { el, nodes, st, back, seen, pulse }, in page order
    let lanes = [], showing = true, filled = false, timer = 0, langs = memory.langs || '', model = '';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const trim = (s) => s.replace(/\s+/g, ' ').trim();

    const blocks = new WeakMap(); // looked up once per element: a long page has thousands
    const blockOf = (e) => {
      if (blocks.has(e)) return blocks.get(e);
      const b = e.parentElement && /^(inline|contents)$/.test(getComputedStyle(e).display) ? blockOf(e.parentElement) : e;
      blocks.set(e, b);
      return b;
    };
    // Only the first pass pulses: a paragraph in the draft is already readable while it improves.
    const pulse = (g, on) => {
      if (on && !g.pulse) {
        g.pulse = reduce ? g.el.animate([{ opacity: 0.55 }], { duration: 1, fill: 'forwards' })
          : g.el.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: 900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      } else if (!on && g.pulse) {
        g.pulse.cancel();
        g.pulse = null;
      }
    };
    const waiting = (s) => s === 'queued' || s === 'pending';
    const settled = (s) => s === 'done' || s === 'failed' || s === 'pending';

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const g = groups.get(e.target);
        if (!g) continue;
        g.seen = e.isIntersecting;
        if (g.seen) want(g);
        else lanes.forEach((L) => leave(L, g));
        pulse(g, g.seen && waiting(g.st[0]));
      }
      for (const L of lanes) L.sorted = -1; // scrolled (the window or a box in the page): sort again
      // Once what is on screen is known, the rest of the page queues up behind it.
      if (!filled) {
        filled = true;
        for (const g of groups.values()) want(g);
      }
    }, { rootMargin: '100% 0px' }); // a screen above and below

    const want = (g) => lanes.forEach((L) => wantIn(L, g));
    // Into a lane's queue: on screen to the front, the rest behind. Something waiting in the
    // back that comes on screen moves to the front.
    function wantIn(L, g) {
      if (!showing || !g.el.isConnected) return;
      const i = L.i;
      if (g.st[i] === 'queued' && g.seen && g.back[i]) {
        L.rest.splice(L.rest.indexOf(g), 1);
        g.back[i] = false;
        L.urgent.push(g);
        return schedule();
      }
      if (g.st[i] !== 'new') return;
      if (!g.seen && !filled) return; // the background waits for the first look at the screen
      if (!g.seen && near(L)) return;
      if (i === 0 && lanes[1] && g.st[1] === 'done') { g.st[0] = 'done'; return; } // improved already
      g.st[i] = 'queued';
      g.back[i] = !g.seen;
      L.total++;
      (g.back[i] ? L.rest : L.urgent).push(g);
      if (g.back[i]) L.sorted = -1;
      if (i === 0) pulse(g, g.seen);
      schedule();
    }
    // The AI improving Google's draft works only near the screen: it is slow (a model on this
    // computer) or paid, and the draft already covers the rest of the page.
    const near = (L) => L.i === 1;
    // Scrolled away before its turn came: out of the front of the queue. Near-screen work is
    // dropped (it queues again when it comes back), the rest waits behind.
    function leave(L, g) {
      const i = L.i;
      if (g.st[i] !== 'queued' || g.back[i]) return;
      L.urgent.splice(L.urgent.indexOf(g), 1);
      if (near(L)) { g.st[i] = 'new'; L.total--; return; }
      g.back[i] = true;
      L.rest.push(g);
      L.sorted = -1;
    }
    // The back of the queue nearest the screen first, not from the top of the page: what you
    // scrolled past waits longest (it counts three times its distance, as reading goes down).
    function sortRest(L) {
      const y = scrollY, h = innerHeight;
      if (L.sorted === y || L.rest.length < 2) return;
      L.sorted = y;
      const d = new Map(L.rest.map((g) => {
        const r = g.el.getBoundingClientRect();
        return [g, r.top > h ? r.top - h : r.bottom < 0 ? -r.bottom * 3 : 0];
      }));
      L.rest.sort((a, b) => d.get(a) - d.get(b));
    }
    const schedule = () => { if (!timer) timer = setTimeout(() => { timer = 0; flush(); }, 80); };
    const again = (g) => { g.st = g.st.map(() => 'new'); want(g); };

    // Text nodes under root, each joined to its paragraph.
    const add = (n) => {
      if (known.has(n) || !/\p{L}/u.test(n.nodeValue)) return;
      const parent = n.parentElement;
      if (!parent || parent.closest('script, style, noscript, textarea, template, code, pre, kbd, [contenteditable=""], [contenteditable="true"]')) return;
      const block = blockOf(parent);
      const f = { node: n, orig: n.nodeValue, now: null, g: null };
      known.set(n, f);
      let g = groups.get(block);
      if (!g) {
        g = { el: block, nodes: [f], st: lanes.map(() => 'new'), back: [], sent: [], key: [], seen: false };
        f.g = g;
        groups.set(block, g);
        io.observe(block);
        want(g);
        return;
      }
      f.g = g;
      g.nodes.push(f);
      // A new piece in a paragraph already sent or translated: the whole sentence again.
      if (g.st.some(settled)) again(g);
    };
    const collect = (root) => {
      if (root.nodeType === 3) return add(root);
      if (root.nodeType !== 1 || root === host || SKIP_TAGS.test(root.tagName) || root.isContentEditable) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT
          : n === host || SKIP_TAGS.test(n.tagName) || n.isContentEditable ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP),
      });
      for (let n; (n = walker.nextNode());) add(n);
    };

    // A lane's translation into the page. A piece the translation left empty (its words went to
    // a neighbour) is emptied too, so no original words are left in a translated sentence.
    // No translation at all: as it was.
    const put = (L, g, pieces, words) => {
      g.st[L.i] = 'done';
      L.done++;
      if (L.i === 0) pulse(g, false);
      if (!words.some((w) => trim(w))) return;
      if (L.i === 0 && lanes[1] && g.st[1] === 'done') return; // the draft never replaces the improved one
      pieces.forEach((f, j) => {
        const v = f.node.nodeValue;
        if (v !== f.orig && v !== f.now) return; // the page changed it meanwhile: it goes again
        f.now = f.orig.match(/^\s*/)[0] + trim(words[j] || '') + f.orig.match(/\s*$/)[0];
        if (showing) f.node.nodeValue = f.now;
      });
    };

    // Several paragraphs per request, a few requests at a time. What is on screen goes in small
    // requests, so it comes back quickly; the rest in bigger ones (bigger still for Google, which
    // is free), so a long page needs fewer.
    const flush = () => { lanes.forEach(flushLane); bar.update(); };
    function flushLane(L) {
      while (L.running < L.parallel && (L.urgent.length || L.rest.length)) {
        const front = L.urgent.length > 0, queue = front ? L.urgent : L.rest;
        if (!front) sortRest(L);
        const max = front ? { n: 30, chars: 3000 } : L.quick ? { n: 80, chars: 10000 } : { n: 40, chars: 5000 };
        const batch = [];
        let chars = 0;
        while (queue.length && batch.length < max.n && chars < max.chars) {
          const g = queue.shift();
          if (!g.el.isConnected) { g.st[L.i] = 'new'; L.total--; if (L.i === 0) pulse(g, false); continue; }
          const texts = g.nodes.map((f) => trim(f.orig));
          const json = JSON.stringify(texts);
          // Remembered from before: at once. For the draft, the improved translation is better still.
          const better = lanes[1] && L.i === 0 && memory.get(lanes[1].key + '\u0000' + json);
          if (better && g.st[1] !== 'done') {
            const L1 = lanes[1];
            if (g.st[1] === 'new') L1.total++; // counted here, as it would have been in its own queue
            for (const q of [L1.urgent, L1.rest]) { const k = q.indexOf(g); if (k >= 0) q.splice(k, 1); } // no need to ask again
            put(L1, g, g.nodes.slice(), better);
          }
          if (better) { put(L, g, g.nodes.slice(), better); continue; }
          const key = L.key + '\u0000' + json;
          if (memory.has(key)) { put(L, g, g.nodes.slice(), memory.get(key)); continue; }
          g.st[L.i] = 'pending';
          g.sent[L.i] = g.nodes.slice();
          g.key[L.i] = key;
          batch.push({ g, texts });
          chars += texts.join('').length;
        }
        if (!batch.length) continue;
        L.running++;
        send({ type: 'texts', groups: batch.map((b) => b.texts), quick: L.quick }).then((res) => {
          L.running--;
          if (!page || page.id !== id) return;
          if (!res.ok) {
            L.failed += batch.length;
            L.lastError = res.error || '';
            batch.forEach(({ g }) => {
              if (g.st[L.i] !== 'pending') return;
              g.st[L.i] = 'failed';
              if (L.i === 0) pulse(g, false);
            });
          } else {
            if (res.target) {
              langs = res.source && res.source.code !== res.target.code ? `${res.source.flag} ${res.source.name} → ${res.target.flag} ${res.target.name}` : `${res.target.flag} ${res.target.name}`;
              memory.langs = langs;
            }
            batch.forEach(({ g }, i) => {
              const words = res.translations[i] || [];
              memory.set(g.key[L.i], words);
              if (g.st[L.i] === 'pending') put(L, g, g.sent[L.i], words); // changed while away: it went again
            });
          }
          flush();
        });
      }
    }

    // Text the page adds or changes later. Our own changes (a translation, the original put
    // back) are recognised by their words and left alone.
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') {
          const f = known.get(r.target);
          if (!f) { add(r.target); continue; }
          const v = r.target.nodeValue;
          if (v === f.orig || v === f.now) continue;
          f.orig = v;
          f.now = null;
          if (f.g.st.some(settled)) again(f.g);
        } else {
          r.addedNodes.forEach(collect);
        }
      }
    });

    const setShowing = (on) => {
      showing = on;
      for (const f of known.values()) {
        if (f.now == null) continue;
        if (on && f.node.nodeValue === f.orig) f.node.nodeValue = f.now;
        if (!on && f.node.nodeValue === f.now) f.node.nodeValue = f.orig;
      }
      if (on) for (const g of groups.values()) want(g);
      else {
        for (const L of lanes) {
          for (const g of [...L.urgent, ...L.rest]) { g.st[L.i] = 'new'; L.total--; if (L.i === 0) pulse(g, false); }
          L.urgent.length = L.rest.length = 0;
        }
      }
      bar.update();
    };

    const bar = (() => {
      const n = el('div', 'pagebar', `
        <div class="state"><div class="spinner"></div><span class="done" hidden>${ICON.check}</span>
          <div class="text"><span class="what"></span><span class="langs" dir="auto"></span><span class="improve" hidden></span><span class="err" hidden></span></div></div>
        <div class="btns">
          <button class="retry" hidden>${esc(t('Try again'))}</button>
          <button class="toggle"></button>
          <button class="icon close" title="${esc(t('Close'))}" aria-label="${esc(t('Close'))}">${ICON.close}</button>
        </div>`);
      n.setAttribute('role', 'status');
      ui.append(n);
      const $ = (q) => n.querySelector(q);
      $('.toggle').addEventListener('click', () => setShowing(!showing));
      $('.close').addEventListener('click', () => page.close());
      $('.retry').addEventListener('click', () => {
        for (const L of lanes) L.failed = 0;
        for (const g of groups.values()) {
          if (!g.st.includes('failed')) continue;
          g.st = g.st.map((s) => (s === 'failed' ? 'new' : s));
          want(g);
        }
        bar.update();
      });
      const busyIn = (L) => !!L && showing && (L.running > 0 || L.urgent.length > 0 || L.rest.length > 0);
      return {
        el: n,
        update() {
          const [L0, L1] = lanes;
          const busy0 = showing && (!L0 || busyIn(L0) || !filled), busy1 = busyIn(L1);
          const failed = lanes.reduce((a, L) => a + L.failed, 0);
          $('.spinner').hidden = !busy0 && !busy1;
          $('.done').hidden = busy0 || busy1 || !showing || failed > 0;
          $('.what').textContent = !showing ? t('Original page') : busy0 ? t('Translating the page…') : t('Page translated');
          $('.langs').textContent = busy0 && L0 && L0.total ? `${langs ? langs + ' · ' : ''}${L0.done} / ${L0.total}` : langs;
          $('.langs').hidden = !$('.langs').textContent;
          // The second pass: how far the AI has got, then which one improved it.
          const improve = !L1 || !showing ? '' : busy1 ? `${t('Improving with {model}…', { model })} ${L1.done} / ${L1.total}`
            : L1.done && !L1.failed ? t('Improved with {model}', { model }) : '';
          $('.improve').textContent = improve;
          $('.improve').hidden = !improve;
          const err = lanes.find((L) => L.failed);
          $('.err').hidden = !err || !showing;
          $('.err').textContent = !err ? '' : `${err.i === 1 ? t('Couldn’t improve part of the page.') : t('Couldn’t translate part of the page.')} ${err.lastError}`.trim();
          $('.retry').hidden = !failed || !showing || busy0 || busy1;
          $('.toggle').textContent = showing ? t('Show original') : t('Show translation');
        },
      };
    })();

    const id = Symbol('page');
    page = {
      id,
      showTranslation: () => setShowing(true),
      close() {
        mo.disconnect();
        io.disconnect();
        clearTimeout(timer);
        for (const L of lanes) L.urgent.length = L.rest.length = 0;
        for (const g of groups.values()) pulse(g, false);
        for (const f of known.values()) if (f.now != null && f.node.nodeValue === f.now) f.node.nodeValue = f.orig;
        bar.el.remove();
        page = null;
      },
    };
    bar.update();
    // Which translator and language: what is remembered belongs to them.
    const lang = await send({ type: 'lang' });
    if (!page || page.id !== id) return;
    const provider = lang.ok ? lang.provider : 'quick', target = lang.ok ? lang.target : '';
    model = lang.model || provider;
    const lane = (i, quick, parallel) => ({ i, quick, parallel, key: `${quick ? 'quick' : provider}:${target}`, urgent: [], rest: [], sorted: -1, running: 0, done: 0, total: 0, failed: 0, lastError: '' });
    lanes = provider === 'quick' ? [lane(0, true, 3)]
      : lang.draft ? [lane(0, true, 3), lane(1, false, 2)]
      : [lane(0, false, 2)];
    collect(document.body);
    if (!groups.size) filled = true; // nothing to translate: no first look will come
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    bar.update();
  }

  // ---------- real text on the page ----------

  // The text in the area that is real text on the page, not pixels of a picture: a button, a
  // heading, a paragraph. Translated as text (background.js translateTexts) and put into the page
  // itself, so the page lays it out again: a longer translation wraps onto two lines and the
  // button below moves down, and it keeps working when the window is resized. Each text node
  // keeps its listeners and styles; only its words change. restore() puts the original back.
  // Null when there is none. rect is in window coordinates.
  const SKIP_TAGS = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|OPTION|TEMPLATE|svg|CANVAS|IFRAME|CODE|PRE|KBD)$/i;
  // Not text hidden under something else (a menu, a dialog over it). A see-through layer on top
  // doesn't hide it: Apple, among many, lays an empty link over a whole tile to make it clickable.
  const SOLID_TAGS = /^(IMG|VIDEO|CANVAS|IFRAME|PICTURE|svg|EMBED|OBJECT)$/i;
  // A layer you can read through: no picture, only colours and gradients that are mostly clear
  // (a shade over a card's text, a light scrim at the bottom of a tile). A dark backdrop under a
  // dialog is not: the text under it is not what you are looking at.
  const alphaOf = (c) => {
    if (c === 'transparent') return 0;
    const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
    if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
    const rgba = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
    return rgba ? parseFloat(rgba[1]) : 1;
  };
  function seeThrough(s) {
    if (/url\(|image-set|element\(|paint\(/i.test(s.backgroundImage)) return false;
    const colours = [s.backgroundColor, ...(s.backgroundImage.match(/(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)|\btransparent\b/gi) || [])];
    return colours.every((c) => alphaOf(c) <= 0.4);
  }
  // Text that lets clicks through (pointer-events: none, again Apple's tiles) is left out of
  // elementsFromPoint, so for that one look it takes clicks; its own style is put back at once.
  function onTop(el, x, y) {
    let stack;
    if (getComputedStyle(el).pointerEvents === 'none') {
      const had = el.getAttribute('style'), old = el.style.getPropertyValue('pointer-events'), prio = el.style.getPropertyPriority('pointer-events');
      el.style.setProperty('pointer-events', 'auto', 'important');
      stack = document.elementsFromPoint(x, y);
      el.style.setProperty('pointer-events', old, prio);
      if (had === null) el.removeAttribute('style');
    } else stack = document.elementsFromPoint(x, y);
    for (const n of stack) {
      if (n === el || el.contains(n) || n.contains(el)) return true;
      if (n === host) continue;
      const s = getComputedStyle(n);
      const clear = !SOLID_TAGS.test(n.tagName) && seeThrough(s) && !/[1-9]/.test(s.backdropFilter) && !n.textContent.trim();
      if (!clear && s.opacity !== '0' && s.visibility !== 'hidden') return false;
    }
    return false;
  }
  function liveText(rect) {
    if (!document.body) return null;
    const hits = (r) => r.width > 0 && r.height > 0 && r.right > rect.x && r.left < rect.x + rect.w && r.bottom > rect.y && r.top < rect.y + rect.h;
    // Most of the line inside the area, not a sliver at its edge.
    const mostly = (r) => {
      const w = Math.min(r.right, rect.x + rect.w) - Math.max(r.left, rect.x), h = Math.min(r.bottom, rect.y + rect.h) - Math.max(r.top, rect.y);
      return w > 0 && h > 0 && h >= r.height * 0.5 && w >= Math.min(r.width * 0.5, 40);
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1) return n === host || SKIP_TAGS.test(n.tagName) || n.isContentEditable ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        return /\p{L}/u.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    const found = [], range = document.createRange();
    for (let n; (n = walker.nextNode()) && found.length < 400;) {
      const parent = n.parentElement;
      if (!parent || !hits(parent.getBoundingClientRect())) continue;
      range.selectNodeContents(n);
      const lines = [...range.getClientRects()].filter(hits);
      if (!lines.some(mostly)) continue;
      // Faded out is still translated: it is usually text that fades in with an animation (Apple's
      // "Hello." that grows into "Hello, hello."), and would come in untranslated.
      if (!parent.checkVisibility({ visibilityProperty: true })) continue;
      const l = lines.find(mostly);
      if (!onTop(parent, l.left + l.width / 2, l.top + l.height / 2)) continue;
      found.push({ node: n, parent, orig: n.nodeValue, rects: lines });
    }
    if (!found.length) return null;
    // Pieces of one paragraph, button or heading are sent together, so the sentence stays whole.
    const blockOf = (e) => {
      while (e.parentElement && /^(inline|contents)$/.test(getComputedStyle(e).display)) e = e.parentElement;
      return e;
    };
    const groups = new Map();
    for (const f of found) {
      const b = blockOf(f.parent);
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b).push(f);
    }
    const list = [...groups.values()];
    const trim = (s) => s.replace(/\s+/g, ' ').trim();
    // The places the original text took, in the frame's coordinates (as the picture blocks are).
    const spots = found.flatMap((f) => f.rects.map((r) => ({ x: r.left - rect.x, y: r.top - rect.y, w: r.width, h: r.height })));
    let applied = false, words = null;
    const restore = () => {
      if (!applied) return;
      applied = false;
      for (const f of found) if (f.node.nodeValue === f.now) f.node.nodeValue = f.orig;
    };
    const ready = send({ type: 'texts', groups: list.map((g) => g.map((f) => trim(f.orig))) }).then((res) => {
      if (!res.ok) return null;
      words = res.translations;
      return {
        apply() {
          if (applied) return;
          applied = true;
          list.forEach((g, i) => g.forEach((f, j) => {
            // As for the whole page: an empty piece in a translated sentence is emptied too.
            if (!(words[i] || []).some((w) => trim(w))) { f.now = f.orig; return; }
            const tr = trim(words[i][j] || '');
            // The spaces around it stay: they part it from the words next to it.
            f.now = (f.orig.match(/^\s*/)[0]) + tr + (f.orig.match(/\s*$/)[0]);
            f.node.nodeValue = f.now;
          }));
        },
      };
    }, () => null);
    // A picture block lies on real text when most of it is covered by the text's lines.
    const covers = (r) => {
      let inside = 0;
      for (const s of spots) {
        const w = Math.min(r.x + r.w, s.x + s.w) - Math.max(r.x, s.x), h = Math.min(r.y + r.h, s.y + s.h) - Math.max(r.y, s.y);
        if (w > 0 && h > 0) inside += w * h;
      }
      return inside >= r.w * r.h * 0.3;
    };
    return { ready, restore, covers };
  }

  function guessed(blocks, colours) {
    if (blocks.some((b) => b.lines)) return false; // Quick measures every line it reads
    const placed = blocks.filter((b) => b.box);
    const area = (x) => (x[2] - x[0]) * (x[3] - x[1]);
    const shared = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const wrong = placed.filter((b) => {
      const c = colours(b.box);
      return c.height / b.text.split('\n').length < 6 || c.inked < 0.03
        || placed.some((o) => o !== b && shared(o.box, b.box) > 0.4 * Math.min(area(o.box), area(b.box)));
    });
    return wrong.length * 2 > placed.length;
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // Some pages block the clipboard API; the old way still works there.
      const t = Object.assign(document.createElement('textarea'), { value: text });
      t.style.cssText = 'position:fixed;opacity:0;';
      document.body.append(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
  }
})();

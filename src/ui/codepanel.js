// Filming helper: open the app with ?code (http://localhost:8766/?code) and a panel shows
// the real source code of whatever world you are on. Without ?code this does nothing.

if (new URLSearchParams(location.search).has('code')) start();

async function start() {
  const read = async (path) => (await (await fetch(path, { cache: 'no-store' })).text()).split(/\r?\n/);
  const files = ['data/data.js', 'data/nibiru.js', 'main.js', 'world/models.js', 'world/nibiruworlds.js',
    'world/nibiruplanet.js', 'world/gatetraffic.js', 'world/holygalaxy.js',
    'world/ground.js', 'world/city/capital.js', 'world/city/paradise.js', 'world/city/lands.js', 'world/city/skyport.js'];
  const [data, nibiru, main, models, worlds, skin, traffic, galaxy, ground, capital, paradise, lands, skyport] = await Promise.all(files.map((f) => read('src/' + f)));

  // the Origins stories: their words, and the files that draw their scenes (in the order the app loads them)
  const { JOURNEYS } = await import('../data/origins-data.js');
  const story = await read('src/data/origins-data.js');
  const player = await read('src/origins/origins.js');
  const sceneFiles = ['science-genesis-quran', 'genesis-day-six', 'earth-future', 'creation-hindu-maori-norse',
    'creation-egypt-babylon-dreaming', 'missions-apollo-voyager-cassini', 'missions-mars-pluto-webb-artemis',
    'powers-of-ten', 'life-of-a-star', 'exoplanets'].map((n) => `src/origins/scenes/${n}.js`);
  const scenes = await Promise.all(sceneFiles.map(read));
  // the other screens of the app
  const UI_FILES = ['ui', 'planetarium', 'timechamber', 'building', 'timemachine', 'car', 'buggy', 'chase', 'journey', 'vault',
    'moonrace', 'landing', 'security', 'player', 'photo', 'range', 'gear', 'handover', 'race', 'moon', 'studio', 'wormhole',
    'rocket', 'station', 'capsule', 'ship', 'parking'];
  const U = Object.fromEntries(await Promise.all(UI_FILES.map(async (n) => [n, await read(`src/ui/${n}.js`)])));
  const { ui, planetarium: sky, timechamber: chamber, building, timemachine: machine } = U;

  const css = document.createElement('style');
  css.textContent = `
    #codepanel { position: fixed; z-index: 88; left: 12px; top: 90px; bottom: 150px; width: min(46vw, 620px);
      display: flex; flex-direction: column; background: #1f1f1f; border: 1px solid #2b2b2b;
      border-radius: 10px; overflow: hidden; color: #d4d4d4; font: 18px/1.55 Consolas, 'Courier New', monospace; }
    /* colours of the VS Code "Dark Modern" theme */
    #codepanel header { font-size: 18px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 14px; background: #181818; border-bottom: 1px solid #2b2b2b; }
    #codepanel b { flex: 1; font-size: 1.15em; color: #ffffff; }
    #codepanel button { background: #313131; color: #cccccc; border: 0; border-radius: 4px; padding: 4px 11px; font: inherit; cursor: pointer; }
    #codepanel pre { color-scheme: dark; margin: 0;padding: 12px 14px 40px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
    #codepanel.closed { bottom: auto !important; height: auto !important; }
    #codepanel.closed pre, #codepanel.closed .grip { display: none; }
    #codepanel header { cursor: move; user-select: none; touch-action: none; }
    #codepanel pre { flex: 1; min-height: 0; }
    #codepanel .edit { outline: none; caret-color: #aeafad; user-select: text; -webkit-user-select: text; cursor: text;
      border-left: 2px solid transparent; padding-left: 4px; }
    #codepanel .edit:focus { border-left-color: #0078d4; background: #232323; }
    /* clean mode (press X): only the 3D view and the code, for filming */
    body.clean :is(.topbar, .bottom, .panel, .tourbar, .timeline, .hint, .menu, #labels, #banner, #toast, #surfaceHud,
      .v-head, .v-pad, .v-bar, .o-bar.top, .o-ctl) { display: none !important; }
    body.clean #codepanel button, body.clean #codepanel .grip { display: none; }
    #codepanel .grip { position: absolute; touch-action: none; }
    #codepanel .grip.right { top: 0; right: 0; bottom: 18px; width: 8px; cursor: ew-resize; }
    #codepanel .grip.bottom { left: 0; right: 18px; bottom: 0; height: 8px; cursor: ns-resize; }
    #codepanel .grip.corner { right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize;
      background: linear-gradient(135deg, transparent 50%, #0078d4 50%); }
    #codepanel .h { display: block; margin-top: 14px; color: #ffffff; background: #0078d4; border-radius: 4px; padding: 1px 8px; font-weight: bold; }
    #codepanel .comment { color: #6a9955; }
    #codepanel .string { color: #ce9178; }
    #codepanel .number { color: #b5cea8; }
    #codepanel .control { color: #c586c0; }
    #codepanel .keyword { color: #569cd6; }
    #codepanel .func { color: #dcdcaa; }
    #codepanel .type { color: #4ec9b0; }
    #codepanel .variable { color: #9cdcfe; }
    #codepanel .constant { color: #4fc1ff; }
    #codepanel .b0 { color: #ffd700; }
    #codepanel .b1 { color: #da70d6; }
    #codepanel .b2 { color: #179fff; }
    /* the look: an editor window */
    #codepanel { border-color: #3a3d45; border-radius: 14px; font-family: 'Cascadia Code', 'Cascadia Mono', Consolas, monospace;
      box-shadow: 0 22px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(0, 0, 0, 0.4); }
    #codepanel header { gap: 6px; padding: 10px 12px 10px 16px; background: linear-gradient(#23252b, #1b1c21); border-bottom: 1px solid #33363f; }
    #codepanel b { display: flex; align-items: center; gap: 10px; font: 600 1.05em 'Segoe UI', system-ui, sans-serif; letter-spacing: 0.02em; }
    #codepanel b::before { content: ''; flex: none; width: 10px; height: 10px; border-radius: 50%; background: #3fb950; box-shadow: 0 0 10px #3fb950; }
    #codepanel button { background: transparent; color: #aeb4c0; border: 1px solid #3a3d45; border-radius: 7px; padding: 3px 10px;
      font: 0.85em 'Segoe UI', system-ui, sans-serif; transition: background 0.15s, color 0.15s; }
    #codepanel button:hover { background: #2f333c; color: #ffffff; }
    #codepanel pre { padding: 4px 0 30px; background: #1e1f24; scrollbar-width: thin; scrollbar-color: #4a4e59 transparent; font-family: inherit; }
    #codepanel .h { display: flex; align-items: center; gap: 10px; margin: 16px 12px 0; padding: 8px 12px; background: #282b33;
      border-radius: 9px 9px 0 0; border-left: 3px solid #3794ff; font: 600 0.9em 'Segoe UI', system-ui, sans-serif; letter-spacing: 0.06em; }
    #codepanel .num { flex: none; min-width: 1.7em; height: 1.7em; border-radius: 50%; background: #3794ff; color: #ffffff;
      display: inline-flex; align-items: center; justify-content: center; font-size: 0.9em; }
    #codepanel .file { display: block; margin: 0 12px; padding: 5px 15px 6px; background: #282b33; color: #b4bccb;
      border-bottom: 1px solid #373b45; font: 0.95em 'Segoe UI', system-ui, sans-serif; }
    #codepanel .note { display: block; margin: 0 12px; padding: 4px 15px; background: #2b3326; color: #a9d18e; font: 0.76em 'Segoe UI', system-ui, sans-serif; }
    #codepanel .edit { margin: 0 12px; padding: 8px 8px 10px 0; background: #17181c; border-left: 0; border-radius: 0 0 9px 9px; counter-reset: line; line-height: 1.6; }
    #codepanel .edit:focus { background: #14151a; box-shadow: inset 0 0 0 1px #3794ff; }
    /* one row per line: its number on the left, and a long line wraps under its own indent */
    #codepanel .line { display: block; position: relative; counter-increment: line; padding-left: calc(3.6em + var(--indent, 0) * 1ch); text-indent: calc(var(--indent, 0) * -1ch); }
    #codepanel .line::before { content: counter(line); position: absolute; left: 0; width: 2.9em; text-align: right; text-indent: 0; color: #5a606e; user-select: none; }
    #codepanel .line:hover { background: rgba(255, 255, 255, 0.045); }
    #codepanel .line:hover::before { color: #c9d1d9; }
    /* spotlight: tap a line and everything else steps back */
    #codepanel .line { transition: opacity 0.45s ease, transform 0.35s ease-out, background 0.45s ease, box-shadow 0.45s ease; }
    #codepanel pre:has(.line.spot, .line.aim) .line:not(.spot, .aim) { opacity: 0.28; }
    #codepanel .line.spot, #codepanel .line.aim { background: rgba(55, 148, 255, 0.24); box-shadow: inset 4px 0 0 #3794ff, 0 0 18px rgba(55, 148, 255, 0.35); transform: scale(1.04); transform-origin: left center; }
    #codepanel .h, #codepanel .file { cursor: pointer; }
    #codepanel .edit.whole .line, #codepanel .edit.zooming .line { transition: opacity 0.6s; }
    #codepanel .edit { transition: background 0.6s, box-shadow 0.6s; }
    #codepanel pre:has(.edit.whole) .edit:not(.whole) .line { opacity: 0.28; }
    #codepanel .edit.whole { background: rgba(55, 148, 255, 0.13); box-shadow: inset 4px 0 0 #3794ff, 0 0 18px rgba(55, 148, 255, 0.35); }
    /* a narrow panel (a phone): the title bar stays on one row, with small picture buttons and just the name */
    #codepanel { container: codepanel / inline-size; }
    @container codepanel (max-width: 660px) {
      #codepanel header { flex-wrap: nowrap; gap: 4px; padding: 8px 8px 8px 10px; }
      #codepanel b { flex: 1; min-width: 0; gap: 7px; font-size: 14px; line-height: 1.15; overflow: hidden; }
      #codepanel b .lead { display: none; }
      #codepanel header button { flex: none; width: 27px; height: 32px; padding: 0; font-size: 0; }
      #codepanel header button[data-text='phone']::after { content: '\\25AF'; font-size: 18px; }
      #codepanel header button::after { content: attr(data-text); font-size: 14px; }
      #codepanel header button[data-text='build']::after { content: '\\2692'; font-size: 17px; }
      #codepanel header button[data-text='scroll']::after { content: '\\25B6'; }
      #codepanel header button[data-text='stop']::after { content: '\\25A0'; }
      #codepanel header button[data-text='reset']::after { content: '\\21BA'; font-size: 18px; }
      #codepanel header button[data-text='clean']::after { content: '\\26F6'; }
      #codepanel header button[data-text='hide']::after { content: '\\25B2'; }
      #codepanel header button[data-text='show']::after { content: '\\25BC'; }
    }
    #codecaption { position: fixed; z-index: 89; pointer-events: none; text-align: center; color: #ffffff; line-height: 1.15;
      font: 800 clamp(28px, 5.5vmin, 60px) 'Segoe UI', system-ui, sans-serif; text-shadow: 0 2px 4px #000000, 0 0 22px #000000, 0 0 40px #000000; }
    #codecaption .dots { display: flex; justify-content: center; gap: 10px; margin-top: 14px; }
    #codecaption .dots i { width: 28px; height: 7px; border-radius: 4px; background: rgba(255, 255, 255, 0.25); }
    #codecaption .dots i.on { background: #ffc94d; box-shadow: 0 0 14px #ffc94d; }
    /* upright mode (press U): a phone with a tall 9:19.5 screen, the world on top and the code underneath */
    .codephone { position: fixed; z-index: 87; display: none; pointer-events: none; left: var(--frame-left); top: var(--frame-top);
      width: var(--frame); height: var(--frame-high); border-radius: calc(var(--frame) / 11);
      box-shadow: 0 0 0 9px #0b0c10, 0 0 0 11px #565a66, 0 0 34px 14px rgba(120, 150, 220, 0.22), 0 0 0 200vmax #05060a; }
    .codephone::before, .codephone::after { content: ''; position: absolute; left: 50%; translate: -50% 0; border-radius: 99px; }
    .codephone::before { top: 9px; width: 27%; height: calc(var(--frame) / 20); background: #000000; }
    .codephone::after { bottom: 7px; width: 34%; height: 5px; background: rgba(255, 255, 255, 0.75); }
    body.upright .codephone { display: block; }
    /* your logo, top right of the phone screen and nowhere else */
    .codelogo { position: fixed; z-index: 89; display: none; pointer-events: none; object-fit: contain; filter: drop-shadow(0 0 4px #000000);
      width: calc(var(--frame) * 0.1); height: calc(var(--frame) * 0.14);
      left: calc(var(--frame-left) + var(--frame) * 0.85); top: calc(var(--frame-top) + var(--frame-high) * 0.022); }
    body.upright .codelogo { display: block; }
    /* in the middle of the phone, down to the home bar */
    body.upright #codepanel { left: calc(var(--frame-left) + 10px) !important; width: calc(var(--frame) - 20px) !important;
      top: calc(var(--frame-top) + var(--frame-high) * 0.41) !important; bottom: calc(var(--frame-top) + 20px) !important;
      right: auto !important; height: auto !important; font-size: calc(var(--frame) / 28 * var(--frame-text, 1)) !important;
      border-radius: 16px 16px calc(var(--frame) / 14) calc(var(--frame) / 14); }
    body.upright #codepanel { background: rgba(24, 26, 33, 0.94); border: 1px solid rgba(120, 165, 255, 0.45);
      box-shadow: 0 -8px 30px rgba(55, 148, 255, 0.2), 0 10px 30px rgba(0, 0, 0, 0.6); }
    body.upright #codepanel header { justify-content: center; padding: 12px; background: linear-gradient(#262b38, #1b1e26);
      border-bottom: 1px solid rgba(120, 165, 255, 0.3); }
    body.upright #codepanel b { flex: none; letter-spacing: 0.22em; font-size: 15px; }
    body.upright #codepanel pre { scrollbar-width: none; background: transparent; padding-top: 2px; }
    /* minimised (- or tap the name): the code slides down to its name bar. closed (0 or the cross): it goes altogether */
    body.upright #codepanel { transition: top 0.9s cubic-bezier(0.45, 0, 0.2, 1), opacity 0.9s; }
    body.upright #codepanel.folded { top: calc(var(--frame-top) + var(--frame-high) - 68px) !important; }
    body.upright #codepanel.gone { top: calc(var(--frame-top) + var(--frame-high) - 68px) !important; }
    body.upright #codepanel.folded pre { opacity: 0; }
    #codepanel { transition: opacity 0.9s; }
    #codepanel.gone { opacity: 0; pointer-events: none; }
    #codepanel .win { display: none; }
    body.upright #codepanel header { position: relative; }
    body.upright #codepanel .win { display: block; position: absolute; top: 50%; translate: 0 -50%; width: 26px; height: 26px;
      border-radius: 50%; background: rgba(255, 255, 255, 0.09); color: #c9d1d9; font: 600 17px/25px 'Segoe UI', system-ui, sans-serif;
      text-align: center; cursor: pointer; }
    body.upright #codepanel .win.min { right: 46px; }
    body.upright #codepanel .win.shut { right: 12px; }
    #codepanel pre { transition: opacity 0.6s; }
    /* asked during a build: a small sign that it will happen at the end */
    #codepanel[data-wait='folded'] b::after { content: '\\25BE'; margin-left: 4px; color: #3794ff; }
    #codepanel[data-wait='gone'] b::after { content: '\\2715'; margin-left: 4px; color: #3794ff; }
    body.upright #codepanel .h { margin: 12px 6px 0; }
    body.upright #codepanel .say, body.upright #codepanel .note, body.upright #codepanel .file { margin: 0 6px; }
    body.upright #codepanel .edit { margin: 0 6px; line-height: 1.7; }
    body.upright #codepanel .line { padding-left: calc(2.5em + var(--indent, 0) * 1ch); }
    body.upright #codepanel .line::before { width: 1.8em; }
    body.upright #codecaption { font-size: calc(var(--frame) / 12); text-wrap: balance; }
    body.staged #labels { display: none !important; }
    /* what the code below does, in everyday words */
    #codepanel .say { display: block; margin: 0 12px; padding: 8px 15px; background: #233044; color: #e6edf7; font: 500 0.95em 'Segoe UI', system-ui, sans-serif; }
    @media (max-aspect-ratio: 1/1) { #codepanel { right: 8px; left: 8px; width: auto; top: 52%; bottom: 8px; } }
  `;
  document.head.append(css);

  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const panel = el('aside');
  panel.id = 'codepanel';
  const head = el('header');
  const title = el('b');
  const smaller = el('button', 'A−');
  const bigger = el('button', 'A+');
  const reset = el('button', 'reset');
  reset.title = 'Undo everything you typed for this world';
  const hide = el('button', 'hide');
  const clean = el('button', 'clean');
  clean.title = 'Hide all buttons (press X to bring them back)';
  const pre = el('pre');
  const roll = el('button', 'scroll');
  roll.title = 'Glide down through the code (press P to start or stop)';
  head.append(title, smaller, bigger, roll, reset, clean, hide);
  panel.append(head, pre);
  document.body.append(panel);

  // lets the styles above see what each button says, and leave "You are on:" out when there is no room
  const label = () => {
    for (const button of head.querySelectorAll('button')) button.dataset.text = button.textContent;
    const lead = title.firstChild?.nodeType === 3 && title.textContent.match(/^You are( on)?: /);
    if (!lead) return;
    const name = title.textContent.slice(lead[0].length);
    title.textContent = '';
    title.append(el('span', lead[0], 'lead'), name);
  };
  new MutationObserver(label).observe(head, { childList: true, subtree: true, characterData: true });
  label();

  let size = 18;
  const resize = (d) => { size = Math.min(34, Math.max(12, size + d)); panel.style.fontSize = size + 'px'; };
  smaller.onclick = () => resize(-2);
  bigger.onclick = () => resize(2);
  // hide rolls the code up into the title bar like a curtain, show rolls it down again
  let curtain;
  hide.onclick = () => {
    const from = panel.offsetHeight; // where it is now, also if it was still rolling
    curtain?.cancel();
    const closing = hide.textContent === 'hide';
    hide.textContent = closing ? 'show' : 'hide';
    panel.classList.remove('closed');
    const to = closing ? head.offsetHeight + panel.offsetHeight - panel.clientHeight : panel.offsetHeight;
    const roll = panel.animate([{ height: from + 'px' }, { height: to + 'px' }],
      { duration: 600, easing: 'ease-in-out', fill: 'forwards' });
    curtain = roll;
    roll.onfinish = () => {
      if (roll !== curtain) return; // you clicked again meanwhile
      if (closing) panel.classList.add('closed');
      roll.cancel();
    };
  };
  // scrolling the code must not zoom the 3D view
  panel.addEventListener('wheel', (e) => e.stopPropagation());

  // ---------- grab the title bar to move it, pull an edge or the corner to resize it ----------
  const KEY = 'codepanel-box';
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const place = ({ x, y, w, h }) => {
    w = clamp(w, 280, innerWidth);
    h = clamp(h, 140, innerHeight);
    x = clamp(x, 0, innerWidth - w);
    y = clamp(y, 0, innerHeight - 60); // the title bar stays reachable
    Object.assign(panel.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', right: 'auto', bottom: 'auto' });
  };
  const box = () => {
    const r = panel.getBoundingClientRect();
    // while hidden the panel is small, so keep the size it had when open
    const open = !panel.classList.contains('closed');
    return { x: r.left, y: r.top, w: open ? r.width : parseFloat(panel.style.width) || 620, h: open ? r.height : parseFloat(panel.style.height) || 500 };
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(box())); } catch {} };
  const draggable = (handle, change) => {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const from = box();
      const move = (m) => place(change(from, m.clientX - e.clientX, m.clientY - e.clientY));
      const stop = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('lostpointercapture', stop);
        save();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', stop);
    });
  };
  const grip = (cls, change) => {
    const g = el('div', '', 'grip ' + cls);
    panel.append(g);
    draggable(g, change);
  };
  draggable(head, (b, dx, dy) => ({ ...b, x: b.x + dx, y: b.y + dy }));
  grip('right', (b, dx) => ({ ...b, w: Math.min(b.w + dx, innerWidth - b.x) }));
  grip('bottom', (b, dx, dy) => ({ ...b, h: Math.min(b.h + dy, innerHeight - b.y) }));
  grip('corner', (b, dx, dy) => ({ ...b, w: Math.min(b.w + dx, innerWidth - b.x), h: Math.min(b.h + dy, innerHeight - b.y) }));
  // double-click the title bar to put it back where it started
  head.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    for (const p of ['left', 'top', 'width', 'height', 'right', 'bottom']) panel.style[p] = '';
    try { localStorage.removeItem(KEY); } catch {}
  });
  // remember where you left it
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) place(saved);
  } catch {}

  // ---------- finding the code in the real files ----------
  const dedent = (lines) => {
    const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    return lines.map((l) => l.slice(pad));
  };
  // lines of a file (main.js unless told otherwise) from the one containing `from` to the next one containing `to`
  const cut = (from, to, close = '', lines = main) => {
    const a = lines.findIndex((l) => l.includes(from));
    const b = a < 0 ? -1 : lines.findIndex((l, i) => i >= a && l.includes(to));
    if (b < 0) return null;
    const code = dedent(lines.slice(a, b + 1));
    if (close) code.push(close);
    return { line: a + 1, code };
  };
  // a whole function or if-branch: up to where the indent comes back to where it started
  const whole = (lines, from) => {
    const a = lines.findIndex((l) => l.includes(from));
    if (a < 0) return null;
    const indent = lines[a].match(/^ */)[0];
    // a function written on one line
    const one = lines[a];
    if (/[}\])]\s*[;,]?\s*$/.test(one) && one.split('{').length === one.split('}').length) return { line: a + 1, code: dedent([one]) };
    let b = a + 1;
    while (b < lines.length && !lines[b].startsWith(indent + '}')) b++;
    const code = dedent(lines.slice(a, b));
    code.push(lines[b].slice(indent.length).startsWith('} else') ? '}' : lines[b].slice(indent.length));
    code[0] = code[0].replace(/^\} else /, '');
    return { line: a + 1, code };
  };
  // the entry for one world in data.js or nibiru.js, without its moons and long texts
  const entry = (id) => {
    const find = id.startsWith('gate-') ? "id: 'gate-' + p.id" : `id: '${id}', name:`;
    for (const [file, lines] of [['src/data/data.js', data], ['src/data/nibiru.js', nibiru]]) {
      const a = lines.findIndex((l) => l.includes(find));
      if (a < 0) continue;
      const code = [lines[a].replace(/^(\s*)(?:(?:moon|planet)\()?\{ /, '$1')];
      for (let i = a + 1; i < lines.length; i++) {
        const t = lines[i].trim();
        if (t.startsWith('moons:') || /^\}\)?[,;]?$/.test(t)) break;
        if (!/^(tagline|stats|about|fact|sky):/.test(t)) code.push(lines[i]);
      }
      // one setting per line, so it reads well on video
      const split = code.flatMap((l) => l.trim().split(/, (?=[A-Za-z0-9]+: )(?![^{[]*[}\]])/).map((p) => p.replace(/,$/, '') + ','));
      return { file, line: a + 1, code: split };
    }
    return null;
  };

  // ---------- tidying the layout (what you see only; your files stay as they are) ----------
  const CDN = 'https://cdn.jsdelivr.net/npm/prettier@3.3.3/';
  const formatter = Promise.all(['standalone.mjs', 'plugins/babel.mjs', 'plugins/estree.mjs'].map((f) => import(CDN + f)))
    .catch(() => null); // offline: the code is shown as it is in the file
  const tidied = new Map();
  // some pieces are only part of a file (an object, a list item), so they are wrapped to make them readable to the formatter
  const WRAPS = [['', ''], ['({\n', '\n});'], ['[\n', '\n];']];
  const tidy = async (code) => {
    if (tidied.has(code)) return tidied.get(code);
    const tools = await formatter;
    if (!tools) return code;
    const [prettier, babel, estree] = tools;
    let result = code;
    for (const [open, close] of WRAPS) {
      try {
        const out = (await prettier.format(open + code + close, {
          parser: 'babel', plugins: [babel, estree.default || estree], printWidth: 56, singleQuote: true,
        })).trimEnd();
        // take the wrapping off again
        result = open ? dedent(out.split('\n').slice(1, -1)).join('\n') : out;
        break;
      } catch {}
    }
    tidied.set(code, result);
    return result;
  };

  // ---------- drawing it ----------
  // comment, string, number, name, bracket
  const TOKENS = /(\/\/.*$)|('[^']*'|`[^`]*`)|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)|([()[\]{}])/g;
  let depth = 0; // brackets are coloured by how deep they are, like VS Code
  const nameClass = (name, before, after) => {
    if (/^(if|else|for|return|while|break|continue|await|import|export|from)$/.test(name)) return 'control';
    if (/^(const|let|var|new|function|true|false|null|undefined|this|async|of|in)$/.test(name)) return 'keyword';
    if (/\bnew\s+(\w+\.)?$/.test(before) && !after.startsWith('.')) return 'type';
    if (after.startsWith('(')) return 'func';
    if (name === 'THREE' || name === 'Math') return 'type';
    if (/\bconst\s+([\w$]+\s*=[^,;]*,\s*)?$/.test(before) || /^[A-Z_]{2,}$/.test(name)) return 'constant';
    return 'variable';
  };
  const colour = (box, line) => {
    const target = el('span', '', 'line');
    target.style.setProperty('--indent', line.length - line.trimStart().length);
    box.append(target);
    let last = 0;
    for (const m of line.matchAll(TOKENS)) {
      const [text, comment, string, number, name, bracket] = m;
      let cls = comment ? 'comment' : string ? 'string' : number ? 'number' : '';
      if (name) cls = nameClass(name, line.slice(0, m.index), line.slice(m.index + text.length));
      if (bracket) {
        if (')]}'.includes(bracket)) depth = Math.max(0, depth - 1);
        cls = 'b' + (depth % 3);
        if ('([{'.includes(bracket)) depth++;
      }
      target.append(line.slice(last, m.index), el('span', text, cls));
      last = m.index + text.length;
    }
    target.append(line.slice(last) + '\n');
  };
  const paint = (target, text) => {
    target.textContent = '';
    depth = 0;
    text.split('\n').forEach((line) => colour(target, line));
  };

  // ---------- live: the numbers you type move the real planet on screen (nothing is saved) ----------
  const DEG = Math.PI / 180;
  // setting name: the smallest and biggest value the planet will accept
  const LIMITS = {
    radius: [0.05, 30], a: [1, 1000], e: [0, 0.9], incl: [-180, 180], node: [-360, 360], peri: [-360, 360],
    L0: [-360, 360], period: [1, 1e6], rotDays: [-1000, 1000], tilt: [-360, 360],
  };
  const edits = new Map(); // world id -> what has been changed on it

  const readNumbers = (text) => {
    const found = {};
    for (const [, key, value] of text.matchAll(/^[ \t]*(\w+):[ \t]*(-?(?:\d+\.?\d*|\.\d+))[ \t]*,?[ \t]*(?:\/\/.*)?$/gm)) {
      if (LIMITS[key]) found[key] = Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], Number(value)));
    }
    return found;
  };

  // the orbit circle drawn for a planet, same maths as main.js
  const drawOrbit = (b) => {
    if (!b.line) return;
    const { e = 0, peri = 0, a } = b.def;
    const w = peri * DEG;
    const points = b.line.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const E = (i / (points.count - 1)) * Math.PI * 2;
      const x = a * (Math.cos(E) - e);
      const z = -a * Math.sqrt(1 - e * e) * Math.sin(E);
      points.setXYZ(i, x * Math.cos(w) + z * Math.sin(w), 0, -x * Math.sin(w) + z * Math.cos(w));
    }
    points.needsUpdate = true;
    b.line.geometry.computeBoundingSphere();
  };

  // size and distance are multiplied on top of what the app sets (it re-sets them for true scale)
  const stretch = (state) => {
    const { b, grow, far } = state;
    if (b.tilt.scale.x !== state.setSize) state.size = b.tilt.scale.x;
    state.setSize = state.size * grow;
    b.tilt.scale.setScalar(state.setSize);
    if (b.atmos) b.atmos.scale.setScalar(state.setSize);
    b.r = b.def.radius * state.setSize;
    if (!b.line || !b.def.a) return;
    if (b.a !== state.setDist) state.dist = b.a;
    state.setDist = state.dist * far;
    b.a = state.setDist;
    b.line.scale.setScalar(b.a / b.def.a);
  };

  const live = (id, text) => {
    const b = window.__solar?.api?.byId?.[id];
    if (!b?.tilt || !b.mesh) return;
    let state = edits.get(id);
    if (!state) {
      state = { b, original: { ...b.def }, grow: 1, far: 1, size: b.tilt.scale.x, dist: b.a };
      state.setSize = state.size;
      state.setDist = state.dist;
      edits.set(id, state);
    }
    const { original } = state;
    const typedNow = readNumbers(text);
    // a setting that is missing or half typed falls back to the real value
    const value = (key) => typedNow[key] ?? original[key];

    state.grow = value('radius') / original.radius;
    if (original.a) state.far = value('a') / original.a;
    for (const key of ['e', 'peri', 'period', 'rotDays']) {
      if (original[key] !== undefined || typedNow[key] !== undefined) b.def[key] = value(key);
    }
    if (!b.def.period) b.def.period = original.period;
    if (!b.def.rotDays) b.def.rotDays = original.rotDays;
    if (original.M0 !== undefined) b.def.M0 = original.M0 + (value('L0') ?? 0) - (original.L0 ?? 0);

    const lean = (value('tilt') || 0) * DEG;
    if (b.def.tiltAxis === 'x') b.tilt.rotation.x = -lean;
    else b.tilt.rotation.z = lean;
    if (id !== 'moon' && id !== 'sun') b.pivot.rotation.set((value('incl') || 0) * DEG, (value('node') || 0) * DEG, 0);
    if (id !== 'moon' && id !== 'earth') drawOrbit(b);
    stretch(state);
  };

  // ---------- typing in the panel (your files are never changed) ----------
  const typed = new Map(); // what you typed, kept until the page is reloaded
  // where the cursor or selection is, counted in characters
  const caret = (box) => {
    const sel = getSelection();
    if (!sel.rangeCount || !box.contains(sel.anchorNode) || !box.contains(sel.focusNode)) return null;
    const range = sel.getRangeAt(0);
    const before = document.createRange();
    before.selectNodeContents(box);
    before.setEnd(range.startContainer, range.startOffset);
    const a = before.toString().length;
    return [a, a + range.toString().length];
  };
  const putCaret = (box, at) => {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (at < node.length || (at === node.length && !node.data.endsWith('\n'))) { getSelection().collapse(node, at); return; }
      at -= node.length;
    }
  };
  const editor = (key, original, onChange) => {
    const box = el('div', '', 'edit');
    box.contentEditable = 'plaintext-only';
    box.spellcheck = false;
    const history = [];
    // the painted text always ends with one extra newline, so leave that one out
    const read = () => box.textContent.replace(/\n$/, '');
    let text = typed.get(key) ?? original;
    const set = (next, at) => {
      const before = text;
      text = next;
      typed.set(key, text);
      paint(box, text);
      if (at != null) putCaret(box, at);
      onChange?.(text);
      if (at != null) flash(before, at);
    };
    // a number you change lights its line up, so whoever watches sees what moved the world
    const flash = (before, at) => {
      const row = text.slice(0, at).split('\n').length - 1;
      const numbers = (t) => (t.split('\n')[row]?.match(/\d+/g) || []).join();
      if (numbers(before) === numbers(text)) return;
      box.querySelectorAll('.line')[row]?.animate([
        { background: 'rgba(255, 196, 0, 0.6)', boxShadow: 'inset 4px 0 0 #ffc400, 0 0 22px rgba(255, 196, 0, 0.7)' },
        { background: 'rgba(255, 196, 0, 0)', boxShadow: 'inset 4px 0 0 rgba(255, 196, 0, 0), 0 0 22px rgba(255, 196, 0, 0)' },
      ], { duration: 1600, easing: 'ease-in' });
    };
    const insert = (add) => {
      const [a, b] = caret(box) || [text.length, text.length];
      history.push([text, a]);
      set(text.slice(0, a) + add + text.slice(b), a + add.length);
    };
    paint(box, text);
    // show a neater layout, unless you have already typed here
    box.tidyUp = async () => {
      const neat = await tidy(original);
      if (typed.has(key) || history.length) return;
      text = neat;
      paint(box, text);
    };
    box.addEventListener('input', (e) => {
      if (e.isComposing) return;
      const at = caret(box)?.[0];
      history.push([text, at]);
      set(read(), at);
    });
    box.addEventListener('compositionend', () => set(read(), caret(box)?.[0]));
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const a = caret(box)?.[0] ?? text.length;
        insert('\n' + text.slice(0, a).split('\n').pop().match(/^ */)[0]); // keep the indent
      } else if (e.key === 'Tab') {
        e.preventDefault();
        insert('  ');
      } else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        const last = history.pop();
        if (last) set(...last);
      } else if (e.key === 'Escape') box.blur();
    });
    return box;
  };

  let shown = '';
  const section = (name, file, part, say) => {
    if (!part) return;
    const isNumbers = file.startsWith('src/data/');
    // only balls (planets, moons and stars) can be changed live
    const note = isNumbers && window.__solar?.api?.byId?.[shown]?.mesh ? '// change a number and watch the planet\n' : '';
    const heading = el('span', '', 'h');
    const [, number, words] = name.match(/^(?:(\d+)\. )?(.*)$/);
    if (number) heading.append(el('span', number, 'num'));
    heading.append(words);
    pre.append(heading);
    if (note) pre.append(el('span', 'Change a number and watch the planet', 'note'));
    if (say) pre.append(el('span', say, 'say'));
    const id = shown;
    const box = editor(`${id}|${name}`, part.code.join('\n'), isNumbers ? (text) => live(id, text) : null);
    pre.append(box);
    // the planets' numbers are already one per line
    if (!/data\/(data|nibiru)\.js$/.test(file)) box.tidyUp();
  };

  const MAIN = 'src/main.js';
  // the usual way a ball-shaped world is built
  const ballSteps = (def) => {
    const ball = cut('} else geo = new THREE.SphereGeometry', '} else geo = new THREE.SphereGeometry');
    if (ball) ball.code = ball.code.map((l) => l.replace('} else ', ''));
    section('2. THE BALL', MAIN, ball, 'This makes a round ball, the shape of the world.');
    if (def.kind === 'star') section('3. THE SURFACE', MAIN, cut("if (def.kind === 'star') {", 'mat = new THREE.MeshBasicMaterial', '}'), 'This makes the surface glow with its own light.');
    else section('3. THE SURFACE', MAIN, cut('mat = new THREE.MeshStandardMaterial({', 'metalness: 0,', '});'), 'This wraps a picture around the ball, like the paper on a globe.');
    section('4. PUT IT IN SPACE', MAIN, cut('b.mesh = new THREE.Mesh(geo, mat);', 'b.tilt.add(b.mesh);'), 'This joins the shape to its surface and places it in the scene.');
    let n = 5;
    if (def.clouds) section(`${n++}. CLOUDS`, MAIN, cut('if (def.clouds) {', 'b.tilt.add(b.clouds);', '}'), 'This adds a second, see-through ball just above the ground for the clouds.');
    if (def.atmos) section(`${n++}. ATMOSPHERE`, MAIN, cut('if (def.atmos) {', 'b.holder.add(b.atmos);', '}'), 'This wraps the world in a thin glow: its air.');
    if (def.rings) section(`${n++}. RINGS`, MAIN, cut('if (def.rings) {', 'b.tilt.add(b.ring);', '}'), 'This draws the flat rings around the world.');
    section('THE WHOLE FUNCTION', MAIN, whole(main, 'function build(def, parent) {'), 'All the parts above, together: the function that builds a world.');
    return n;
  };

  // ---------- walking on the ground in the cities of Nibiru ----------
  // place: its name, the file and the function that builds it
  const PLACES = {
    anu: ['THE GREAT ZIGGURAT', 'capital', capital, 'export function buildCapital('],
    garden: ['DILMUN, THE HOLY GARDEN', 'paradise', paradise, 'export function buildParadise('],
    eridu: ['ERIDU', 'lands', lands, 'function buildEridu('],
    uruk: ['URUK', 'lands', lands, 'function buildUruk('],
    nippur: ['NIPPUR', 'lands', lands, 'function buildNippur('],
    sippar: ['SIPPAR', 'lands', lands, 'function buildSippar('],
    ur: ['UR', 'lands', lands, 'function buildUr('],
    skyport: ['THE SKYPORT', 'skyport', skyport, 'export function buildSkyport('],
  };
  let inGarden = false;
  // where you are standing, or null when you are out in space
  const standing = () => {
    const visit = window.__solar?.api?.visiting?.();
    if (!visit?.active || !visit.world) { inGarden = false; return null; }
    // the same edges the app uses for the garden's light and music
    const holy = visit.world.holy;
    if (holy > 0.5) inGarden = true;
    else if (holy < 0.15) inGarden = false;
    return inGarden ? 'garden' : visit.world.placeId;
  };
  const showPlace = (place) => {
    const [name, file, lines, from] = PLACES[place];
    title.textContent = `You are in: ${name}`;
    section('1. HOW THIS PLACE IS BUILT', `src/world/city/${file}.js`, whole(lines, from));
    section('2. HOW YOU WALK AND FLY', 'src/world/ground.js', whole(ground, 'function update(dt, t, keys) {'));
  };

  // ---------- Origins stories ----------
  const showStory = (key) => {
    const [jid, i] = key.split('/');
    if (jid === 'menu') {
      title.textContent = 'Origins: the menu';
      section('THE STORY MENU', 'src/origins/origins.js', whole(player, 'function showMenu() {'));
      return;
    }
    const chapter = JOURNEYS[jid].chapters[i];
    title.textContent = `${JOURNEYS[jid].name}: ${chapter.name}`;
    // the last file that defines a scene is the one the app uses
    for (let f = scenes.length - 1; f >= 0; f--) {
      const a = scenes[f].findIndex((l) => l.startsWith(`SCENES.${chapter.scene} = `));
      if (a < 0) continue;
      const b = scenes[f].findIndex((l, n) => n > a && l === '};');
      section('1. HOW THIS SCENE IS BUILT', sceneFiles[f], { line: a + 1, code: scenes[f].slice(a, b + 1) });
      break;
    }
    const from = story.findIndex((l) => l.includes(`id: '${chapter.id}'`));
    if (from >= 0) {
      let to = from + 1;
      while (to < story.length && !/\{ id: 'o-|^\s*\],/.test(story[to])) to++;
      section('2. THE WORDS ON SCREEN', 'src/data/origins-data.js', { line: from + 1, code: dedent(story.slice(from, to)) });
    }
    section('3. HOW A CHAPTER PLAYS', 'src/origins/origins.js', whole(player, 'function loadChapter(i) {'));
  };

  // ---------- the other screens ----------
  // name: when it is on screen, its title, and [heading, file, lines, function] for each part
  const SCREENS = {
    chamber: ['#chamber:not(.hidden)', 'THE TIME MACHINE ROOM', [['HOW THE ROOM IS BUILT', 'timechamber', chamber, 'function build() {'], ['PULLING THE LEVER', 'timechamber', chamber, 'function fire(k) {']]],
    sky: ['#planetarium:not(.hidden)', 'THE PLANETARIUM', [['WHERE A PLANET IS IN YOUR SKY', 'planetarium', sky, 'function horiz('], ['DRAWING THE SKY', 'planetarium', sky, 'function frame(now) {']]],
    compare: ['#modal:not(.hidden)', 'COMPARE WORLDS', [['COMPARING TWO WORLDS', 'ui', ui, 'function renderCompare(']], 'Compare worlds'],
    weight: ['#modal:not(.hidden)', 'YOUR WEIGHT', [['YOUR WEIGHT ON OTHER WORLDS', 'ui', ui, 'function openWeight() {']], 'Your weight'],
    quiz: ['#modal:not(.hidden)', 'THE SPACE QUIZ', [['THE QUIZ', 'ui', ui, 'function openQuiz() {']], /Question|Quiz/],
    eclipses: ['#modal:not(.hidden)', 'ECLIPSES', [['FINDING THE NEXT ECLIPSE', 'ui', ui, 'function openEclipses() {']], 'Eclipses'],
    gates: ['#modal:not(.hidden)', 'THE GATE NETWORK', [['THE GATE MAP', 'ui', ui, 'function openGates() {']], 'Gate network'],
    surface: ['#surfaceHud:not(.hidden)', 'STANDING ON', [['LANDING ON A WORLD', 'main', main, 'function enterSurface(b) {']]],
    time: ['#timeline:not(.hidden)', 'THE TIME MACHINE', [['TRAVELLING TO A YEAR', 'timemachine', machine, 'function travel(y, done) {'], ['TYPING A YEAR', 'timemachine', machine, 'export function parseYear(']]],
  };
  // what covers the planets right now, or null
  const screen = () => {
    const root = document.getElementById('origins');
    if (root && !root.classList.contains('hidden')) {
      const name = document.getElementById('oJourney')?.textContent;
      const j = Object.values(JOURNEYS).find((x) => x.name === name);
      const i = root.querySelector('.o-seg.cur')?.dataset.i;
      return root.classList.contains('playing') && j && i !== undefined ? `story:${j.id}/${i}` : 'story:menu';
    }
    for (const [key, [selector, , , heading]] of Object.entries(SCREENS)) {
      const found = document.querySelector(selector);
      if (!found) continue;
      if (heading) {
        const text = found.querySelector('h2')?.textContent || '';
        const small = found.textContent.slice(0, 200);
        if (heading instanceof RegExp ? !(heading.test(small)) : !text.includes(heading)) continue;
      }
      return 'screen:' + key + (key === 'surface' ? '/' + document.getElementById('hudName').textContent : '');
    }
    // inside the secret lab: whatever you are doing or standing at right now
    if (document.querySelector('.walk:not(.hidden)')) {
      const { doing, phase } = window.__solar?.api?.building?.live?.() || {};
      // the flight to space has its own part for each stage
      const stage = doing === 'journey' ? Object.entries(FLIGHT).find(([, [phases]]) => phases.includes(phase))?.[0] : null;
      return 'lab:' + (doing || 'person') + (stage ? '/' + stage : '');
    }
    return null;
  };

  // ---------- the secret lab: the code of whatever you are doing, or of you when you are doing nothing ----------
  // each part: [heading, file, function to show] or [heading, file, [from, to, closing line]]
  const CAR = ['THE DRIVING', 'car', 'function drive() {'];
  const ACT = {
    person: ['YOU, THE PERSON', [
      ['HOW YOUR BODY MOVES, EVERY FRAME', 'player', 'update(dt, t, x, z, dx, dz, face, holding'],
      ['HOW YOU WALK AROUND', 'building', ['if (keys.KeyW || keys.ArrowUp) fz -= 1', 'else if (ok(me.x, nz)) me.z = nz;']],
      ['WHAT PRESSING E DOES HERE', 'building', 'function interact() {'],
      ['WAVING AND DANCING', 'player', 'emote(name, h) {']]],
    studio: ['CHOOSING WHO TO BE', [['THE DRESSING ROOM', 'studio', 'export function createStudio(']]],
    jail: ['IN THE DETENTION CELL', [['THE CELL', 'security', 'export function createPrison('], ['THE GUARD', 'building', 'function askGuard() {']]],
    alarm: ['THE ALARM', [['THE SIREN', 'security', 'export function siren('], ['THE ZAPPER', 'security', 'export function createZap(']]],
    timewarp: ['TRAVELLING IN TIME', [['STARTING THE WARP', 'building', 'function startWarp(act) {'], ['THE WARP, EVERY FRAME', 'building', 'function warping(dt) {']]],
    console: ['THE TIME MACHINE CONSOLE', [['DRAWING THE CONSOLE', 'building', 'function drawConsole() {'],
      ['THE BUTTONS', 'building', ["consoleEl.addEventListener('click'", "if ('room' in d)", '});']]]],
    wormhole: ['BEING DRAWN INTO THE WORMHOLE', [['THE PULL', 'building', 'function drawn(dt, gate, g, across, free, act, open) {'],
      ['THE WORMHOLE GATE', 'wormhole', 'export function createWormholeGate('], ['COMING OUT AGAIN', 'building', 'function settle() {']]],
    car: ['DRIVING THE CAR', [CAR, ['EVERY FRAME', 'car', 'function update(dt, clock, me, input) {'], ['ENGINE SOUND', 'car', 'function sound(dt, throttle) {'],
      ['GETTING IN AND OUT', 'car', 'function enter(me) {'], ['GETTING OUT', 'car', 'function leave(me) {']]],
    chase: ['THE POLICE CHASE', [['STARTING IT', 'chase', 'function begin() {'], ['THE THIEF RUNS', 'chase', 'function flee(dt) {'],
      ['WIN OR LOSE', 'chase', 'function finish(won) {'], CAR]],
    race: ['THE RACE', [['STARTING IT', 'race', 'function begin() {'], ['THE FINISH', 'race', 'function finish() {'], CAR]],
    carnear: ['GETTING IN THE CAR', [['THE F KEY', 'building', 'function carKey() {'], ['GETTING IN', 'car', 'function enter(me) {'], ['THE CAR PARK', 'parking', 'export function createParking(']]],
    moonrace: ['THE MOON BUGGY RACE', [['STARTING IT', 'moonrace', 'function begin(buggy) {'], ['THE FINISH', 'moonrace', 'function finish() {'], ['DRIVING', 'buggy', 'function drive(dt, input, out) {']]],
    buggy: ['DRIVING THE MOON BUGGY', [['DRIVING', 'buggy', 'function drive(dt, input, out) {'], ['THE JETS', 'buggy', 'function hop() {'], ['THE LIGHTS', 'buggy', 'function lights(on) {'],
      ['GETTING OFF', 'buggy', 'function leave() {']]],
    buggynear: ['THE MOON BUGGY', [['GETTING ON', 'buggy', 'function enter(me) {'], ['HOW IT IS BUILT', 'buggy', 'function build() {']]],
    landing: ['LANDING THE SHIP ON THE MOON', [['EVERY FRAME', 'landing', 'step(dt, t, thrust, camera, pilot) {'], ['THE E KEY', 'landing', 'press() {'],
      ['THE WHOLE LANDING', 'landing', 'export function createLanding(moon) {']]],
    camera: ['THE CAMERA', [['TAKING A PHOTO', 'photo', 'export function createPhoto(']]],
    handover: ['HANDING OVER THE KEY', [['THE HANDOVER', 'handover', 'export function createHandover(']]],
    officer: ['TALKING TO THE OFFICER', [['WHAT HE SAYS', 'building', 'function drawTalk() {'], ['STARTING TO TALK', 'building', 'function openTalk() {'], ['THE KEY HANDOVER', 'handover', 'export function createHandover(']]],
    range: ['THE SHOOTING RANGE', [['FIRING', 'building', 'function shoot(dt) {'], ['THE RANGE AND ITS TARGETS', 'range', 'export function createRange(']]],
    gear: ['THE FIELD GEAR', [['USING AN ITEM', 'building', 'function useGear(item) {'], ['THE GEAR TABLE', 'gear', 'export function createGear(']]],
    moongate: ['THE MOON GATE', [['GOING THROUGH TO THE MOON', 'building', 'function toMoon() {'], ['BEING DRAWN IN', 'building', 'function drawn(dt, gate, g, across, free, act, open) {'],
      ['THE GATE ITSELF', 'moon', 'export function createGate(']]],
    deck: ['THE SHIP ON THE LAB DECK', [['TRYING TO TAKE OFF', 'building', 'function liftOff() {'], ['THE JOURNEY', 'journey', 'press(me) {']]],
    lift: ['THE LIFT TO THE ROCKET', [['BOARDING THE ROCKET', 'building', 'function boardRocket() {'], ['THE ROCKET AND ITS PAD', 'rocket', 'export function createRocketSite(']]],
    bin: ['HANDING THINGS IN', [['THE CRYSTAL', 'building', 'function handIn() {'], ['YOUR WEAPONS', 'building', 'function handInWeapons() {']]],
    crystal: ['THE CRYSTAL', [['PICKING IT UP', 'building', 'function pickUp() {'], ['HANDING IT IN', 'building', 'function handIn() {'], ['THE SCANNER', 'security', 'export function createCheckpoint(']]],
    gate: ['THE ACCESS GATE', [['THE GATE OPENING', 'building', ['const through = !!accessKey', 'for (const { g, sx } of gate.leaves)']], ['TALKING TO THE OFFICER', 'building', 'function openTalk() {'],
      ['THE SCANNER', 'security', 'export function createCheckpoint(']]],
    vault: ['THE WORMHOLE VAULT DOOR', [['THE DOOR AND THE SCANNER, EVERY FRAME', 'vault', 'update(dt, t, me, { walking, carrying }) {'],
      ['HOW THE DOOR IS BUILT', 'vault', ['// ----- the blast door', "write('RESTRICTED', '#ff5a5a');"]],
      ['THE ENERGY DOME', 'vault', ['// ----- the energy dome', 'const glow = new THREE.PointLight']]]],
    labdoor: ['THE SLIDING DOOR', [['OPENING FOR PEOPLE', 'building', ['// doors slide open for people', 'doorR.position.x']]]],
    switch: ['THE LIGHT SWITCH', [['WHAT E DOES HERE', 'building', 'function interact() {']]],
    machine: ['THE TIME MACHINE', [['USING IT', 'building', 'function interact() {'], ['ITS CONSOLE', 'building', 'function drawConsole() {'], ['STARTING THE WARP', 'building', 'function startWarp(act) {']]],
  };
  // the journey to space has a part for each stage of the flight
  const FLIGHT = {
    rocket: [['lift', 'cross', 'count', 'ascent', 'stage'], ['THE ROCKET', 'rocket', 'export function createRocketSite(']],
    cabin: [['transfer', 'dock', 'aboard', 'walk'], ['FLOATING WEIGHTLESS IN THE STATION', 'station', 'step(dt, t, me, fx, fz, camera, fy = 0) {']],
    capsule: [['arrive', 'burn', 'entry', 'drogue', 'mains', 'touch', 'hatch'], ['THE CAPSULE COMING HOME', 'capsule', 'export function']],
  };
  const showLab = (key) => {
    let stage;
    [key, stage] = key.split('/');
    const [kind, extra] = key.split(':');
    const MOON_THINGS = { radio: ['THE RADIO', 'function radio(dt, t) {'], run: ['RUNNING THE SHIP', 'function runner(dt, boost) {'] };
    let [name, parts] = ACT[key] || ACT.person;
    if (key === 'journey') {
      name = 'FLYING TO SPACE AND BACK';
      parts = [['THE FLIGHT, EVERY FRAME', 'journey', 'step(dt, t, me, input, camera, pilot) {'], ['THE E KEY', 'journey', 'press(me) {'], ...(stage ? [FLIGHT[stage][1]] : [])];
    } else if (kind === 'moon') {
      const [label, anchor] = MOON_THINGS[extra] || [extra.toUpperCase(), 'near(me, yy) {'];
      name = 'ON THE MOON: ' + label;
      parts = [['THE SHIP, EVERY FRAME', 'ship', anchor], ['WHAT E DOES', 'building', 'function interact() {'], ['WALKING ON THE MOON', 'moon', 'step(dt, me, { fx, fz, run, jump }) {']];
    }
    title.textContent = `You are: ${name}`;
    let n = 1;
    for (const [heading, file, spot] of parts) {
      const lines = U[file];
      if (!lines) continue;
      const code = Array.isArray(spot) ? cut(spot[0], spot[1], spot[2] || '', lines) : whole(lines, spot);
      section(heading ? `${n++}. ${heading}` : '', `src/ui/${file}.js`, code);
    }
    if (!pre.firstChild) pre.append('No code to show for this one.');
  };
  const showScreen = (key) => {
    const [name, world] = key.split('/');
    const [, label, parts] = SCREENS[name];
    title.textContent = world ? `${label} ${world.toUpperCase()}` : label;
    parts.forEach(([heading, file, lines, from], n) =>
      section(`${n + 1}. ${heading}`, file === 'main' ? 'src/main.js' : `src/ui/${file}.js`, whole(lines, from)));
  };

  function show(id) {
    stopBuild();
    shown = id;
    lastBox = null;
    stopGlide();
    pre.textContent = '';
    pre.scrollTop = 0;
    title.textContent = id ? `You are on: ${id.toUpperCase()}` : 'Overview';
    if (id.startsWith('visit:')) { showPlace(id.slice(6)); return; }
    if (id.startsWith('story:')) { showStory(id.slice(6)); return; }
    if (id.startsWith('screen:')) { showScreen(id.slice(7)); return; }
    if (id.startsWith('lab:')) { showLab(id.slice(4)); return; }
    if (!id) {
      section('HOW EVERY PLANET MOVES', MAIN, cut('function solveKepler(M, e) {', 'const meanAnomaly ='), 'This works out where each planet is on its oval path at any moment.');
      return;
    }
    const def = window.__solar?.api?.byId?.[id]?.def;
    if (!def) { pre.append('No code to show for this one.'); return; }
    const world = entry(id);
    if (world) section('1. ITS NUMBERS', world.file, world, 'The settings for this one: what makes it different from the others.');

    if (id === 'sun') {
      section('2. THE SUN', MAIN, cut('function buildSun(b) {', 'solRoot.add(new THREE.PointLight', '  // ...\n}'), 'This builds the Sun and the light that shines on every planet.');
    } else if (def.kind === 'portal') {
      const ships = 'src/world/gatetraffic.js';
      section('2. THE WORMHOLE', MAIN, whole(main, "if (def.kind === 'portal') {"), 'This puts the wormhole in space: the funnel, the ships and the badge above it.');
      section('3. ITS SWIRLING SHAPE', 'src/world/models.js', whole(models, 'export function funnelMesh('), 'This draws the funnel out of light, with a dark hole in the middle.');
      section('4. CHOOSE THE SHIPS', ships, cut('const KINDS', 'const TRAIL', '', traffic), 'A list of nine small ships: their shape, size and engine colour.');
      section('5. BUILD THE SHIPS', ships, cut('const ships = KINDS.map', 'root.traverse(', '', traffic), 'Each ship gets a body, an engine glow, a flash and a trail. Every second one flies in.');
      section('6. PICK A WAY OUT', ships, whole(traffic, 'function route(s) {'), 'Draws a new curved road from the bottom of the hole to far away.');
      section('7. GO ROUND THE HOLE', ships, cut('const along = (s, p, squash, out)', 'return out.applyAxisAngle', '  };', traffic), 'Near the hole, the road twists round and round like water down a drain.');
      section('8. FLY THE SHIPS', ships, cut('for (const s of ships) {', 's.hull.quaternion.setFromRotationMatrix', '}', traffic), 'Moves every ship along its road and points its nose forward.');
      section('9. GROW AND SHRINK', ships, cut('// it grows as it comes up', 'animateShip(s.hull, t, dt);', '', traffic), 'Far away or deep in the hole, a ship looks tiny.');
      section('10. THE FLASH', ships, cut('// a flash where it breaks out', 's.flash.material.opacity', '', traffic), 'A burst of light as a ship comes out, or is swallowed.');
      section('11. THE TRAIL', ships, cut('const pos = s.trail.geometry', 'pos.needsUpdate = col.needsUpdate = true;', '', traffic), 'A line of 24 dots behind each ship that fades away.');
    } else if (def.kind === 'station' || def.kind === 'gate' || def.kind === 'craft') {
      section('2. ADD IT', MAIN, cut(`if (def.kind === '${def.kind === 'craft' ? 'craft' : "station' || def.kind === 'gate"}') {`, 'b.tilt.add(b.model);', '}'));
      section('3. ITS 3D MODEL', 'src/world/models.js', whole(models, `def.model === '${def.model}'`) || whole(models, 'export function makeCraftModel('));
    } else if (def.kind === 'comet') {
      section('2. THE COMET', MAIN, whole(main, "} else if (def.kind === 'comet') {"));
    } else if (def.kind === 'region') {
      if (def.galaxy) section('2. THE GALAXY', 'src/world/holygalaxy.js', whole(galaxy, 'export function createHolyGalaxy('));
      else if (id === 'nibirans') section('2. THEIR CITY AND SHIPS', MAIN, whole(main, 'function buildCivilization('));
      else if (id === 'solar-swarm') section('2. THE SWARM', MAIN, whole(main, 'function buildSwarm('));
      else if (def.belt) section('2. THE BELT', MAIN, whole(main, 'function buildBelts('));
      else pre.append('\nThis one is a story card, so it has no 3D code of its own.');
    } else {
      let n = ballSteps(def);
      if (id === 'nibiru') section(`${n}. ITS OWN SKIN`, 'src/world/nibiruplanet.js', whole(skin, 'export function dressNibiru('), 'This paints Nibiru with its own land, seas and lights.');
      else if (id === 'nibiru-star') section(`${n}. ITS BOILING SURFACE`, 'src/world/nibiruworlds.js', whole(worlds, 'function boil('), 'This makes the surface of this star bubble and boil.');
      else if (def.realm === 'nibiru') {
        section(`${n++}. ITS COLOURS`, 'src/world/nibiruworlds.js', cut(`  ${id}: { paint:`, `  ${id}: { paint:`, '', worlds), 'The colours picked for this world.');
        section(`${n}. PAINT IT`, 'src/world/nibiruworlds.js', whole(worlds, 'export function dressWorlds('), 'This paints the colours onto the world.');
      }
    }
    if (!pre.firstChild) pre.append('No code to show for this one.');
  }

  reset.onclick = () => {
    for (const key of [...typed.keys()]) if (key.startsWith(`${shown}|`)) typed.delete(key);
    if (edits.has(shown)) {
      live(shown, ''); // no typed numbers = the real ones
      edits.delete(shown);
    }
    show(shown);
  };
  // tap a line to spotlight it, tap it again for its whole function, once more to let go. A heading picks the function too
  // the zoom glides instead of jumping. Only the newest one moves the scroll, so two never pull against each other
  let newest = null;
  const zoomTo = (box, to, anchor, land) => {
    cancelAnimationFrame(box.zoomFrame);
    const from = parseFloat(box.style.fontSize) || 1;
    const offset = () => anchor.getBoundingClientRect().top - pre.getBoundingClientRect().top;
    const begin = offset();
    const finish = land ?? begin; // zooming in brings the title to the top, zooming out keeps it where it is
    const started = performance.now();
    newest = box;
    box.classList.add('zooming');
    const step = (time) => {
      if (!box.isConnected) return;
      const t = Math.min(1, Math.max(0, (time - started) / 1100));
      const k = t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2; // slow start, slow finish
      box.style.fontSize = from + (to - from) * k + 'em';
      if (newest === box && anchor.isConnected) pre.scrollTop += offset() - (begin + (finish - begin) * k);
      if (t < 1) { box.zoomFrame = requestAnimationFrame(step); return; }
      if (to === 1) box.style.fontSize = '';
      box.classList.remove('zooming');
    };
    box.zoomFrame = requestAnimationFrame(step);
  };
  const titleOf = (box) => {
    let title = box;
    while (title.previousElementSibling && !title.classList.contains('h')) title = title.previousElementSibling;
    return title;
  };
  const unspot = (here) => {
    pre.querySelector('.line.aim')?.classList.remove('aim');
    pre.querySelector('.line.spot')?.classList.remove('spot');
    const box = pre.querySelector('.edit.whole');
    if (box) { box.classList.remove('whole'); zoomTo(box, 1, here || titleOf(box)); }
  };
  // zoom out until the selected function fits under its title (a very long one stops at half size, to stay readable)
  // choose the clouds, atmosphere or rings card and that part of the world pulses gold, so you see what the code makes
  const PARTS = { CLOUDS: 'clouds', ATMOSPHERE: 'atmos', RINGS: 'ring' };
  let lastBox = null;
  const glowPart = async (box) => {
    lastBox = box;
    const key = Object.keys(PARTS).find((k) => titleOf(box).textContent.includes(k));
    const part = key && window.__solar?.api?.byId?.[shown]?.[PARTS[key]];
    if (!part || part.userData.glowing) return;
    part.userData.glowing = true;
    const THREE = await import('three');
    const flat = key === 'RINGS';
    const gold = new THREE.ShaderMaterial({
      uniforms: { strength: { value: 0 }, fill: { value: flat ? 0.65 : 0.22 }, rim: { value: flat ? 0 : 1 } },
      vertexShader: `varying vec3 n, v;
        void main() {
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          n = normalize(normalMatrix * normal); v = -at.xyz;
          gl_Position = projectionMatrix * at;
        }`,
      // brightest round the edge, where a thin shell shows most
      fragmentShader: `uniform float strength, fill, rim; varying vec3 n, v;
        void main() {
          float edge = pow(1.0 - abs(dot(normalize(n), normalize(v))), 1.6);
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.15) * (fill + rim * edge) * strength, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    const light = new THREE.Mesh(part.geometry, gold);
    if (!flat) light.scale.setScalar(1.006);
    light.renderOrder = 10;
    light.raycast = () => {}; // clicks still go to the world itself
    part.add(light);
    const started = performance.now();
    const beat = (time) => {
      const t = Math.max(0, time - started) / 2400;
      gold.uniforms.strength.value = Math.sin(t * Math.PI * 3) ** 2; // three pulses
      if (t < 1) { requestAnimationFrame(beat); return; }
      part.remove(light);
      gold.dispose();
      part.userData.glowing = false;
    };
    requestAnimationFrame(beat);
  };
  const pick = (box) => {
    glowPart(box);
    cancelAnimationFrame(box.zoomFrame);
    const now = box.style.fontSize;
    box.classList.add('whole', 'zooming');
    const title = titleOf(box);
    // try sizes without showing them, to know where the zoom has to end
    box.style.fontSize = '';
    const above = () => box.getBoundingClientRect().top - title.getBoundingClientRect().top;
    let zoom = 1;
    for (let i = 0; i < 6; i++) {
      const room = pre.clientHeight - above() - 12;
      const tall = box.getBoundingClientRect().height;
      if (tall <= room || zoom <= 0.5) break;
      zoom = Math.max(0.5, zoom * Math.max(0.7, room / tall));
      box.style.fontSize = zoom + 'em';
    }
    box.style.fontSize = now;
    zoomTo(box, zoom, title, 4);
  };
  pre.addEventListener('click', (e) => {
    if (!getSelection().isCollapsed) return; // selecting text is not a tap
    const heading = e.target.closest('.h, .file');
    if (heading) {
      let box = heading;
      while (box && !box.classList.contains('edit')) box = box.nextElementSibling;
      const was = box?.classList.contains('whole');
      unspot();
      if (box && !was) pick(box);
      return;
    }
    const line = e.target.closest('.line');
    if (!line) return;
    const box = line.closest('.edit');
    const spot = line.classList.contains('spot');
    unspot(line);
    if (spot) pick(box);
    else line.classList.add('spot');
  });
  pre.addEventListener('input', () => unspot(cursorLine()));

  // the light follows the typing cursor: click a line or press the up and down arrows
  const aim = (line) => {
    if (line.classList.contains('aim')) return;
    pre.querySelector('.line.aim')?.classList.remove('aim');
    const held = pre.querySelector('.line.spot');
    if (held && held !== line) held.classList.remove('spot');
    line.classList.add('aim');
    const box = line.closest('.edit');
    if (box !== lastBox) glowPart(box);
  };
  const cursorLine = () => {
    const node = getSelection().focusNode;
    const at = node?.nodeType === 3 ? node.parentElement : node;
    return at && pre.contains(at) ? at.closest('.line') : null;
  };
  document.addEventListener('selectionchange', () => {
    const line = cursorLine();
    if (line && !pre.querySelector('.edit.whole')) aim(line);
  });

  // the code eases towards where the arrows are taking it, so a held key glides instead of jumping
  let easing = 0, goal = 0;
  const stopEase = () => { cancelAnimationFrame(easing); easing = 0; };
  const easeTo = (top) => {
    goal = Math.max(0, Math.min(pre.scrollHeight - pre.clientHeight, top));
    if (easing) return; // already on the way: it now heads for the new place
    let y = pre.scrollTop, then = performance.now();
    const frame = (time) => {
      y += (goal - y) * (1 - Math.exp(-Math.min(100, Math.max(0, time - then)) / 130));
      then = time;
      const there = Math.abs(goal - y) < 0.5;
      pre.scrollTop = there ? goal : y;
      easing = there ? 0 : requestAnimationFrame(frame);
    };
    easing = requestAnimationFrame(frame);
  };
  for (const type of ['wheel', 'pointerdown', 'touchstart']) pre.addEventListener(type, stopEase, { passive: true });

  // one line up or down, on into the next section, keeping the column
  let column = null;
  const step = (d) => {
    const lines = [...pre.querySelectorAll('.line')];
    if (!lines.length) return;
    const view = pre.getBoundingClientRect();
    const from = cursorLine();
    let i = lines.indexOf(from || pre.querySelector('.line.aim'));
    if (from && column === null) {
      const before = document.createRange();
      before.setStart(from, 0);
      before.setEnd(getSelection().focusNode, getSelection().focusOffset);
      column = before.toString().length;
    }
    // no cursor in the code yet: start with the first line you can see
    i = i < 0 ? Math.max(0, lines.findIndex((l) => l.getBoundingClientRect().top >= view.top)) : Math.min(lines.length - 1, Math.max(0, i + d));
    if (gliding) stopGlide(); // the auto-scroll, not the arrows' own glide
    const line = lines[i];
    const box = line.closest('.edit');
    let offset = 0;
    for (const l of box.querySelectorAll('.line')) { if (l === line) break; offset += l.textContent.length; }
    box.focus({ preventScroll: true });
    putCaret(box, offset + Math.min(column || 0, line.textContent.replace(/\n$/, '').length));
    aim(line);
    if (pre.querySelector('.edit.whole')) { stopEase(); unspot(line); return; }
    // judge the line by where it will be once the glide arrives
    const r = line.getBoundingClientRect();
    const rest = easing ? goal : pre.scrollTop;
    const ahead = rest - pre.scrollTop;
    const past = r.bottom - ahead - (view.top + view.height * 0.7);
    const before = r.top - ahead - (view.top + view.height * 0.3);
    const by = past > 0 ? past : before < 0 ? before : 0;
    if (by) easeTo(rest + by);
  };
  // any other key or a click starts a new column
  addEventListener('keydown', (e) => { if (!['ArrowUp', 'ArrowDown'].includes(e.key)) column = null; }, true);
  addEventListener('pointerdown', () => { column = null; }, true);
  // the arrows also walk and change planet, so the code takes them only while you are on the panel
  let onPanel = false;
  addEventListener('pointerdown', (e) => { onPanel = panel.contains(e.target); }, true);
  addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (!(onPanel || panel.matches(':hover')) || panel.classList.contains('closed')) return;
    if (e.target.closest?.('input, textarea, select')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    step(e.key === 'ArrowDown' ? 1 : -1);
  }, true);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') unspot(); });

  // auto-scroll: glides down at reading speed until the end, or until you touch the code
  let gliding = 0;
  const stopGlide = () => { stopEase?.(); cancelAnimationFrame(gliding); gliding = 0; roll.textContent = 'scroll'; };
  const glide = () => {
    if (gliding) { stopGlide(); return; }
    const end = () => pre.scrollHeight - pre.clientHeight;
    if (pre.scrollTop >= end() - 1) pre.scrollTop = 0; // at the bottom already: start again
    let y = pre.scrollTop, then = performance.now();
    const step = (time) => {
      y += (Math.min(100, Math.max(0, time - then)) / 1000) * size * 2.2; // about a line and a half a second
      then = time;
      pre.scrollTop = y;
      if (y < end()) gliding = requestAnimationFrame(step);
      else stopGlide();
    };
    roll.textContent = 'stop';
    gliding = requestAnimationFrame(step);
  };
  roll.onclick = () => { roll.blur(); glide(); };
  for (const type of ['wheel', 'pointerdown', 'touchstart']) pre.addEventListener(type, () => gliding && stopGlide(), { passive: true });
  // P works in clean mode too, where the buttons are gone
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'p' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    glide();
  });

  // the code falls into place: the first time a card comes into view, its lines drop in one after another
  const drop = (box, gone = 0, gap = 110, lasts = 1400, most = 40) => {
    box.querySelectorAll('.line').forEach((line, i) => {
      if (i > most) return; // the rest are far below, out of sight
      line.animate([{ transform: 'translateY(-48px)', opacity: 0, offset: 0 }],
        { duration: lasts, delay: i * gap - gone, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
    });
  };
  const seen = new IntersectionObserver((hits) => {
    for (const hit of hits) {
      if (!hit.isIntersecting) continue;
      const box = hit.target;
      seen.unobserve(box);
      const began = performance.now();
      drop(box);
      // the neater layout can redraw the lines while they are still falling: carry on where they were
      const redrawn = new MutationObserver(() => drop(box, performance.now() - began));
      redrawn.observe(box, { childList: true });
      setTimeout(() => redrawn.disconnect(), 6000);
    }
  }, { root: pre });
  new MutationObserver((changes) => {
    for (const c of changes) for (const node of c.addedNodes) if (node.classList?.contains('edit')) seen.observe(node);
  }).observe(pre, { childList: true });
  pre.querySelectorAll('.edit').forEach((box) => seen.observe(box));

  // Y: drop the code into place again, for another take
  const replay = () => {
    stopBuild();
    unspot();
    stopGlide();
    pre.scrollTop = 0;
    seen.disconnect();
    pre.querySelectorAll('.edit').forEach((box) => seen.observe(box));
  };

  // N or "build": the world is put together one card at a time, as its code falls into place
  const STEPS = ['THE BALL', 'THE SURFACE', 'PUT IT IN SPACE', 'CLOUDS', 'ATMOSPHERE', 'RINGS'];
  let underway = null;
  const cardFor = (name) => [...pre.querySelectorAll('.h')].find((h) => h.textContent.endsWith(name));
  const boxAfter = (h) => { while (h && !h.classList.contains('edit')) h = h.nextElementSibling; return h; };
  // big words over the world while it is built, placed in the space the code leaves free
  const caption = el('div');
  caption.id = 'codecaption';
  document.body.append(caption);
  let captionTimer = 0;
  const say = (words, stays, done = 0, total = 0) => {
    clearTimeout(captionTimer);
    caption.textContent = words;
    if (!words) return;
    const dots = el('div', '', 'dots');
    for (let i = 0; i < total; i++) dots.append(el('i', '', i < done ? 'on' : ''));
    caption.append(dots);
    const r = panel.getBoundingClientRect();
    const framed = document.body.classList.contains('upright'); // the words go at the top of the frame
    const tall = framed || innerHeight > innerWidth; // a phone: the words go above or below the code, not beside it
    const screen_ = framed && document.querySelector('.codephone').getBoundingClientRect();
    const [left, right] = framed ? [screen_.left, screen_.right] : tall ? [0, innerWidth] : r.left > innerWidth - r.right ? [0, r.left] : [r.right, innerWidth];
    const width = Math.max(220, right - left - 24);
    caption.style.width = width + 'px';
    caption.style.left = Math.max(8, Math.min(innerWidth - width - 8, (left + right - width) / 2)) + 'px';
    caption.style.top = (framed ? screen_.top + screen_.height * 0.09 : tall && r.top < innerHeight * 0.25 ? r.bottom + 14 : innerHeight * 0.07) + 'px';
    caption.animate([{ opacity: 0, transform: 'translateY(-18px) scale(0.92)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    if (stays) captionTimer = setTimeout(() => { caption.textContent = ''; }, stays);
  };
  // a clean stage: while a world is built, only it and the sky are drawn. render layers are used so the app's own
  // showing and hiding is left alone, and lights are not touched
  let unstage = () => {};
  // brings everything back gently: a still of the clean picture lies over the full one and slowly melts away.
  // (asked for in a frame, after the app has drawn it, so the picture can still be copied)
  const dissolve = (reveal) => requestAnimationFrame(() => {
    const canvas = window.__solar.renderer.domElement;
    const still = document.createElement('canvas');
    still.className = 'codestill';
    still.width = canvas.width;
    still.height = canvas.height;
    still.getContext('2d').drawImage(canvas, 0, 0);
    const r = canvas.getBoundingClientRect();
    Object.assign(still.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', pointerEvents: 'none' });
    canvas.after(still);
    reveal();
    document.querySelector('#labels')?.animate([{ opacity: 0, offset: 0 }], { duration: 3500, easing: 'ease-in' });
    still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 3500, easing: 'ease-in-out', fill: 'forwards' }).finished
      .then(() => still.remove(), () => still.remove());
  });
  const stage = (world) => {
    unstage();
    const keep = new Set([world.mesh, world.clouds, world.atmos, world.ring, world.def?.kind === 'star' ? world.holder : null]);
    const hidden = [];
    const sweep = (o) => {
      if (keep.has(o) || o.name === 'backdrop') return;
      if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.layers.isEnabled(0)) { o.layers.disable(0); hidden.push(o); }
      o.children.forEach(sweep);
    };
    sweep(window.__solar.scene);
    document.body.classList.add('staged');
    unstage = (slowly) => {
      unstage = () => {};
      const reveal = () => {
        hidden.forEach((o) => o.layers.enable(0));
        document.body.classList.remove('staged');
      };
      if (slowly) dissolve(reveal);
      else reveal();
    };
  };
  // the finished world keeps the clean sky for a moment, then the rest comes back
  let endTimer = 0;
  const ending = () => {
    endTimer = setTimeout(() => { endTimer = 0; unstage(true); }, 4000);
  };
  // when the world is finished, the code that had no step of its own comes in gently, line after line
  const appear = (boxes) => {
    const view = pre.getBoundingClientRect();
    const onScreen = boxes.flatMap((box) => [...box.querySelectorAll('.line')])
      .filter((line) => { const r = line.getBoundingClientRect(); return r.bottom > view.top && r.top < view.bottom; });
    const gap = Math.min(160, 3200 / Math.max(1, onScreen.length));
    for (const box of boxes) box.animate([{ opacity: 0, offset: 0 }], { duration: 1600, easing: 'ease-in-out' });
    onScreen.forEach((line, i) => line.animate([{ opacity: 0, transform: 'translateY(-10px)', offset: 0 }],
      { duration: 1200, delay: 300 + i * gap, easing: 'ease-out', fill: 'backwards' }));
  };
  // out of the way: '' showing, 'folded' minimised, 'gone' closed
  let foldTimer = 0;
  const state = () => (panel.classList.contains('gone') ? 'gone'
    : panel.classList.contains('folded') || hide.textContent === 'show' ? 'folded' : '');
  const set = (to) => {
    delete panel.dataset.wait;
    if (to === state()) return;
    const phone = document.body.classList.contains('upright');
    panel.classList.toggle('gone', to === 'gone');
    panel.classList.toggle('folded', phone && to === 'folded');
    // outside the phone, minimised means rolled up like with "hide"
    if (!phone && (to === 'folded') !== (hide.textContent === 'show')) hide.click();
    stepBack();
  };
  // asked while a world is being built: wait until it is finished. asking twice takes it back
  const ask = (kind) => {
    if (underway && !underway.over) {
      if (panel.dataset.wait === kind) delete panel.dataset.wait;
      else panel.dataset.wait = kind;
    } else set(state() === kind ? '' : kind);
  };
  for (const [name, sign, kind, tip] of [['min', '\u2212', 'folded', 'Minimise (-)'], ['shut', '\u00d7', 'gone', 'Close (0 brings it back)']]) {
    const dot = el('span', sign, 'win ' + name);
    dot.title = tip;
    dot.addEventListener('click', (e) => { e.stopPropagation(); ask(kind); });
    dot.addEventListener('pointerdown', (e) => e.stopPropagation());
    head.append(dot);
  }
  addEventListener('keydown', (e) => {
    const kind = { '-': 'folded', _: 'folded', 0: 'gone' }[e.key];
    if (!kind || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    ask(kind);
  });
  head.addEventListener('click', (e) => {
    if (document.body.classList.contains('upright') && !e.target.closest('button')) ask('folded');
  });
  const stopBuild = (stays) => {
    if (stays !== true) {
      clearTimeout(endTimer);
      clearTimeout(foldTimer);
      delete panel.dataset.wait;
      endTimer = 0;
      unstage();
    }
    if (!underway) return;
    say('');
    clearTimeout(underway.timer);
    underway.restore();
    underway = null;
    pre.querySelectorAll('.edit').forEach((box) => { box.style.visibility = ''; });
    make.textContent = 'build';
  };
  // ---------- the show while a world is built ----------
  // how unhurried the build is: 1 is brisk, higher is slower
  const pace = () => underway?.pace ?? window.__buildPace ?? 1.5;
  const SHORT = 0.65; // Shift+N: the whole build in well under half a minute
  // runs step(0..1) every frame for ms, then end(). stopping the build ends it at once
  const effect = (ms, step, end) => {
    const run = underway;
    ms *= pace();
    let frame = 0;
    let gone = 0, then = null;
    const finish = () => { cancelAnimationFrame(frame); run.fx.delete(finish); end?.(); };
    const tick = (time) => {
      if (then !== null) gone += Math.min(100, Math.max(0, time - then));
      then = time;
      const t = Math.min(1, gone / ms);
      step(t);
      if (t < 1) frame = requestAnimationFrame(tick); else finish();
    };
    run.fx.add(finish);
    frame = requestAnimationFrame(tick);
  };
  // how each world is put together, step by step: captions, spark colour and movement, how the surface is painted
  // and how it settles into space
  const OWN = {
    mercury: { words: 'Smash rocks together', color: '#c9bfb2', from: 'rocks', paint: 'craters', paintWords: 'Stamp on the craters', line: '#ffb070', land: 'shake', landWords: 'Shake it into place' },
    venus: { words: 'Spin up a thick storm', color: '#ffc560', from: 'storm', paint: 'spiral', paintWords: 'Swirl on the colours', line: '#ffe08a', land: 'whirl', landWords: 'Whirl it into orbit', air: 'storm' },
    earth: { words: 'Raise it from below', color: '#4aa8ff', from: 'below', paint: 'tide', paintWords: 'Flood it with oceans', line: '#6dffb0', land: 'bounce', landWords: 'Drop it into space', air: 'breathe' },
    mars: { words: 'Blow in red dust', color: '#ff6a3a', from: 'wind', paint: 'dust', paintWords: 'Sweep on the red soil', line: '#ff7b45', land: 'roll', landWords: 'Roll it into orbit', air: 'wind' },
    jupiter: { words: 'Stack the stripes', color: '#ffd9a8', from: 'bands', paint: 'stripes', paintWords: 'Paint band by band', line: '#ffcf8f', land: 'slam', landWords: 'Slam it into place', air: 'bands', rings: 'drift' },
    saturn: { words: 'Pull a disc into a ball', color: '#ffe39a', from: 'disc', paint: 'middle', paintWords: 'Paint from the middle', line: '#ffd45e', land: 'wobble', landWords: 'Balance it like a top', air: 'below', rings: 'draw' },
    uranus: { words: 'Roll it in sideways', color: '#8ff4ff', from: 'side', paint: 'side', paintWords: 'Wash it in ice blue', line: '#8ff4ff', land: 'tip', landWords: 'Tip it right over', air: 'side', rings: 'side' },
    neptune: { words: 'Let it rain down', color: '#4f7bff', from: 'rain', paint: 'drips', paintWords: 'Drip on the deep blue', line: '#7fa6ff', land: 'float', landWords: 'Float it into space', air: 'rain', rings: 'rain' },
  };
  const PLAIN = { words: 'Make a ball', color: '#4aa8ff', from: 'space', paint: 'up', paintWords: 'Wrap a picture on it', line: '#ffc94d', landWords: 'Put it in space' };

  // thousands of sparks spiral in from space and land exactly where the part will be
  const gather = (THREE, part, color, ms, then, how = 'space') => {
    const from = part.geometry.attributes.position, index = part.geometry.index;
    const corners = index ? index.count : from.count;
    const COUNT = 5000;
    const to = new Float32Array(COUNT * 3), far = new Float32Array(COUNT * 3), wait = new Float32Array(COUNT);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), out = new THREE.Vector3();
    part.geometry.computeBoundingBox();
    const size = part.geometry.boundingBox.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) / 2;
    const spin = new Float32Array(COUNT);
    const rocks = Array.from({ length: 16 }, () => new THREE.Vector3().randomDirection().multiplyScalar(radius * (3 + Math.random() * 2)));
    const any = () => Math.random() - 0.5;
    // where a spark starts, when it sets off (0 to 1) and how far it swirls on the way
    const START = {
      space: () => [out.randomDirection().multiplyScalar(radius * (1.2 + Math.random() * 2.2)).add(at), Math.random(), 3.5],
      rocks: () => { const rock = Math.floor(Math.random() * rocks.length); return [out.set(any(), any(), any()).multiplyScalar(radius * 0.35).add(rocks[rock]), rock / rocks.length, 0.4]; },
      storm: () => [out.copy(at).multiplyScalar(2 + Math.random()), Math.random(), 11],
      below: () => [out.set(at.x * 2.4, -radius * (2.6 + Math.random() * 2), at.z * 2.4), (at.y / radius + 1) / 2, 4],
      wind: () => [out.set(at.x - radius * (4 + Math.random() * 3), at.y + any() * radius, at.z + any() * radius), (at.x / radius + 1) / 2, 0],
      bands: () => { const band = Math.floor((at.y / radius + 1) * 5); return [out.set(at.x * 2.2, at.y, at.z * 2.2), band / 10, band % 2 ? 7 : -7]; },
      disc: () => { const a = Math.atan2(at.z, at.x), r = radius * (1.8 + Math.random() * 1.6); return [out.set(Math.cos(a) * r, any() * radius * 0.08, Math.sin(a) * r), Math.random() * 0.6, 6]; },
      side: () => { const a = Math.atan2(at.z, at.y), r = radius * (1.8 + Math.random() * 1.4); return [out.set(any() * radius * 0.1, Math.cos(a) * r, Math.sin(a) * r), Math.random() * 0.6, 6]; },
      rain: () => [out.set(at.x, at.y + radius * (2.5 + Math.random() * 4), at.z), Math.random(), 0],
      drift: () => [out.set(at.x + radius * (2 + Math.random()) * (at.y > 0 ? 1 : -1), at.y, at.z), Math.random() * 0.5, 2],
      breathe: () => [out.copy(at).multiplyScalar(0.55), Math.random(), 1.5],
      draw: () => [out.copy(at).multiplyScalar(1.7), (Math.atan2(at.y || at.z, at.x) + Math.PI) / (2 * Math.PI), 1.2],
    };
    for (let i = 0; i < COUNT; i++) {
      // a random spot on a random triangle of the part
      const face = Math.floor(Math.random() * (corners / 3)) * 3;
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(from, index ? index.getX(face + k) : face + k));
      let u = Math.random(), w = Math.random();
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      at.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), w);
      at.toArray(to, i * 3);
      const [start, when, swirl] = START[how]();
      start.toArray(far, i * 3);
      wait[i] = when;
      spin[i] = swirl;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(to, 3));
    geo.setAttribute('far', new THREE.BufferAttribute(far, 3));
    geo.setAttribute('wait', new THREE.BufferAttribute(wait, 1));
    geo.setAttribute('spin', new THREE.BufferAttribute(spin, 1));
    // they swirl round the flattest side of the part: the axis of a ring, any axis of a ball
    const axis = how === 'side' ? 0 : size.z < size.x && size.z < size.y ? 2 : 1;
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, color: { value: new THREE.Color(color) }, dot: { value: (how === 'rocks' ? 5.5 : how === 'rain' ? 2.6 : 3.2) * devicePixelRatio } },
      vertexShader: `attribute vec3 far; attribute float wait, spin; uniform float t, dot; varying float a;
        void main() {
          float k = clamp(t * 1.7 - wait * 0.55, 0.0, 1.0);
          k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
          vec3 p = mix(far, position, k);
          float turn = (1.0 - k) * spin, c = cos(turn), s = sin(turn);
          p.${['yz', 'xz', 'xy'][axis]} = mat2(c, -s, s, c) * p.${['yz', 'xz', 'xy'][axis]};
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = dot * (1.0 + (1.0 - k) * 0.8);
          a = smoothstep(0.0, 0.25, k) * (1.0 - smoothstep(0.66, 1.0, t));
        }`,
      fragmentShader: `uniform vec3 color; varying float a;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(color * 1.4, a * (1.0 - d * 1.6));
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(geo, mat);
    sparks.position.copy(part.position);
    sparks.quaternion.copy(part.quaternion);
    sparks.scale.copy(part.scale);
    sparks.frustumCulled = false;
    sparks.raycast = () => {};
    part.parent.add(sparks);
    let landed = false;
    effect(ms, (t) => {
      mat.uniforms.t.value = t;
      if (t > 0.64 && !landed) { landed = true; then(); } // the part appears as the last sparks arrive
    }, () => { sparks.removeFromParent(); geo.dispose(); mat.dispose(); });
  };
  // a glowing line sweeps up the ball: above it still the blue frame, below it the finished surface
  const PAINT = {
    up: 'st.y',
    craters: 'rand(floor(st * vec2(22.0, 11.0))) * 0.9 + 0.1 * rand(floor(st * vec2(90.0, 45.0)))',
    spiral: 'fract(st.x * 1.0 + st.y * 2.5) * 0.45 + st.y * 0.55',
    tide: 'st.y + 0.035 * sin(st.x * 44.0) + 0.025 * sin(st.x * 17.0)',
    dust: 'st.x * 0.8 + 0.2 * rand(floor(st * vec2(60.0, 30.0)))',
    stripes: 'mod(floor(st.y * 10.0), 2.0) < 1.0 ? st.x : 1.0 - st.x',
    middle: 'abs(st.y - 0.5) * 2.0',
    side: 'st.x',
    drips: '(1.0 - st.y) * 0.65 + 0.35 * rand(vec2(floor(st.x * 70.0), 1.0))',
  };
  // a glowing front crosses the ball: ahead of it still the blue frame, behind it the finished surface
  const scan = (THREE, mesh, ms, paint = 'up', color = '#ffc94d') => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { line: { value: 0 }, tint: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 st;
        void main() {
          st = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform float line; uniform vec3 tint; varying vec2 st;
        float rand(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          float h = ${PAINT[paint]};
          float edge = 1.0 - smoothstep(0.0, 0.055, abs(h - line));
          if (h < line && edge <= 0.0) discard;
          vec2 g = abs(fract(st * vec2(36.0, 18.0)) - 0.5);
          float wire = step(0.44, max(g.x, g.y));
          vec3 col = mix(vec3(0.02, 0.05, 0.12), vec3(0.2, 0.6, 1.0), wire);
          col = mix(col, tint * 2.2, edge);
          gl_FragColor = vec4(col, h < line ? edge : 1.0);
        }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    });
    const shell = new THREE.Mesh(mesh.geometry, mat);
    shell.scale.setScalar(1.004);
    shell.renderOrder = 8;
    shell.raycast = () => {};
    mesh.add(shell);
    effect(ms, (t) => { mat.uniforms.line.value = -0.08 + 1.16 * t * t * (3 - 2 * t); }, () => { shell.removeFromParent(); mat.dispose(); });
  };
  // how the finished ball settles into its place
  const land = (THREE, mesh, how, color) => {
    mesh.geometry.computeBoundingSphere();
    const r = mesh.geometry.boundingSphere.radius;
    const at = mesh.position.clone(), lean = mesh.rotation.z, size = mesh.scale.clone();
    const ease = (x) => x * x * (3 - 2 * x);
    const env = (t) => ease(Math.min(1, t / 0.3)) * (1 - t) ** 2 * 2; // grows from nothing, dies away to nothing
    const MOVES = {
      shake: (t) => { mesh.position.x += Math.sin(t * 34) * r * 0.22 * env(t); mesh.position.y += Math.sin(t * 27) * r * 0.16 * env(t); },
      whirl: (t) => { mesh.position.x += Math.cos(t * 11) * r * 1.3 * env(t); mesh.position.z += Math.sin(t * 11) * r * 1.3 * env(t); },
      bounce: (t) => { mesh.position.y += (1 - Math.cos(t * Math.PI * 4)) * r * 0.8 * env(t); },
      roll: (t) => { mesh.position.x -= r * 2.2 * env(t); mesh.rotation.z += 5 * env(t); },
      slam: (t) => { mesh.scale.multiplyScalar(1 + 0.4 * Math.sin(t * 15) * env(t)); },
      wobble: (t) => { mesh.rotation.z += Math.sin(t * 13) * 0.55 * env(t); },
      tip: (t) => { mesh.rotation.z -= 1.3 * env(t); },
      float: (t) => { mesh.position.y += Math.sin(t * 9) * r * 0.7 * env(t); },
      swell: (t) => { mesh.scale.multiplyScalar(1 + 0.14 * Math.sin(Math.PI * ease(t))); },
    };
    effect(2000, (t) => {
      mesh.position.copy(at);
      mesh.rotation.z = lean;
      mesh.scale.copy(size);
      MOVES[how || 'swell'](t);
    }, () => { mesh.position.copy(at); mesh.rotation.z = lean; mesh.scale.copy(size); });
    if (color) shockwave(THREE, mesh, color, 1500, how === 'slam' ? 4 : 2.6);
  };

  // a ring of light bursting outwards from the world
  const shockwave = (THREE, mesh, color, ms, reach) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d');
    const glow = c.createRadialGradient(128, 128, 112, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(0.75, 'rgba(255,255,255,1)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const wave = new THREE.Sprite(mat);
    wave.raycast = () => {};
    mesh.geometry.computeBoundingSphere();
    const wide = mesh.geometry.boundingSphere.radius * 2;
    mesh.parent.add(wave);
    wave.position.copy(mesh.position);
    effect(ms, (t) => {
      wave.scale.setScalar(wide * (1 + (reach - 1) * (1 - (1 - t) ** 3)));
      mat.opacity = 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.7 * (1 - t * t);
    }, () => { wave.removeFromParent(); map.dispose(); mat.dispose(); });
  };
  // eases a value in with a little overshoot, then leaves it exactly as it was
  const pop = (target, ms, from) => {
    const size = target.scale.clone();
    effect(ms, (t) => {
      const k = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
      target.scale.copy(size).multiplyScalar(from + (1 - from) * k);
    }, () => target.scale.copy(size));
  };
  const fadeIn = (part, ms) => {
    // the air is drawn with its own shader: its brightness is called strength
    const mat = part.material, dial = mat.uniforms?.strength;
    const full = dial ? dial.value : mat.opacity;
    const set = (v) => { if (dial) dial.value = v; else mat.opacity = v; };
    set(0);
    part.visible = true;
    effect(ms, (t) => set(full * t * t * (3 - 2 * t)), () => set(full));
  };

  const finale = (THREE, mesh, color, quick) => {
    const done = { pace: quick, fx: new Set(), over: true, restore: () => { while (done.fx.size) [...done.fx].forEach((finish) => finish()); } };
    underway = done;
    shockwave(THREE, mesh, color, 1800, 3.2);
    land(THREE, mesh);
    effect(2400, () => {}, () => { if (underway === done) underway = null; });
  };
  const startBuild = async (quick) => {
    clearTimeout(foldTimer);
    set('');
    const world = window.__solar?.api?.byId?.[shown];
    if (!world?.mesh || !cardFor('THE BALL')) return;
    unspot();
    stopGlide();
    const THREE = await import('three');
    if (underway || world !== window.__solar.api.byId[shown]) return;
    const { mesh, clouds, atmos, ring } = world;
    const skin = mesh.material;
    const parts = [mesh, clouds, atmos, ring].filter(Boolean);
    const was = parts.map((o) => o.visible);
    const wire = new THREE.MeshBasicMaterial({ color: 0x3794ff, wireframe: true, transparent: true });
    stage(world);
    underway = {
      pace: quick ? SHORT : undefined,
      fx: new Set(),
      restore: () => {
        while (underway.fx.size) [...underway.fx].forEach((finish) => finish());
        parts.forEach((o, i) => { o.visible = was[i]; });
        mesh.material = skin;
        wire.dispose();
      },
    };
    make.textContent = 'stop';
    const cards = STEPS.map((name) => [name, boxAfter(cardFor(name))]).filter(([, box]) => box);
    seen.disconnect(); // each card falls when its turn comes
    const air = world.def?.atmos?.color;
    // how long each step takes, at pace 1
    const LASTS = { 'THE BALL': 3200, 'THE SURFACE': 2800, 'PUT IT IN SPACE': 2000, CLOUDS: 3000, ATMOSPHERE: 3000, RINGS: 3400 };
    const own = OWN[shown] || PLAIN;
    const reveal = {
      'THE BALL': () => gather(THREE, mesh, own.color, 3000, () => { mesh.material = wire; fadeIn(mesh, 1100); pop(mesh, 1100, 0.93); }, own.from),
      'THE SURFACE': () => { mesh.material = skin; scan(THREE, mesh, 2800, own.paint, own.line); },
      'PUT IT IN SPACE': () => land(THREE, mesh, own.land, own.color),
      CLOUDS: () => clouds && gather(THREE, clouds, '#ffffff', 2600, () => { fadeIn(clouds, 1200); glowPart(box('CLOUDS')); }, 'drift'),
      ATMOSPHERE: () => atmos && gather(THREE, atmos, air ? new THREE.Color(...air) : '#8fc4ff', 2600, () => { fadeIn(atmos, 1200); glowPart(box('ATMOSPHERE')); }, own.air || 'breathe'),
      RINGS: () => ring && gather(THREE, ring, '#ffd27a', 3200, () => { fadeIn(ring, 1200); glowPart(box('RINGS')); }, own.rings || 'draw'),
    };
    const box = (name) => boxAfter(cardFor(name));
    const words = {
      'THE BALL': (OWN[shown] || PLAIN).words,
      'THE SURFACE': world.def?.kind === 'star' ? 'Make it glow' : (OWN[shown] || PLAIN).paintWords,
      'PUT IT IN SPACE': (OWN[shown] || PLAIN).landWords,
      CLOUDS: 'Add clouds',
      ATMOSPHERE: 'Add air',
      RINGS: 'Add rings',
    };
    const title_ = shown.replace(/(^|-)(\w)/g, (m, gap, c) => (gap ? ' ' : '') + c.toUpperCase());
    const next = (i) => {
      if (!underway) return;
      if (i >= cards.length) {
        const quick = underway.pace;
        const waiting = [...pre.querySelectorAll('.edit')].filter((box) => box.style.visibility === 'hidden');
        stopBuild(true); // the stage stays clean for the last wave of light
        appear(waiting);
        const wanted = panel.dataset.wait;
        if (wanted) foldTimer = setTimeout(() => set(wanted), 2500);
        finale(THREE, mesh, own.color, quick);
        ending();
        say(`${title_} is built!`, 3500, cards.length, cards.length);
        return;
      }
      const [name, box] = cards[i];
      say(`${i + 1}. ${words[name]}`, 0, i + 1, cards.length);
      box.style.visibility = '';
      // the code and the part of the world it makes start together and finish together
      const base = LASTS[name];
      const time = base * pace();
      const lines = Math.min(box.querySelectorAll('.line').length, 120);
      const fall = Math.min(1100, time * 0.4);
      drop(box, 0, (time * 0.92 - fall) / Math.max(1, lines - 1), fall, lines);
      reveal[name]?.();
      // glide to this card, and on down a long one as its lines arrive
      const title = titleOf(box);
      const top = pre.scrollTop + title.getBoundingClientRect().top - pre.getBoundingClientRect().top - 4;
      const more = Math.max(0, box.getBoundingClientRect().bottom - title.getBoundingClientRect().top + 16 - pre.clientHeight);
      let aimed = null;
      effect(base, (t) => {
        const k = Math.max(0, (t - 0.25) / 0.75);
        const to = Math.round(top + more * k * k * (3 - 2 * k));
        if (to !== aimed) easeTo((aimed = to)); // only when it moves, so scrolling by hand still works
      });
      const onward = () => {
        if (underway.fx.size) { underway.timer = setTimeout(onward, 100); return; }
        underway.timer = setTimeout(() => next(i + 1), 1400 * pace());
      };
      underway.timer = setTimeout(onward, time);
    };
    // the opening title, over the finished world, so people know what is coming
    say(`Building ${['sun', 'moon'].includes(shown) ? 'the ' : ''}${title_} with code`, 0);
    underway.timer = setTimeout(() => {
      parts.forEach((o) => { o.visible = false; });
      pre.querySelectorAll('.edit').forEach((box) => { box.style.visibility = 'hidden'; });
      next(0);
    }, quick ? 1500 : 2200);
  };
  const make = el('button', 'build');
  make.title = 'Watch the world being built by its code (N, or Shift+N for a short one). Y drops the code again';
  roll.before(make);
  make.onclick = (e) => { make.blur(); if (underway && !underway.over) { stopBuild(); return; } stopBuild(); startBuild(e?.shiftKey); };
  new MutationObserver(() => { make.hidden = !cardFor('THE BALL'); }).observe(pre, { childList: true });
  make.hidden = !cardFor('THE BALL');
  addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (!['n', 'y'].includes(key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (key === 'y') replay(); else make.onclick(e);
  });

  // keys typed here must not also drive the app (space pauses it, arrows change planet)
  for (const type of ['keydown', 'keyup', 'keypress']) panel.addEventListener(type, (e) => e.stopPropagation());

  // how far main.js should slide the picture so the world sits in the middle of the space beside the code
  const shift = (vertical) => {
    if (!window.__solar || panel.matches('.closed, .gone')) return 0;
    if (vertical && document.body.classList.contains('upright')) {
      const screen_ = document.querySelector('.codephone').getBoundingClientRect();
      return Math.round(innerHeight / 2 - (screen_.top + screen_.height * (panel.matches('.folded, .gone') ? 0.48 : 0.245)));
    }
    const r = panel.getBoundingClientRect();
    const size = vertical ? innerHeight : innerWidth;
    const [start, end] = vertical ? [r.top, r.bottom] : [r.left, r.right];
    // the free side is the bigger gap, before or after the panel
    const middle = start > size - end ? start / 2 : (end + size) / 2;
    const free = Math.max(start, size - end);
    return free < size * 0.2 ? 0 : Math.round(size / 2 - middle);
  };
  // the phone leaves less room above the code, so the camera steps back a little
  let zooming = 0;
  const stepBack = () => {
    const camera = window.__solar?.camera;
    if (!camera) return;
    const to = !document.body.classList.contains('upright') ? 1 : panel.matches('.folded, .gone') ? 0.95 : 0.75;
    cancelAnimationFrame(zooming);
    const step = () => {
      camera.zoom = Math.abs(to - camera.zoom) < 0.003 ? to : camera.zoom + (to - camera.zoom) * 0.08;
      camera.updateProjectionMatrix();
      if (camera.zoom !== to) zooming = requestAnimationFrame(step);
    };
    step();
  };
  const toggleClean = () => {
    if (window.__solar) window.__solar.cleanShift = shift;
    if (document.body.classList.contains('upright')) { document.body.classList.remove('upright', 'clean'); panel.classList.remove('folded', 'gone'); }
    else document.body.classList.toggle('clean');
    stepBack();
  };
  // the phone: its screen is 9 wide for every 19.5 high like a modern phone, with a little air around it in the window
  const frame = () => {
    const edge = Math.max(13, Math.round(innerHeight * 0.015));
    const high = Math.min(innerHeight - edge * 2, Math.round(((innerWidth - edge * 2) * 19.5) / 9));
    const wide = Math.round((high * 9) / 19.5);
    for (const [name, px] of [['--frame', wide], ['--frame-high', high], ['--frame-left', (innerWidth - wide) / 2], ['--frame-top', (innerHeight - high) / 2]])
      document.body.style.setProperty(name, Math.round(px) + 'px');
  };
  addEventListener('resize', frame);
  frame();
  const logo = el('img', '', 'codelogo');
  logo.src = new URL('./logo.png', import.meta.url).href;
  logo.alt = '';
  document.body.append(el('div', '', 'codephone'), logo);
  // [ and ] make the code in the phone smaller and bigger (the title bar buttons are hidden there)
  let text = 1;
  addEventListener('keydown', (e) => {
    if (!['[', ']'].includes(e.key) || !document.body.classList.contains('upright') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    text = Math.min(1.6, Math.max(0.7, text + (e.key === ']' ? 0.1 : -0.1)));
    document.body.style.setProperty('--frame-text', text.toFixed(2));
  });
  const toggleUpright = () => {
    panel.classList.remove('folded', 'gone');
    if (window.__solar) window.__solar.cleanShift = shift;
    const on = !document.body.classList.contains('upright');
    document.body.classList.toggle('upright', on);
    document.body.classList.toggle('clean', on);
    stepBack();
  };
  const upright = el('button', 'phone');
  upright.title = 'Phone view for filming: world on top, code underneath (press U to start or stop)';
  upright.onclick = () => { upright.blur(); toggleUpright(); };
  clean.before(upright);
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'u' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    toggleUpright();
  });
  clean.onclick = () => { clean.blur(); toggleClean(); };
  // X works anywhere except while you are typing
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'x' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    toggleClean();
  });

  // the app writes the world you are on into the address (#saturn), so follow that
  let now = null;
  const follow = () => {
    let id = location.hash.slice(1).split('?')[0];
    if (id === 'overview') id = '';
    const place = standing();
    if (place && PLACES[place]) id = 'visit:' + place;
    id = screen() || id;
    if (id === now) return;
    // while the app is still loading its worlds, try again in a moment
    if (id && !id.includes(':') && !window.__solar?.api?.byId?.[id]) {
      title.textContent = 'Loading…';
      return;
    }
    now = id;
    show(id);
  };
  follow();
  setInterval(follow, 250);
  // keep edited planets the way you typed them, also after the app changes scale
  const keep = () => {
    edits.forEach(stretch);
    requestAnimationFrame(keep);
  };
  keep();
}

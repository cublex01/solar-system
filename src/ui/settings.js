// Settings: graphics quality, reduced motion, caption size, and installing the app. Saved on this device.
const KEY = 'solar.settings.v1';
const DEFAULTS = { quality: 'auto', motion: 'auto', captions: 'normal' };
const CAP = { normal: 1, large: 1.3, xlarge: 1.6 };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function load() { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; } }
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

export function initSettings(api) {
  let s = load();
  let installEvent = null;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');

  function apply() {
    const reduce = s.motion === 'reduce' || (s.motion === 'auto' && mq.matches);
    document.body.classList.toggle('reduce-motion', reduce);
    document.documentElement.style.setProperty('--cap-scale', String(CAP[s.captions] || 1));
    const cap = { auto: 2, high: 2, low: 1 }[s.quality] || 2;
    if (api.setMaxQuality) api.setMaxQuality(s.quality === 'low' ? 1 : s.quality === 'high' ? 2 : 2, s.quality);
    if (api.setOriginsCap) api.setOriginsCap(s.quality === 'low' ? 1 : s.quality === 'high' ? 2 : 1.6);
    return cap;
  }
  mq.addEventListener && mq.addEventListener('change', apply);
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; refresh(); });
  addEventListener('appinstalled', () => { installEvent = null; refresh(); });

  const seg = (name, opts) => `<div class="set-seg" role="radiogroup">${opts.map(([v, label]) => `<button role="radio" aria-checked="${s[name] === v}" class="${s[name] === v ? 'on' : ''}" data-set="${name}" data-v="${v}">${esc(label)}</button>`).join('')}</div>`;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function html() {
    return `<h2>Settings</h2><p class="m-sub">Saved on this device.</p>
      <div class="set-row"><div><b>Graphics</b><small>Auto adapts to your device. Battery saver renders fewer pixels and runs cooler.</small></div>${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['low', 'Battery saver']])}</div>
      <div class="set-row"><div><b>Motion</b><small>Reduced motion calms transitions and fades. Auto follows your device setting.</small></div>${seg('motion', [['auto', 'Auto'], ['normal', 'Normal'], ['reduce', 'Reduced']])}</div>
      <div class="set-row"><div><b>Caption size</b><small>For the narration captions in Origins.</small></div>${seg('captions', [['normal', 'Normal'], ['large', 'Large'], ['xlarge', 'Extra large']])}</div>
      <div class="set-row"><div><b>Install</b><small>${standalone ? 'Installed. Opens like an app, and loads faster.' : installEvent ? 'Add this to your device as an app. Narration and pages are saved for offline use as you explore.' : 'Use your browser menu (Install or Add to Home Screen) to install. It then keeps pages offline as you explore.'}</small></div>${standalone ? '<span class="set-note">Installed</span>' : installEvent ? '<button class="btn primary" data-install="1">Install app</button>' : '<span class="set-note">Browser menu</span>'}</div>
      <div class="set-foot"><button class="btn" data-reset="1">Reset to defaults</button></div>`;
  }
  function refresh() { const body = document.getElementById('modalBody'); if (body && body.querySelector('.set-row')) body.innerHTML = html(); }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]');
    if (b && document.getElementById('modalBody')?.contains(b)) { s[b.dataset.set] = b.dataset.v; save(s); apply(); refresh(); return; }
    if (e.target.closest('[data-reset]') && document.getElementById('modalBody')?.contains(e.target)) { s = { ...DEFAULTS }; save(s); apply(); refresh(); return; }
    if (e.target.closest('[data-install]') && installEvent) { installEvent.prompt(); installEvent.userChoice.finally(() => { installEvent = null; refresh(); }); }
  });

  api.openSettings = () => api.openModal(html(), 'narrow');
  apply();
}

// offline support: only on a real (non-local) site, so local development never serves stale files
export function registerOffline() {
  if (!('serviceWorker' in navigator)) return;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (local || location.protocol === 'file:') return;
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Search: press "/" or Ctrl+K (or the Search button) to find any world, moon, spacecraft or tool and jump to it.
import { KIND_LABEL, DOCK_IDS } from '../data/data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// extra words people might type for a world
const ALIASES = { sun: 'sol star', earth: 'terra home world blue planet', moon: 'luna lunar', mars: 'red planet', jupiter: 'gas giant jove', saturn: 'rings ringed', pluto: 'dwarf', iss: 'space station international', jwst: 'james webb telescope', 'voyager-1': 'voyager', 'voyager-2': 'voyager' };

export function initSearch(api, tools = {}) {
  const box = document.createElement('div');
  box.id = 'search'; box.className = 'search hidden'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Search');
  box.innerHTML = `<div class="s-card"><div class="s-row"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="sInput" type="search" placeholder="Search worlds, moons, spacecraft…" autocomplete="off" spellcheck="false" aria-label="Search" /><kbd>Esc</kbd></div><ul id="sList" class="s-list" role="listbox"></ul><div class="s-foot">↑ ↓ to choose · Enter to go · / to search anywhere</div></div>`;
  document.body.appendChild(box);
  const input = box.querySelector('#sInput'), list = box.querySelector('#sList');
  let items = [], sel = 0, isOpen = false;


  const ACTIONS = [
    { id: 'act-origins', name: 'Origins: how it all began', sub: 'Science, Genesis, the Quran and more, narrated', words: 'origins creation big bang genesis adam quran future missions apollo voyager cassini', run: () => api.openOrigins && api.openOrigins() },
    { id: 'act-planet', name: 'Planetarium', sub: 'The real sky from where you are, tonight', words: 'planetarium sky night stars constellations tonight visible telescope', run: () => api.openPlanetarium && api.openPlanetarium() },
    { id: 'act-time', name: 'Time machine', sub: 'Big Bang to the far future, and history', words: 'time machine history date year past future war slavery dinosaurs big bang events', run: () => tools.timeline && tools.timeline() },
    { id: 'act-eclipses', name: 'Eclipses and moon phases', sub: 'Find and watch the next ones', words: 'eclipse moon phase solar lunar', run: () => api.openEclipses && api.openEclipses() },
    { id: 'act-wormhole', name: 'Take the wormhole', sub: 'Fly to the imaginary planet Nibiru', words: 'wormhole nibiru galaxy travel anunnaki', run: () => api.travel && api.travel() },
    { id: 'act-compare', name: 'Compare worlds', sub: 'Size and stats side by side', words: 'compare size stats', run: () => api.openCompare && api.openCompare() },
    { id: 'act-tour', name: 'Guided tour', sub: 'Fly through the planets', words: 'tour guide', run: () => tools.tour && tools.tour() },
  ];
  

  const bodies = () => (api.all || []).filter((b) => b.realm === api.realm() && b.def && b.def.name);
  function score(b, q) {
    const d = b.def, name = plain(d.name), kind = plain(d.kindLabel || KIND_LABEL[d.kind]), tag = plain(d.tagline), id = plain(b.id), extra = plain(ALIASES[b.id]);
    if (name === q) return 100;
    if (name.startsWith(q)) return 80;
    if (name.split(/[\s–-]+/).some((w) => w.startsWith(q))) return 65;
    if (id.startsWith(q)) return 60;
    if (name.includes(q)) return 50;
    if (extra.split(' ').some((w) => w.startsWith(q))) return 40;
    if (kind.includes(q)) return 30;
    if (tag.includes(q)) return 20;
    return 0;
  }
  function results(raw) {
    const q = plain(raw.trim());
    const all = bodies();
    if (!q) {
      const order = (DOCK_IDS || []).filter((x) => x !== '|');
      return order.map((id) => all.find((b) => b.id === id)).filter(Boolean).slice(0, 9).map((b) => ({ type: 'body', b }));
    }
    const hits = all.map((b) => ({ type: 'body', b, s: score(b, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.b.def.name.localeCompare(b.b.def.name));
    const acts = ACTIONS.filter((a) => plain(a.name + ' ' + a.words).includes(q)).map((a) => ({ type: 'act', a, s: 10 }));
    return [...hits.slice(0, 9), ...acts.slice(0, 3)];
  }
  function render() {
    items = results(input.value);
    sel = Math.min(sel, Math.max(items.length - 1, 0));
    if (!items.length) { list.innerHTML = `<li class="s-empty">No match for “${esc(input.value.trim())}”</li>`; return; }
    list.innerHTML = items.map((it, i) => {
      if (it.type === 'act') return `<li role="option" data-i="${i}" class="s-item act${i === sel ? ' on' : ''}"><i class="s-dot" style="--c:#b79cff"></i><span><b>${esc(it.a.name)}</b><small>${esc(it.a.sub)}</small></span><em>Tool</em></li>`;
      const d = it.b.def, kind = d.kindLabel || KIND_LABEL[d.kind] || '';
      const where = it.b.parent ? ` · ${esc(it.b.parent.def.name)}` : '';
      return `<li role="option" data-i="${i}" class="s-item${i === sel ? ' on' : ''}"><i class="s-dot" style="--c:${esc(d.color || '#9fbcff')}"></i><span><b>${esc(d.name)}</b><small>${esc(d.tagline || '')}</small></span><em>${esc(kind)}${where}</em></li>`;
    }).join('');
    const on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function choose(i) {
    const it = items[i];
    if (!it) return;
    close();
    if (it.type === 'act') { it.a.run(); return; }
    api.focusOn(it.b);
  }
  function open() {
    if (isOpen || (api.originsOpen && api.originsOpen()) || (api.planetariumOpen && api.planetariumOpen())) return;
    isOpen = true; box.classList.remove('hidden'); document.body.classList.add('searching');
    input.value = ''; sel = 0; render(); setTimeout(() => input.focus(), 30);
  }
  function close() { if (!isOpen) return; isOpen = false; box.classList.add('hidden'); document.body.classList.remove('searching'); input.blur(); }

  input.addEventListener('input', () => { sel = 0; render(); });
  list.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) choose(Number(li.dataset.i)); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('[data-i]'); if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); list.querySelectorAll('.s-item').forEach((el, k) => el.classList.toggle('on', k === sel)); } });
  box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
  addEventListener('keydown', (e) => {
    if (isOpen) {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = items.length ? (sel + 1) % items.length : 0; render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = items.length ? (sel - 1 + items.length) % items.length : 0; render(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
      e.stopPropagation();
      return;
    }
    const typing = e.target.closest && e.target.closest('input,textarea,select');
    if (typing || (api.originsOpen && api.originsOpen())) return;
    if ((e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
  }, true);
  const btn = document.getElementById('btnSearch');
  if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); open(); });
  api.openSearch = open;
}

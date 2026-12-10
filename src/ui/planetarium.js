// Planetarium: the real sky from where you are, right now (or any time within a day). Drag to look around, scroll to zoom.
// Positions: stars from the constellation catalogue; the Sun and Moon from low-precision Meeus formulas; planets from
// mean orbital elements (good to about a degree). Your location stays on this device.
import { CONS, BRIGHT } from '../world/sky.js';
import { ROOTS } from '../data/data.js';
import { sunGeo, moonGeo, moonPhase } from '../world/astro.js';

const D2R = Math.PI / 180;
const EPS = 23.4393 * D2R;
const norm360 = (a) => ((a % 360) + 360) % 360;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOC_KEY = 'solar.planetarium.loc.v1';

const CITIES = [
  ['London', 51.51, -0.13, 'Europe/London'], ['New York', 40.71, -74.0, 'America/New_York'], ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'],
  ['Mexico City', 19.43, -99.13, 'America/Mexico_City'], ['São Paulo', -23.55, -46.63, 'America/Sao_Paulo'], ['Reykjavik', 64.15, -21.94, 'Atlantic/Reykjavik'],
  ['Lagos', 6.52, 3.38, 'Africa/Lagos'], ['Cairo', 30.04, 31.24, 'Africa/Cairo'], ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'],
  ['Dubai', 25.2, 55.27, 'Asia/Dubai'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['Beijing', 39.9, 116.4, 'Asia/Shanghai'],
  ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'], ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Auckland', -36.85, 174.76, 'Pacific/Auckland'],
];

// semi-major axes (AU) and typical brightness for the planets; the other elements come from the app's own data
const PLANETS = [
  { id: 'mercury', name: 'Mercury', au: 0.387098, mag: 0, color: '#c9b9a8' }, { id: 'venus', name: 'Venus', au: 0.723332, mag: -4, color: '#fff0c8' },
  { id: 'mars', name: 'Mars', au: 1.523679, mag: 0.6, color: '#ff8a5a' }, { id: 'jupiter', name: 'Jupiter', au: 5.2026, mag: -2.2, color: '#ffe0b0' },
  { id: 'saturn', name: 'Saturn', au: 9.5549, mag: 0.7, color: '#f0dca8' }, { id: 'uranus', name: 'Uranus', au: 19.2184, mag: 5.7, color: '#9fe3e6' },
  { id: 'neptune', name: 'Neptune', au: 30.1104, mag: 7.8, color: '#7a8dff' },
];
const EARTH = { au: 1.000003 };
const findDef = (id, list = ROOTS) => { for (const d of list) { if (d.id === id) return d; const r = d.moons && findDef(id, d.moons); if (r) return r; } return null; };
PLANETS.forEach((p) => { p.def = findDef(p.id); });
EARTH.def = findDef('earth');

// star magnitudes for the brightest few; everything else in the catalogue is drawn as a modest star
const MAG = { Sirius: -1.46, Canopus: -0.74, Arcturus: -0.05, 'Rigil Kentaurus': -0.01, Vega: 0.03, Capella: 0.08, Rigel: 0.13, Procyon: 0.34, Achernar: 0.46, Betelgeuse: 0.5, Hadar: 0.61, Altair: 0.76, Acrux: 0.77, Aldebaran: 0.85, Spica: 0.97, Antares: 1.06, Pollux: 1.14, Fomalhaut: 1.16, Deneb: 1.25, Mimosa: 1.25, Regulus: 1.35, Adhara: 1.5, Castor: 1.58, Shaula: 1.62, Gacrux: 1.64, Bellatrix: 1.64, Elnath: 1.65, Alnilam: 1.69, Alnitak: 1.77, Dubhe: 1.79, Mirzam: 1.98, Wezen: 1.84, Sargas: 1.87, Alioth: 1.76, Polaris: 1.98, Mintaka: 2.23, Saiph: 2.09, Kochab: 2.08, Mizar: 2.23, Alkaid: 1.86, Schedar: 2.23, Alphard: 2.0, Alpheratz: 2.06, Hamal: 2.0, Nunki: 2.05, 'Kaus Australis': 1.85, Mirach: 2.05, Algieba: 2.08, Denebola: 2.14, Markab: 2.49, Scheat: 2.42, Sadr: 2.23, Pleiades: 1.6, Mira: 3 };
const STARS = []; const LINES = []; const CONNAMES = [];
for (const [cname, stars, lines] of CONS) {
  const base = STARS.length;
  stars.forEach(([n, ra, dec]) => STARS.push({ name: n, ra: ra * 15, dec, mag: MAG[n] ?? 2.8 }));
  lines.forEach(([i, j]) => LINES.push([base + i, base + j]));
  const c = stars.reduce((a, [, ra, dec]) => ({ ra: a.ra + ra * 15 / stars.length, dec: a.dec + dec / stars.length }), { ra: 0, dec: 0 });
  CONNAMES.push({ name: cname, ra: c.ra, dec: c.dec });
}
BRIGHT.forEach(([n, ra, dec]) => STARS.push({ name: n, ra: ra * 15, dec, mag: MAG[n] ?? 1.5 }));


// ---------- the Milky Way: soft glowing blobs along the real galactic plane ----------
const NGP_RA = 192.85948, NGP_DEC = 27.12825, L_NCP = 122.93192;
function galToEq(l, b) {
  const L = (L_NCP - l) * D2R, B = b * D2R, d0 = NGP_DEC * D2R;
  const sd = Math.sin(B) * Math.sin(d0) + Math.cos(B) * Math.cos(d0) * Math.cos(L);
  const y = Math.cos(B) * Math.sin(L), x = Math.sin(B) * Math.cos(d0) - Math.cos(B) * Math.sin(d0) * Math.cos(L);
  return { ra: norm360(NGP_RA + Math.atan2(y, x) / D2R), dec: Math.asin(clamp(sd, -1, 1)) / D2R };
}
const gauss = (l, c, w) => { let d = Math.abs(((l - c + 540) % 360) - 180); return Math.exp(-(d / w) * (d / w)); };
const MW = (() => {
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const gaussR = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
  const pts = [];
  // brightness along the plane: brightest toward the centre in Sagittarius, with the Scutum, Cygnus and Carina star clouds
  const w = (l) => 0.22 + 1.5 * gauss(l, 0, 42) + 0.55 * gauss(l, 28, 14) + 0.5 * gauss(l, 80, 20) + 0.42 * gauss(l, 285, 22) + 0.18 * gauss(l, 180, 40);
  while (pts.length < 7000) {
    const l = rnd() * 360, wl = w(l);
    if (rnd() * 1.9 > wl) continue;
    const thick = 3.4 + 6 * gauss(l, 0, 38);
    const b = gaussR() * thick * (rnd() < 0.18 ? 2.2 : 1);
    // the Great Rift: dark dust splits the band between Cygnus and the centre
    if (l > 340 || l < 80) { const rift = Math.abs(b - 0.6 - 0.04 * ((l + 20) % 100)); if (rift < 2.6 && rnd() < 0.82) continue; }
    const eq = galToEq(l, b);
    const warm = clamp(gauss(l, 0, 45) * 0.9 + (1 - Math.abs(b) / 14) * 0.15);
    const big = rnd() < 0.22; pts.push({ ra: eq.ra, dec: eq.dec, a: clamp((0.35 * wl + 0.08 + rnd() * 0.12) * (big ? 0.4 : 0.55), 0.03, 0.4), warm, r: big ? 2.6 + rnd() * 1.6 : 0.9 + rnd() * 1.1 });
  }
  return pts;
})();
function glowSprite(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.4, `rgba(${rgb},0.4)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
}
const MW_WARM = glowSprite('255,226,170'), MW_COOL = glowSprite('176,198,255');

// ---------- astronomy ----------
const solveKepler = (M, e) => { let E = M + e * Math.sin(M); for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; };
function helio(def, au, T) {
  const e = def.e, i = def.incl * D2R, O = def.node * D2R, w = (def.peri - def.node) * D2R;
  const M = (def.L0 - def.peri + (360 * T) / def.period) * D2R;
  const E = solveKepler(((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), e);
  const xv = au * (Math.cos(E) - e), yv = au * Math.sqrt(1 - e * e) * Math.sin(E);
  const nu = Math.atan2(yv, xv), r = Math.hypot(xv, yv), u = nu + w;
  return [r * (Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.sin(u) * Math.cos(i)), r * (Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.sin(u) * Math.cos(i)), r * Math.sin(u) * Math.sin(i)];
}
function eclToEq(x, y, z) {
  const ye = y * Math.cos(EPS) - z * Math.sin(EPS), ze = y * Math.sin(EPS) + z * Math.cos(EPS);
  const r = Math.hypot(x, ye, ze);
  return { ra: norm360(Math.atan2(ye, x) / D2R), dec: Math.asin(ze / r) / D2R, dist: r };
}
const lonLatToEq = (lon, lat = 0) => eclToEq(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R));
function planetEq(p, T) {
  const e = helio(EARTH.def, EARTH.au, T), h = helio(p.def, p.au, T);
  return eclToEq(h[0] - e[0], h[1] - e[1], h[2] - e[2]);
}
function bodyEq(id, T) {
  if (id === 'sun') return lonLatToEq(sunGeo(T).lon);
  if (id === 'moon') { const m = moonGeo(T); return lonLatToEq(m.lon, m.lat); }
  return planetEq(PLANETS.find((p) => p.id === id), T);
}
const lstDeg = (T, lon) => norm360(280.46061837 + 360.98564736629 * T + lon);
function horiz(ra, dec, lst, lat) {
  const H = (lst - ra) * D2R, d = dec * D2R, f = lat * D2R;
  const east = -Math.cos(d) * Math.sin(H), north = Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H), up = Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(H);
  return { alt: Math.asin(clamp(up, -1, 1)) / D2R, az: norm360(Math.atan2(east, north) / D2R) };
}
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass = (az) => DIRS[Math.round(az / 22.5) % 16];

export function initPlanetarium(api) {
  const root = document.createElement('div');
  root.id = 'planetarium'; root.className = 'planetarium hidden'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Planetarium');
  root.innerHTML = `<canvas id="pCanvas"></canvas>
    <div class="p-top"><div class="p-title"><b>Planetarium</b><span id="pPlace"></span></div><span id="pTime" class="p-time"></span>
      <div class="p-top-r"><button id="pLoc" class="p-btn" title="Choose where you are">Location</button><button id="pMW" class="p-btn on" title="The Milky Way">Milky Way</button><button id="pLines" class="p-btn on" title="Constellation lines and names">Constellations</button><button id="pClose" class="p-x" aria-label="Close planetarium">×</button></div></div>
    <div id="pPick" class="p-pick hidden"></div>
    <div class="p-bottom"><button id="pNow" class="p-btn" title="Back to the present">Now</button><button id="pM" class="p-btn sq" aria-label="Back one hour">−1h</button><input id="pSlider" type="range" min="-720" max="720" step="5" value="0" aria-label="Time offset in minutes" /><button id="pP" class="p-btn sq" aria-label="Forward one hour">+1h</button><button id="pUp" class="p-btn" aria-label="What is up">What’s up</button></div>
    <aside id="pList" class="p-list hidden"></aside>
    <div id="pLocBox" class="p-locbox hidden"></div>
    <div class="p-hint">Drag to look around · scroll to zoom · the Sun and Moon are enlarged · planets are approximate</div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const canvas = $('#pCanvas'), ctx = canvas.getContext('2d');
  let open = false, raf = 0, W = 0, H = 0, dpr = 1;
  let view = { az: 180, alt: 35, fov: 95 };
  let loc = { lat: 51.51, lon: -0.13, name: 'London', tz: 'Europe/London', set: false };
  try { const s = JSON.parse(localStorage.getItem(LOC_KEY) || 'null'); if (s && isFinite(s.lat) && isFinite(s.lon)) loc = { ...loc, ...s, set: true }; } catch { /* ignore */ }
  let offsetMin = 0, showMW = true, showLines = true, sel = null, listDirty = true, lastListAt = 0, drawn = [];
  const saveLoc = () => { try { localStorage.setItem(LOC_KEY, JSON.stringify({ lat: loc.lat, lon: loc.lon, name: loc.name, tz: loc.tz })); } catch { /* ignore */ } };

  const nowMs = () => Date.now() + offsetMin * 60000;
  const toT = (ms) => ms / 864e5 + 2440587.5 - 2451545.0;

  function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; }
  addEventListener('resize', () => { if (open) resize(); });

  // ---------- projection (stereographic, centred on where you look) ----------
  const basis = () => {
    const A = view.alt * D2R, Z = view.az * D2R;
    return { f: [Math.cos(A) * Math.sin(Z), Math.cos(A) * Math.cos(Z), Math.sin(A)], r: [Math.cos(Z), -Math.sin(Z), 0], u: [-Math.sin(A) * Math.sin(Z), -Math.sin(A) * Math.cos(Z), Math.cos(A)] };
  };
  let B = basis(), S = 1;
  function project(az, alt, out) {
    const a = alt * D2R, z0 = az * D2R, v0 = Math.cos(a) * Math.sin(z0), v1 = Math.cos(a) * Math.cos(z0), v2 = Math.sin(a);
    const x = v0 * B.r[0] + v1 * B.r[1] + v2 * B.r[2], y = v0 * B.u[0] + v1 * B.u[1] + v2 * B.u[2], z = v0 * B.f[0] + v1 * B.f[1] + v2 * B.f[2];
    if (z < -0.55) return null;
    const k = 2 / (1 + z);
    out.x = W / 2 + x * k * S; out.y = H / 2 - y * k * S; out.z = z;
    return out;
  }
  const P = { x: 0, y: 0, z: 0 };

  // ---------- drawing ----------
  const mixc = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], clamp(t))));
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  function skyColors(sunAlt) {
    const night = [[3, 5, 14], [10, 16, 36]], twi = [[20, 34, 84], [96, 70, 100]], dusk = [[44, 74, 140], [250, 150, 90]], day = [[70, 130, 214], [170, 204, 240]];
    let a;
    if (sunAlt <= -18) a = night; else if (sunAlt <= -6) { const t = (sunAlt + 18) / 12; a = [mixc(night[0], twi[0], t), mixc(night[1], twi[1], t)]; }
    else if (sunAlt <= 0) { const t = (sunAlt + 6) / 6; a = [mixc(twi[0], dusk[0], t), mixc(twi[1], dusk[1], t)]; }
    else { const t = clamp(sunAlt / 18); a = [mixc(dusk[0], day[0], t), mixc(dusk[1], day[1], t)]; }
    return a;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!open) return;
    if (innerWidth !== W || innerHeight !== H) resize();
    const ms = nowMs(), T = toT(ms), lst = lstDeg(T, loc.lon);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = (H / 2) / (2 * Math.tan((view.fov * D2R) / 4)); B = basis();
    const sunEq = bodyEq('sun', T), sunH = horiz(sunEq.ra, sunEq.dec, lst, loc.lat);
    const [top, hor] = skyColors(sunH.alt);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgb(top)); g.addColorStop(1, rgb(hor));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawn = [];
    const starA = clamp((-sunH.alt - 3) / 10);
    // the Milky Way, behind the ground and the stars
    if (showMW && starA > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      const mwA = starA * 0.3; const pt = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < MW.length; i++) {
        const m = MW[i], h = horiz(m.ra, m.dec, lst, loc.lat);
        if (h.alt < -2) continue;
        const q = project(h.az, h.alt, pt); if (!q) continue;
        const k = 2 / (1 + q.z), rad = clamp(0.024 * S * k * m.r, 6, 90);
        if (q.x < -rad || q.x > W + rad || q.y < -rad || q.y > H + rad) continue;
        ctx.globalAlpha = m.a * mwA * clamp((h.alt + 2) / 10);
        ctx.drawImage(m.warm > 0.35 ? MW_WARM : MW_COOL, q.x - rad, q.y - rad, rad * 2, rad * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // the ground
    const gcol = mixc([6, 8, 12], [38, 42, 54], clamp(sunH.alt / 25 + 0.2));
    ctx.fillStyle = rgb(gcol);
    for (let az = 0; az < 360; az += 10) for (let alt = 0; alt > -90; alt -= 15) {
      const a = project(az, alt, { x: 0, y: 0 }), b = project(az + 10, alt, { x: 0, y: 0 }), c = project(az + 10, alt - 15, { x: 0, y: 0 }), d = project(az, alt - 15, { x: 0, y: 0 });
      if (!a || !b || !c || !d) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
    }
    // horizon glow
    ctx.beginPath(); let started = false;
    for (let az = 0; az <= 360; az += 3) { const q = project(az, 0, P); if (!q) { started = false; continue; } if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y); }
    ctx.strokeStyle = `rgba(255,${Math.round(170 + clamp(sunH.alt / 6) * 60)},120,${0.18 + 0.5 * clamp(1 - Math.abs(sunH.alt + 3) / 9)})`; ctx.lineWidth = 2; ctx.stroke();
    // compass points
    ctx.font = '600 13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    DIRS.filter((_, i) => i % 2 === 0).forEach((d, i) => { const q = project(i * 45, 1.5, P); if (!q) return; ctx.fillStyle = i % 2 === 0 ? 'rgba(255,230,190,0.95)' : 'rgba(210,220,255,0.6)'; ctx.font = i % 2 === 0 ? '700 16px Inter, system-ui, sans-serif' : '600 12px Inter, system-ui, sans-serif'; ctx.fillText(d, q.x, q.y - 12); });
    // stars and constellations
    const pos = STARS.map((s) => { const h = horiz(s.ra, s.dec, lst, loc.lat); const q = project(h.az, h.alt, { x: 0, y: 0 }); return q ? { ...q, alt: h.alt, az: h.az } : null; });
    if (starA > 0.01) {
      if (showLines) {
        ctx.strokeStyle = `rgba(125,162,255,${0.34 * starA})`; ctx.lineWidth = 1; ctx.beginPath();
        for (const [i, j] of LINES) { const a = pos[i], b = pos[j]; if (!a || !b || a.alt < -3 || b.alt < -3) continue; ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
        ctx.stroke();
      }
      const tw = now * 0.002;
      STARS.forEach((s, i) => {
        const q = pos[i]; if (!q || q.alt < -0.5) return;
        const horizonFade = clamp((q.alt + 0.5) / 6);
        const rad = Math.max(0.9, 0.9 + (3.2 - s.mag) * 0.7) * clamp(view.fov < 60 ? 1.3 : 1, 1, 1.4);
        const al = starA * horizonFade * (0.82 + 0.18 * Math.sin(tw + i * 1.7));
        ctx.globalAlpha = Math.min(1, al);
        const glowR = rad * 3.2; const rg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, glowR); rg.addColorStop(0, 'rgba(255,248,230,1)'); rg.addColorStop(0.25, 'rgba(255,244,220,0.55)'); rg.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(q.x, q.y, glowR, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
        if (s.mag < 2.1 && al > 0.3 && view.fov < 150) drawn.push({ type: 'star', name: s.name, x: q.x, y: q.y, alt: q.alt, az: q.az, r: 14 });
      });
      ctx.globalAlpha = 1;
      if (showLines) {
        ctx.font = '500 12px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        CONNAMES.forEach((c) => { const h = horiz(c.ra, c.dec, lst, loc.lat); if (h.alt < 3) return; const q = project(h.az, h.alt, P); if (!q) return; ctx.fillStyle = `rgba(150,185,255,${0.75 * starA})`; ctx.fillText(c.name.toUpperCase(), q.x, q.y + 6); });
        ctx.font = '500 11.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        STARS.forEach((s, i) => { const q = pos[i]; if (!q || q.alt < 2 || s.mag > 1.3) return; ctx.fillStyle = `rgba(255,238,205,${0.85 * starA})`; ctx.fillText(s.name, q.x + 8, q.y - 2); });
      }
    }
    // planets
    PLANETS.forEach((p) => {
      const eq = planetEq(p, T), h = horiz(eq.ra, eq.dec, lst, loc.lat), q = project(h.az, h.alt, { x: 0, y: 0 }); if (!q || h.alt < -1) return;
      const vis = clamp((-sunH.alt + 4 - p.mag * 1.3) / 6) * clamp((h.alt + 1) / 5);
      if (vis < 0.03) { return; }
      const rad = Math.max(2.2, 4.6 - p.mag * 0.55);
      ctx.globalAlpha = vis;
      const rg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad * 4); rg.addColorStop(0, p.color); rg.addColorStop(0.3, p.color + 'aa'); rg.addColorStop(1, p.color + '00');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(q.x, q.y, rad * 4, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, rad * 0.7, 0, 6.2832); ctx.fill();
      ctx.font = '600 12.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.color; ctx.fillText(p.name, q.x + rad * 2 + 6, q.y);
      ctx.globalAlpha = 1;
      drawn.push({ type: 'planet', id: p.id, name: p.name, x: q.x, y: q.y, alt: h.alt, az: h.az, r: 18 });
    });
    // Moon and Sun
    const sunQ = project(sunH.az, sunH.alt, { x: 0, y: 0 });
    const mEq = bodyEq('moon', T), mH = horiz(mEq.ra, mEq.dec, lst, loc.lat), mQ = project(mH.az, mH.alt, { x: 0, y: 0 });
    if (sunQ && sunH.alt > -2) {
      const rg = ctx.createRadialGradient(sunQ.x, sunQ.y, 0, sunQ.x, sunQ.y, 70); rg.addColorStop(0, 'rgba(255,250,220,1)'); rg.addColorStop(0.2, 'rgba(255,224,150,0.7)'); rg.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sunQ.x, sunQ.y, 70, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sunQ.x, sunQ.y, 12, 0, 6.2832); ctx.fill();
      drawn.push({ type: 'sun', id: 'sun', name: 'Sun', x: sunQ.x, y: sunQ.y, alt: sunH.alt, az: sunH.az, r: 26 });
    }
    if (mQ && mH.alt > -2) {
      const ph = moonPhase(T), e = ph.elong <= 180 ? ph.elong : 360 - ph.elong, k = Math.cos(e * D2R), R = 13;
      const ang = sunQ ? Math.atan2(sunQ.y - mQ.y, sunQ.x - mQ.x) : -0.6;
      ctx.save(); ctx.translate(mQ.x, mQ.y);
      const mg = ctx.createRadialGradient(0, 0, R, 0, 0, R * 3); mg.addColorStop(0, 'rgba(210,225,255,0.35)'); mg.addColorStop(1, 'rgba(210,225,255,0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, R * 3, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#2a3040'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
      ctx.rotate(ang); ctx.fillStyle = '#f2f0e4'; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); ctx.ellipse(0, 0, Math.max(0.01, Math.abs(k)) * R, R, 0, Math.PI / 2, -Math.PI / 2, k > 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.font = '600 12.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8ecff'; ctx.fillText('Moon', mQ.x + R + 8, mQ.y);
      drawn.push({ type: 'moon', id: 'moon', name: 'Moon', x: mQ.x, y: mQ.y, alt: mH.alt, az: mH.az, r: 24, extra: `${ph.name}, ${Math.round(ph.lit * 100)}% lit` });
    }
    // selection ring
    if (sel) { const d = drawn.find((o) => o.name === sel.name); if (d) { ctx.strokeStyle = 'rgba(126,224,200,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(d.x, d.y, 22, 0, 6.2832); ctx.stroke(); } }
    // text readouts
    const el = $('#pTime'); const label = new Date(ms).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: loc.tz || undefined });
    if (el.textContent !== label) el.textContent = label;
    if (!$('#pList').classList.contains('hidden') && (listDirty || now - lastListAt > 15000)) { lastListAt = now; listDirty = false; renderList(T, lst); }
  }

  // ---------- "what's up" ----------
  const BODIES = [{ id: 'sun', name: 'Sun', color: '#ffe9a0' }, { id: 'moon', name: 'Moon', color: '#e8ecff' }, ...PLANETS];
  const fmtT = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: loc.tz || undefined });
  function riseSet(id, ms0) {
    const lim = id === 'sun' || id === 'moon' ? -0.83 : -0.1; let prev = null, rise = null, set = null;
    for (let m = 0; m <= 1440 && !(rise && set); m += 10) {
      const T = toT(ms0 + m * 60000), eq = bodyEq(id, T), h = horiz(eq.ra, eq.dec, lstDeg(T, loc.lon), loc.lat).alt;
      if (prev !== null) { if (prev < lim && h >= lim && !rise) rise = ms0 + m * 60000; if (prev >= lim && h < lim && !set) set = ms0 + m * 60000; }
      prev = h;
    }
    return { rise, set };
  }
  function renderList(T, lst) {
    const ms0 = nowMs();
    const rows = BODIES.map((b) => { const eq = bodyEq(b.id, T), h = horiz(eq.ra, eq.dec, lst, loc.lat); return { ...b, ...h, ...riseSet(b.id, ms0) }; }).sort((a, b) => (b.alt > 0) - (a.alt > 0) || b.alt - a.alt);
    const sunAlt = rows.find((r) => r.id === 'sun').alt;
    const dark = sunAlt < -12 ? 'It is dark: the best time to look.' : sunAlt < 0 ? 'Twilight: only the brightest objects show.' : 'It is daytime. Slide the time forward to see tonight’s sky.';
    $('#pList').innerHTML = `<h3>What’s up</h3><p class="p-note">${esc(dark)}</p>` + rows.map((r) => `<button class="p-row ${r.alt > 0 ? 'up' : ''}" data-body="${r.id}"><i style="--c:${r.color}"></i><span><b>${esc(r.name)}</b><small>${r.alt > 0 ? `${Math.round(r.alt)}° up, ${compass(r.az)}` : 'Below the horizon'}${r.rise ? ` · rises ${fmtT(r.rise)}` : ''}${r.set ? ` · sets ${fmtT(r.set)}` : ''}</small></span></button>`).join('');
  }

  // ---------- controls ----------
  let drag = null, pinchD = 0; const ptrs = new Map();
  canvas.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: 0 }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', (e) => {
    const prev = ptrs.get(e.pointerId); if (!prev) return;
    if (ptrs.size === 2) { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinchD > 0) view.fov = clamp(view.fov * (pinchD / d), 25, 150); pinchD = d; return; }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag) drag.moved += Math.abs(dx) + Math.abs(dy);
    const sc = view.fov / H; view.az = norm360(view.az - dx * sc * 1.1); view.alt = clamp(view.alt + dy * sc * 1.1, -30, 90);
  });
  const endPtr = (e) => {
    ptrs.delete(e.pointerId); pinchD = 0;
    if (drag && drag.moved < 6 && ptrs.size === 0) pick(e.clientX, e.clientY);
    if (ptrs.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.fov = clamp(view.fov * Math.exp(e.deltaY * 0.0012), 25, 150); }, { passive: false });

  function pick(x, y) {
    let best = null, bd = 1e9;
    for (const o of drawn) { const d = Math.hypot(o.x - x, o.y - y); if (d < o.r && d < bd) { best = o; bd = d; } }
    const box = $('#pPick');
    if (!best) { sel = null; box.classList.add('hidden'); return; }
    sel = best;
    const canOpen = best.id && api.byId && api.byId[best.id];
    box.innerHTML = `<b>${esc(best.name)}</b><small>${Math.round(best.alt)}° above the horizon, toward ${compass(best.az)}${best.extra ? ' · ' + esc(best.extra) : ''}</small>${canOpen ? `<button class="p-btn" data-open="${best.id}">Open in 3D</button>` : ''}`;
    box.classList.remove('hidden');
  }
  $('#pPick').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) { const id = b.dataset.open; close(); api.focusOn(api.byId[id]); } });

  const bump = (m) => { offsetMin = clamp(offsetMin + m, -720, 720); $('#pSlider').value = offsetMin; listDirty = true; };
  $('#pSlider').addEventListener('input', (e) => { offsetMin = Number(e.target.value); listDirty = true; });
  $('#pNow').onclick = () => { offsetMin = 0; $('#pSlider').value = 0; listDirty = true; };
  $('#pM').onclick = () => bump(-60); $('#pP').onclick = () => bump(60);
  $('#pUp').onclick = () => { $('#pList').classList.toggle('hidden'); listDirty = true; };
  $('#pMW').onclick = (e) => { showMW = !showMW; e.currentTarget.classList.toggle('on', showMW); };
  $('#pLines').onclick = (e) => { showLines = !showLines; e.currentTarget.classList.toggle('on', showLines); };
  $('#pClose').onclick = () => close();
  $('#pList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-body]'); if (!b) return; const T = toT(nowMs()), eq = bodyEq(b.dataset.body, T), h = horiz(eq.ra, eq.dec, lstDeg(T, loc.lon), loc.lat);
    view.az = h.az; view.alt = clamp(h.alt, -10, 80); sel = null; $('#pPick').classList.add('hidden');
  });

  // ---------- location ----------
  function setLoc(l, remember = true) { loc = { ...loc, ...l, set: true }; if (remember) saveLoc(); $('#pPlace').textContent = ` · ${loc.name}`; listDirty = true; }
  function showLocBox() {
    const box = $('#pLocBox');
    box.innerHTML = `<div class="p-loc-card"><h3>Where are you?</h3>
      <p class="p-note">Your location stays on this device. Nothing is sent anywhere.</p>
      <button class="p-btn primary" data-geo="1">Use my location</button>
      <label>Or pick a city<select id="pCity">${CITIES.map((c, i) => `<option value="${i}"${c[0] === loc.name ? ' selected' : ''}>${esc(c[0])}</option>`).join('')}</select></label>
      <div class="p-latlon"><label>Latitude<input id="pLat" type="number" step="0.01" min="-90" max="90" value="${loc.lat.toFixed(2)}"></label><label>Longitude<input id="pLon" type="number" step="0.01" min="-180" max="180" value="${loc.lon.toFixed(2)}"></label><button class="p-btn" data-latlon="1">Set</button></div>
      <p id="pLocMsg" class="p-note"></p><button class="p-btn" data-closeloc="1">Done</button></div>`;
    box.classList.remove('hidden');
  }
  $('#pLoc').onclick = showLocBox;
  $('#pLocBox').addEventListener('click', (e) => {
    const box = $('#pLocBox');
    if (e.target === box || e.target.closest('[data-closeloc]')) { box.classList.add('hidden'); return; }
    if (e.target.closest('[data-geo]')) {
      const msg = $('#pLocMsg'); msg.textContent = 'Asking your device…';
      if (!navigator.geolocation) { msg.textContent = 'This device cannot share its location. Pick a city instead.'; return; }
      navigator.geolocation.getCurrentPosition((pos) => { setLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude, name: 'Your location', tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); box.classList.add('hidden'); },
        () => { msg.textContent = 'Could not get your location (permission was declined or unavailable). Pick a city or enter coordinates.'; }, { timeout: 10000, maximumAge: 600000 });
    }
    if (e.target.closest('[data-latlon]')) { const la = parseFloat($('#pLat').value), lo = parseFloat($('#pLon').value); if (isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) { setLoc({ lat: la, lon: lo, name: 'Custom location', tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); box.classList.add('hidden'); } else $('#pLocMsg').textContent = 'Enter a latitude from -90 to 90 and a longitude from -180 to 180.'; }
  });
  $('#pLocBox').addEventListener('change', (e) => { if (e.target.id === 'pCity') { const c = CITIES[Number(e.target.value)]; setLoc({ lat: c[1], lon: c[2], name: c[0], tz: c[3] }); $('#pLat').value = c[1].toFixed(2); $('#pLon').value = c[2].toFixed(2); } });

  // ---------- open / close ----------
  function begin() {
    if (open || (api.originsOpen && api.originsOpen())) return;
    open = true; api.hold = true; resize();
    root.classList.remove('hidden'); document.body.classList.add('in-planetarium');
    $('#pPlace').textContent = ` · ${loc.name}`;
    view = { az: 180, alt: 38, fov: window.innerWidth < 700 ? 110 : 95 };
    sel = null; $('#pPick').classList.add('hidden'); listDirty = true;
    if (innerWidth >= 900) $('#pList').classList.remove('hidden'); else $('#pList').classList.add('hidden');
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    if (!loc.set) showLocBox();
  }
  function close() {
    if (!open) return;
    open = false; cancelAnimationFrame(raf); api.hold = false;
    root.classList.add('hidden'); document.body.classList.remove('in-planetarium');
    $('#pLocBox').classList.add('hidden');
  }
  addEventListener('keydown', (e) => {
    if (!open || e.target.closest?.('#codepanel') || (e.key.toLowerCase() === 'x' && document.getElementById('codepanel'))) return;
    if (e.target.closest && e.target.closest('input,select,textarea')) { if (e.key === 'Escape') { e.target.blur(); } return; }
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { if (!$('#pLocBox').classList.contains('hidden')) $('#pLocBox').classList.add('hidden'); else close(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') view.az = norm360(view.az - 4); else if (e.key === 'ArrowRight') view.az = norm360(view.az + 4);
    else if (e.key === 'ArrowUp') view.alt = clamp(view.alt + 3, -30, 90); else if (e.key === 'ArrowDown') view.alt = clamp(view.alt - 3, -30, 90);
    else if (e.key === '+' || e.key === '=') view.fov = clamp(view.fov * 0.9, 25, 150); else if (e.key === '-') view.fov = clamp(view.fov * 1.1, 25, 150);
  }, true);

  api.openPlanetarium = begin;
  api.planetariumOpen = () => open;
  api.planetariumDebug = { horiz, bodyEq, toT, lstDeg }; // used by the self-check
}

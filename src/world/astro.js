// Low-precision (Meeus) positions of the Sun and Moon, moon phases and an eclipse finder.
// T = days since J2000.0 (2000-01-01 12:00 TT). Angles in degrees unless noted.
const D2R = Math.PI / 180;
const norm360 = (a) => ((a % 360) + 360) % 360;
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

// Sun as seen from Earth: ecliptic longitude (deg) and distance (AU)
export function sunGeo(T) {
  const t = T / 36525;
  const L0 = 280.46646 + 36000.76983 * t;
  const M = (357.52911 + 35999.05029 * t) * D2R;
  const e = 0.016708634 - 0.000042037 * t;
  const C = (1.914602 - 0.004817 * t) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const nu = M + C * D2R;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(nu));
  return { lon: norm360(L0 + C), R };
}

// Moon as seen from Earth: ecliptic longitude / latitude (deg) and distance (km)
export function moonGeo(T) {
  const t = T / 36525;
  const Lp = 218.3164477 + 481267.88123421 * t;
  const D = (297.8501921 + 445267.1114034 * t) * D2R;
  const M = (357.5291092 + 35999.0502909 * t) * D2R;
  const Mp = (134.9633964 + 477198.8675055 * t) * D2R;
  const F = (93.272095 + 483202.0175233 * t) * D2R;
  const s = Math.sin, c = Math.cos;
  const lon =
    Lp + 6.288774 * s(Mp) + 1.274027 * s(2 * D - Mp) + 0.658314 * s(2 * D) + 0.213618 * s(2 * Mp) - 0.185116 * s(M) -
    0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * Mp) + 0.057066 * s(2 * D - M - Mp) + 0.053322 * s(2 * D + Mp) +
    0.045758 * s(2 * D - M) - 0.040923 * s(M - Mp) - 0.03472 * s(D) - 0.030383 * s(M + Mp);
  const lat =
    5.128122 * s(F) + 0.280602 * s(Mp + F) + 0.277693 * s(Mp - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - Mp + F) +
    0.046271 * s(2 * D - Mp - F) + 0.032573 * s(2 * D + F) + 0.017198 * s(2 * Mp + F) + 0.009266 * s(2 * D + Mp - F) +
    0.008823 * s(2 * Mp - F) + 0.008247 * s(2 * D - M - F) + 0.004324 * s(2 * D - 2 * Mp - F);
  const dist =
    385000.56 - 20905.355 * c(Mp) - 3699.111 * c(2 * D - Mp) - 2955.968 * c(2 * D) - 569.925 * c(2 * Mp) + 48.888 * c(M) -
    3.149 * c(2 * F) + 246.158 * c(2 * D - 2 * Mp) - 152.138 * c(2 * D - M - Mp) - 170.733 * c(2 * D + Mp) -
    204.586 * c(2 * D - M) - 129.62 * c(M - Mp) + 108.743 * c(D) + 104.755 * c(M + Mp);
  return { lon: norm360(lon), lat, dist };
}

// Longitude of the Moon's ascending node (regresses once per ~18.6 years)
export const moonNode = (T) => norm360(125.0445479 - 1934.1362891 * (T / 36525));

// Phase: elongation 0..360 (0 = new, 180 = full), illuminated fraction and a name
export function moonPhase(T) {
  const d = wrap180(moonGeo(T).lon - sunGeo(T).lon);
  const elong = norm360(d);
  const lit = (1 - Math.cos(elong * D2R)) / 2;
  const names = [
    [22.5, 'New Moon'], [67.5, 'Waxing crescent'], [112.5, 'First quarter'], [157.5, 'Waxing gibbous'],
    [202.5, 'Full Moon'], [247.5, 'Waning gibbous'], [292.5, 'Last quarter'], [337.5, 'Waning crescent'], [360.1, 'New Moon'],
  ];
  const name = names.find(([lim]) => elong < lim)[1];
  return { elong, lit, name, age: (elong / 360) * 29.530588 };
}

// Eclipse finder: scans forward from T and returns the next `count` eclipses.
// Uses geocentric separations with standard shadow radii, so classification is approximate.
export function findEclipses(T, count = 8, maxDays = 365.25 * 16) {
  const out = [];
  const f = (t, target) => wrap180(moonGeo(t).lon - sunGeo(t).lon - target);
  const step = 0.5;
  for (const target of [0, 180]) {
    let prev = f(T, target), tp = T;
    for (let t = T + step; t < T + maxDays; t += step) {
      const cur = f(t, target);
      // the elongation increases ~12 deg/day, so a sign change from - to + (small values) is a syzygy
      if (prev < 0 && cur >= 0 && Math.abs(cur - prev) < 30) {
        let a = tp, b = t;
        for (let i = 0; i < 24; i++) {
          const m = (a + b) / 2;
          if (f(m, target) < 0) a = m; else b = m;
        }
        const tm = (a + b) / 2;
        const ev = classify(tm, target === 0);
        if (ev) out.push(ev);
      }
      prev = cur;
      tp = t;
    }
  }
  return out.sort((x, y) => x.T - y.T).slice(0, count);
}

function classify(t, solar) {
  const m = moonGeo(t), s = sunGeo(t);
  const sep = Math.abs(m.lat); // longitude difference is ~0 at syzygy
  const piM = Math.asin(6378.14 / m.dist) / D2R;
  const sM = 0.272481 * piM;
  const sS = 0.26656 / s.R;
  const piS = 0.00244 / s.R;
  if (solar) {
    if (sep > sM + sS + piM - piS) return null;
    let kind = 'Partial';
    if (sep < (piM - piS) * 0.97) kind = sM > sS ? 'Total' : 'Annular';
    // for central eclipses the magnitude is the Moon-to-Sun size ratio; partial ones depend on where you stand
    return { T: t, solar: true, kind, sep, mag: kind === 'Partial' ? null : sM / sS };
  }
  const rho = 1.02 * (piM + piS - sS);
  const rhoP = 1.02 * (piM + piS + sS);
  if (sep > rhoP + sM) return null;
  if (sep < rho - sM) return { T: t, solar: false, kind: 'Total', sep, mag: (rho + sM - sep) / (2 * sM) };
  if (sep < rho + sM) return { T: t, solar: false, kind: 'Partial', sep, mag: (rho + sM - sep) / (2 * sM) };
  return { T: t, solar: false, kind: 'Penumbral', sep, mag: (rhoP + sM - sep) / (2 * sM) };
}

// Greenwich rotation angle of Earth (radians), from the Earth Rotation Angle formula
export function earthRotation(T) {
  const f = 0.779057273264 + 1.00273781191135448 * T;
  return (f - Math.floor(f)) * 2 * Math.PI;
}

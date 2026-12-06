// Today's countries, from Natural Earth (public domain) through the world-atlas TopoJSON: outlines to paint on the
// globe, and a way to find which country a latitude and longitude falls in. Borders change over history, so these are
// always modern countries; the time machine says so.

let loading = null;

function decode(topo) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => { // each arc is a run of steps from its first point
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
  const ring = (idx) => {
    const pts = [];
    for (const i of idx) {
      const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
      for (let k = pts.length ? 1 : 0; k < a.length; k++) pts.push(a[k]);
    }
    return pts;
  };
  return topo.objects.countries.geometries.map((g) => {
    const polys = (g.type === 'Polygon' ? [g.arcs] : g.arcs).map((p) => p.map(ring)); // polygon = outer ring + holes
    let w = 180, e = -180, s = 90, n = -90;
    const box = polys.map((p) => { // a box per polygon, to skip most of them quickly
      let pw = 180, pe = -180, ps = 90, pn = -90;
      for (const [lo, la] of p[0]) { if (lo < pw) pw = lo; if (lo > pe) pe = lo; if (la < ps) ps = la; if (la > pn) pn = la; }
      if (pw < w) w = pw; if (pe > e) e = pe; if (ps < s) s = ps; if (pn > n) n = pn;
      return [pw, ps, pe, pn];
    });
    return { name: g.properties.name, id: g.id, polys, box, bbox: [w, s, e, n] };
  });
}

const inRing = (ring, lon, lat) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

export async function loadCountries() {
  if (!loading) {
    loading = fetch('src/data/geo/countries-50m.json').then((r) => r.json()).then((topo) => {
      const list = decode(topo);
      const find = (lat, lon) => {
        for (const c of list) {
          if (lon < c.bbox[0] || lon > c.bbox[2] || lat < c.bbox[1] || lat > c.bbox[3]) continue;
          for (let p = 0; p < c.polys.length; p++) {
            const b = c.box[p];
            if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
            if (inRing(c.polys[p][0], lon, lat) && !c.polys[p].slice(1).some((h) => inRing(h, lon, lat))) return c;
          }
        }
        return null;
      };
      return { list, find, byName: new Map(list.map((c) => [c.name, c])) };
    });
  }
  return loading;
}

// paint the outlines (and, if given, one country filled) on an equirectangular canvas
export function paintCountries(canvas, countries, { fill = null, line = 'rgba(255,255,255,0.55)', width = 1.2, fillStyle = 'rgba(255,170,70,0.38)', edge = 'rgba(255,210,120,0.95)' } = {}) {
  const W = canvas.width, H = canvas.height, g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  const X = (lon) => ((lon + 180) / 360) * W, Y = (lat) => ((90 - lat) / 180) * H;
  const trace = (c) => {
    for (const poly of c.polys) for (const ring of poly) {
      ring.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la))));
      g.closePath();
    }
  };
  g.lineJoin = 'round';
  g.strokeStyle = line; g.lineWidth = width;
  g.beginPath(); countries.forEach(trace); g.stroke();
  if (fill) {
    g.fillStyle = fillStyle; g.beginPath(); trace(fill); g.fill('evenodd');
    g.strokeStyle = edge; g.lineWidth = width * 2.2; g.beginPath(); trace(fill); g.stroke();
  }
}

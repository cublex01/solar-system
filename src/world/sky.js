// Constellations, bright stars, and aligning the Milky Way to the real galactic plane.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const EPS = 23.4393 * DEG; // obliquity of the ecliptic

// Equatorial (RA in hours, Dec in degrees) -> scene coordinates (ecliptic plane = XZ, +Y = ecliptic north)
export function eqToScene(raH, decDeg, R = 1, out = new THREE.Vector3()) {
  const ra = raH * 15 * DEG, dec = decDeg * DEG;
  const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
  const ye = y * Math.cos(EPS) + z * Math.sin(EPS);
  const ze = -y * Math.sin(EPS) + z * Math.cos(EPS);
  return out.set(x, ze, -ye).multiplyScalar(R);
}

// Rotate the procedural Milky Way sphere so its band lies along the real galactic equator.
// The texture's band runs along latitude 0 with its bright core at longitude `coreLon` (radians).
export function alignMilkyWay(sky, coreLon = 1) {
  const C = new THREE.Vector3(-Math.cos(coreLon), 0, Math.sin(coreLon)); // sphere vertex at that longitude
  const Y = new THREE.Vector3(0, 1, 0);
  const ME = new THREE.Matrix4().makeBasis(C, Y, C.clone().cross(Y));
  const GNP = eqToScene(12.8573, 27.1283);
  const GC = eqToScene(17.7603, -28.9362);
  const f1 = GC.clone().sub(GNP.clone().multiplyScalar(GC.dot(GNP))).normalize();
  const MF = new THREE.Matrix4().makeBasis(f1, GNP, f1.clone().cross(GNP));
  const R = new THREE.Matrix4().multiplyMatrices(MF, ME.clone().transpose());
  sky.setRotationFromMatrix(R);
}

// name, [[starName, RA hours, Dec deg], ...], [[i, j], ...]
export const CONS = [
  ['Orion', [['Betelgeuse', 5.919, 7.407], ['Bellatrix', 5.419, 6.35], ['Mintaka', 5.533, -0.299], ['Alnilam', 5.603, -1.202], ['Alnitak', 5.679, -1.943], ['Saiph', 5.796, -9.67], ['Rigel', 5.242, -8.202], ['Meissa', 5.585, 9.934]],
    [[7, 0], [7, 1], [0, 4], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]]],
  ['Ursa Major', [['Dubhe', 11.062, 61.751], ['Merak', 11.031, 56.382], ['Phecda', 11.897, 53.695], ['Megrez', 12.257, 57.033], ['Alioth', 12.9, 55.96], ['Mizar', 13.399, 54.925], ['Alkaid', 13.792, 49.313]],
    [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]]],
  ['Ursa Minor', [['Polaris', 2.53, 89.264], ['Yildun', 17.537, 86.586], ['Epsilon', 16.766, 82.037], ['Zeta', 15.734, 77.795], ['Eta', 16.292, 75.755], ['Pherkad', 15.345, 71.834], ['Kochab', 14.845, 74.156]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]],
  ['Cassiopeia', [['Caph', 0.153, 59.15], ['Schedar', 0.675, 56.537], ['Gamma', 0.945, 60.717], ['Ruchbah', 1.43, 60.235], ['Segin', 1.907, 63.67]],
    [[0, 1], [1, 2], [2, 3], [3, 4]]],
  ['Crux', [['Acrux', 12.443, -63.099], ['Gacrux', 12.519, -57.113], ['Mimosa', 12.795, -59.689], ['Delta Crucis', 12.253, -58.749]],
    [[0, 1], [2, 3]]],
  ['Scorpius', [['Graffias', 16.091, -19.805], ['Dschubba', 16.005, -22.622], ['Pi', 15.981, -26.114], ['Sigma', 16.353, -25.593], ['Antares', 16.49, -26.432], ['Tau', 16.598, -28.216], ['Epsilon', 16.836, -34.293], ['Mu', 16.864, -38.047], ['Zeta', 16.909, -42.362], ['Eta', 17.203, -43.239], ['Sargas', 17.622, -42.998], ['Iota', 17.793, -40.127], ['Kappa', 17.708, -39.03], ['Shaula', 17.56, -37.104], ['Lesath', 17.513, -37.296]],
    [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14]]],
  ['Leo', [['Regulus', 10.139, 11.967], ['Eta Leonis', 10.122, 16.763], ['Algieba', 10.333, 19.842], ['Adhafera', 10.278, 23.417], ['Rasalas', 9.879, 26.007], ['Epsilon Leonis', 9.764, 23.774], ['Zosma', 11.235, 20.524], ['Chertan', 11.237, 15.43], ['Denebola', 11.818, 14.572]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 0], [6, 8], [7, 8]]],
  ['Cygnus', [['Deneb', 20.69, 45.28], ['Sadr', 20.37, 40.257], ['Albireo', 19.512, 27.96], ['Gienah', 20.77, 33.97], ['Delta Cygni', 19.75, 45.131]],
    [[0, 1], [1, 2], [4, 1], [1, 3]]],
  ['Lyra', [['Vega', 18.616, 38.784], ['Zeta Lyrae', 18.746, 37.605], ['Delta Lyrae', 18.908, 36.899], ['Sheliak', 18.835, 33.363], ['Sulafat', 18.982, 32.69]],
    [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]]],
  ['Aquila', [['Tarazed', 19.771, 10.613], ['Altair', 19.846, 8.868], ['Alshain', 19.922, 6.407]], [[0, 1], [1, 2]]],
  ['Taurus', [['Aldebaran', 4.599, 16.509], ['Gamma Tauri', 4.33, 15.628], ['Theta Tauri', 4.478, 15.871], ['Epsilon Tauri', 4.477, 19.18], ['Elnath', 5.438, 28.608], ['Zeta Tauri', 5.627, 21.143]],
    [[5, 0], [0, 2], [2, 1], [2, 3], [3, 4]]],
  ['Gemini', [['Castor', 7.577, 31.888], ['Pollux', 7.755, 28.026], ['Alhena', 6.629, 16.399], ['Mebsuta', 6.732, 25.131], ['Tejat', 6.383, 22.514], ['Wasat', 7.335, 21.982], ['Mekbuda', 7.069, 20.57]],
    [[0, 1], [0, 3], [3, 4], [1, 5], [5, 6], [6, 2]]],
  ['Canis Major', [['Sirius', 6.752, -16.716], ['Mirzam', 6.378, -17.956], ['Adhara', 6.977, -28.972], ['Wezen', 7.14, -26.393], ['Aludra', 7.402, -29.303], ['Furud', 6.339, -30.063]],
    [[1, 0], [0, 3], [3, 4], [3, 2], [2, 5]]],
  ['Pegasus', [['Markab', 23.079, 15.205], ['Scheat', 23.063, 28.083], ['Alpheratz', 0.14, 29.09], ['Algenib', 0.22, 15.184]],
    [[0, 1], [1, 2], [2, 3], [3, 0]]],
  ['Andromeda', [['Alpheratz', 0.14, 29.09], ['Mirach', 1.162, 35.62], ['Almach', 2.065, 42.33]], [[0, 1], [1, 2]]],
  ['Sagittarius', [['Kaus Australis', 18.403, -34.385], ['Kaus Media', 18.35, -29.83], ['Kaus Borealis', 18.466, -25.42], ['Alnasl', 18.097, -30.424], ['Ascella', 19.043, -29.88], ['Nunki', 18.921, -26.297], ['Phi Sagittarii', 18.761, -26.99], ['Tau Sagittarii', 19.116, -27.67]],
    [[3, 1], [1, 2], [2, 6], [6, 5], [5, 7], [7, 4], [4, 0], [0, 3], [1, 0], [6, 1]]],
  ['Aries', [['Hamal', 2.12, 23.462], ['Sheratan', 1.911, 20.808], ['Mesarthim', 1.892, 19.294]], [[0, 1], [1, 2]]],
  ['Centaurus', [['Rigil Kentaurus', 14.66, -60.834], ['Hadar', 14.064, -60.373]], [[0, 1]]],
];

export const BRIGHT = [
  ['Arcturus', 14.261, 19.182], ['Capella', 5.278, 45.998], ['Procyon', 7.655, 5.225], ['Spica', 13.42, -11.161],
  ['Fomalhaut', 22.961, -29.622], ['Canopus', 6.399, -52.696], ['Achernar', 1.629, -57.237], ['Alphard', 9.46, -8.659], ['Pleiades', 3.79, 24.105], ['Mira', 2.322, -2.977],
];

// Returns { group, items: [{ name, pos, el, kind }] }; labels are plain buttons added to `labelRoot`.
export function buildConstellations(parent, labelRoot) {
  const R = 3400;
  const group = new THREE.Group();
  group.visible = false;
  parent.add(group);
  const items = [];
  const linePts = [], dots = [];
  const mkLabel = (text, pos, cls) => {
    const el = document.createElement('div');
    el.className = 'conlabel ' + cls;
    el.textContent = text;
    labelRoot.appendChild(el);
    items.push({ name: text, pos, el });
  };
  for (const [name, stars, lines] of CONS) {
    const P = stars.map(([, ra, dec]) => eqToScene(ra, dec, R));
    for (const [i, j] of lines) linePts.push(P[i], P[j]);
    P.forEach((p) => dots.push(p));
    const c = P.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / P.length).normalize().multiplyScalar(R);
    mkLabel(name, c, 'con');
    // name the brightest star of the figure
    const named = stars.findIndex(([n]) => ['Betelgeuse', 'Dubhe', 'Polaris', 'Schedar', 'Acrux', 'Antares', 'Regulus', 'Deneb', 'Vega', 'Altair', 'Aldebaran', 'Castor', 'Sirius', 'Rigil Kentaurus'].includes(n));
    if (named >= 0) mkLabel(stars[named][0], P[named].clone(), 'star');
  }
  const bright = BRIGHT.map(([n, ra, dec]) => { const p = eqToScene(ra, dec, R); mkLabel(n, p, 'star'); return p; });

  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  group.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x7da2ff, transparent: true, opacity: 0.38, depthWrite: false })));
  const dotGeo = new THREE.BufferGeometry().setFromPoints(dots);
  group.add(new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false })));
  group.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(bright), new THREE.PointsMaterial({ color: 0xfff2d6, size: 3.8, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false })));
  group.traverse((o) => { o.frustumCulled = false; });
  return { group, items };
}

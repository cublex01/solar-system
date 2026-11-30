// A human body drawn as one smooth surface: rounded shapes along a skeleton, blended together and ray-marched.
// It has no skin colour at all: it gathers as dim dust and then becomes see-through light, with no colour, and a soft glow
// around it. It moves between poses without its limbs changing length, walks, and has a man's or a woman's build (long hair covers the woman's chest).
import * as THREE from 'three';
import { clamp, rng } from '../kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- poses ----------
// Directions are in the body's own space: +y towards the head, +z out of the chest, +x the left side.
const LEN = { low: 0.18, mid: 0.22, up: 0.2, neck: 0.2, upper: 0.3, fore: 0.27, hand: 0.09, thigh: 0.43, shin: 0.42, foot: 0.17 };
const turn = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const facing = turn(0, Math.PI / 2); // upright, looking towards +x (where the light is)
// a pose written as if lying on the back (head away, chest up), turned into the same upright frame as all the others
function onBack(pose) {
  const tip = ([x, y, z]) => [x, z, -y], out = { ...pose, root: facing };
  for (const key of ['spine', 'chest', 'neck', 'look']) out[key] = tip(pose[key]);
  for (const key of ['armL', 'armR', 'legL', 'legR']) out[key] = pose[key].map(tip);
  return out;
}

export const POSES = {
  lying: onBack({
    spine: [0, 1, 0], chest: [0, 1, 0], neck: [0, 1, 0.04], look: [0, 0, 1],
    armL: [[0.24, -1, 0], [0.1, -1, 0], [0.04, -1, 0]], armR: [[-0.24, -1, 0], [-0.1, -1, 0], [-0.04, -1, 0]],
    legL: [[0.05, -1, 0], [0.02, -1, 0], [0.18, -0.35, 0.92]], legR: [[-0.05, -1, 0], [-0.02, -1, 0], [-0.18, -0.35, 0.92]],
  }),
  // raised on one elbow, one knee up, the near hand reaching to the light (prop: the other hand holds him up)
  reach: onBack({
    prop: 1, spine: [0, 0.88, 0.47], chest: [0, 0.74, 0.67], neck: [0, 0.8, 0.6], look: [0, -0.5, 0.87],
    armL: [[0.34, -0.62, -0.71], [0.12, -0.55, -0.82], [0.06, -0.85, -0.52]], armR: [[-0.24, -0.3, 0.92], [-0.02, -0.66, 0.75], [0, -0.92, 0.39]],
    legL: [[0.1, -0.66, 0.74], [0.03, -0.72, -0.69], [0.14, -0.86, 0.48]], legR: [[-0.12, -0.99, 0.06], [-0.03, -1, -0.04], [-0.2, -0.62, 0.76]],
  }),
  // sitting on the ground, knees up, hands resting on them
  sit: {
    root: facing, spine: [0, 0.99, -0.1], chest: [0, 1, -0.02], neck: [0, 1, 0.08], look: [0, 0.04, 1],
    armL: [[0.2, -0.82, 0.54], [0.02, -0.46, 0.89], [0, -0.4, 0.92]], armR: [[-0.2, -0.82, 0.54], [-0.02, -0.46, 0.89], [0, -0.4, 0.92]],
    legL: [[0.12, 0.5, 0.86], [0.02, -0.76, 0.65], [0.1, -0.1, 0.99]], legR: [[-0.16, 0.42, 0.89], [-0.04, -0.7, 0.71], [-0.12, -0.1, 0.99]],
  },
  // leaning back on one arm, on the way down to sleep (or up from it)
  recline: {
    prop: 1, root: facing, spine: [0, 0.62, -0.78], chest: [0, 0.52, -0.85], neck: [0, 0.78, -0.62], look: [0, 0.4, 0.92],
    armL: [[0.34, -0.7, -0.63], [0.12, -0.82, -0.56], [0.06, -0.5, -0.86]], armR: [[-0.24, -0.5, 0.83], [-0.04, -0.34, 0.94], [0, -0.3, 0.95]],
    legL: [[0.08, 0.26, 0.96], [0.02, -0.34, 0.94], [0.16, 0.2, 0.97]], legR: [[-0.1, 0.16, 0.98], [-0.03, -0.22, 0.97], [-0.18, 0.25, 0.95]],
  },
  // a low crouch over flat feet
  crouch: {
    root: facing, spine: [0, 0.82, 0.57], chest: [0, 0.8, 0.6], neck: [0, 0.93, 0.37], look: [0, -0.08, 1],
    armL: [[0.24, -0.82, 0.52], [0.06, -0.74, 0.67], [0.02, -0.8, 0.6]], armR: [[-0.24, -0.82, 0.52], [-0.06, -0.74, 0.67], [-0.02, -0.8, 0.6]],
    legL: [[0.14, -0.14, 0.98], [0.01, -0.85, -0.53], [0.14, -0.2, 0.97]], legR: [[-0.14, -0.2, 0.97], [-0.01, -0.86, -0.51], [-0.14, -0.2, 0.97]],
  },
  // standing with open hands lifted towards heaven
  praise: {
    root: facing, spine: [0, 1, -0.02], chest: [0, 0.99, -0.11], neck: [0, 0.99, -0.13], look: [0, 0.62, 0.78],
    armL: [[0.78, -0.12, 0.34], [0.42, 0.74, 0.52], [0.28, 0.86, 0.43]], armR: [[-0.78, -0.12, 0.34], [-0.42, 0.74, 0.52], [-0.28, 0.86, 0.43]],
    legL: [[0.035, -1, 0], [0.005, -1, -0.02], [0.2, -0.3, 0.93]], legR: [[-0.035, -1, 0.02], [-0.005, -1, -0.03], [-0.2, -0.3, 0.93]],
  },
  stand: {
    root: facing, spine: [0, 1, 0.01], chest: [0, 1, -0.04], neck: [0, 0.99, 0.02], look: [0, 0.3, 0.95],
    armL: [[0.3, -0.95, -0.04], [0.2, -0.95, 0.22], [0.14, -0.94, 0.32]], armR: [[-0.3, -0.95, -0.04], [-0.2, -0.95, 0.22], [-0.14, -0.94, 0.32]],
    legL: [[0.035, -1, 0], [0.005, -1, -0.02], [0.2, -0.3, 0.93]], legR: [[-0.035, -1, 0.02], [-0.005, -1, -0.03], [-0.2, -0.3, 0.93]],
  },
  // standing, one hand held out to the person facing him (R) or her (L)
  offerR: {
    root: facing, spine: [0, 1, 0.03], chest: [0, 1, 0.02], neck: [0, 0.99, 0.08], look: [0, -0.04, 1],
    armL: [[0.26, -0.96, -0.02], [0.16, -0.96, 0.2], [0.1, -0.95, 0.3]], armR: [[-0.1, -0.66, 0.74], [0.04, -0.14, 0.99], [0.04, -0.06, 1]],
    legL: [[0.035, -1, 0], [0.005, -1, -0.02], [0.2, -0.3, 0.93]], legR: [[-0.035, -1, 0.02], [-0.005, -1, -0.03], [-0.2, -0.3, 0.93]],
  },
  offerL: {
    root: facing, spine: [0, 1, 0.03], chest: [0, 1, 0.02], neck: [0, 0.99, 0.08], look: [0, -0.02, 1],
    armL: [[0.1, -0.66, 0.74], [-0.04, -0.12, 0.99], [-0.04, -0.04, 1]], armR: [[-0.26, -0.96, -0.02], [-0.16, -0.96, 0.2], [-0.1, -0.95, 0.3]],
    legL: [[0.035, -1, 0], [0.005, -1, -0.02], [0.2, -0.3, 0.93]], legR: [[-0.035, -1, 0.02], [-0.005, -1, -0.03], [-0.2, -0.3, 0.93]],
  },
};

// one moment of an easy walk, facing +z before it is turned; phase goes round once for each pair of steps
export function walking(phase) {
  const side = (s) => {
    const ph = phase + (s > 0 ? 0 : Math.PI), hip = Math.sin(ph) * 0.4, knee = 0.06 + Math.pow((1 + Math.cos(ph)) / 2, 3) * 0.85, swing = -Math.sin(ph) * 0.34;
    const dir = (a, x) => [x, -Math.cos(a), Math.sin(a)];
    return { leg: [dir(hip, s * 0.025), dir(hip - knee, 0), [s * 0.1, -0.3 + Math.sin(hip - knee) * 0.35, 0.93]], arm: [dir(swing, s * 0.2), dir(swing + 0.28, s * 0.08), dir(swing + 0.36, s * 0.04)] };
  };
  const l = side(1), r = side(-1);
  const sway = Math.sin(phase) * 0.028;
  return { root: turn(0, 0), spine: [sway, 1, 0.05], chest: [-sway * 0.6, 1, 0.05], neck: [0, 1, 0.02], look: [0, 0, 1], armL: l.arm, armR: r.arm, legL: l.leg, legR: r.leg };
}

// a continuous movement through key poses: motion([[time, name], ...])(p). It passes through each pose without
// stopping, and eases in and out only where the same pose is held (or at the two ends).
export function motion(keys) {
  const F = keys.map(([t, name]) => ({ t, P: POSES[name] }));
  const still = (i) => i <= 0 || i >= F.length - 1 || F[i - 1].P === F[i].P || F[i + 1].P === F[i].P;
  return (p) => {
    let i = 0;
    while (i < F.length - 2 && p >= F[i + 1].t) i++;
    const a = F[i], b = F[i + 1], span = b.t - a.t, u = clamp((p - a.t) / span), u2 = u * u, u3 = u2 * u;
    const h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2];
    const value = (get) => {
      const slope = (j) => (still(j) ? 0 : (get(F[j + 1].P) - get(F[j - 1].P)) / (F[j + 1].t - F[j - 1].t));
      return h[0] * get(a.P) + h[1] * span * slope(i) + h[2] * get(b.P) + h[3] * span * slope(i + 1);
    };
    const vec = (pick) => [0, 1, 2].map((c) => value((P) => { const v = pick(P), len = Math.hypot(...v); return v[c] / len; }));
    const out = { root: facing, prop: clamp(value((P) => P.prop || 0)) };
    for (const key of ['spine', 'chest', 'neck', 'look']) out[key] = vec((P) => P[key]);
    for (const key of ['armL', 'armR', 'legL', 'legR']) out[key] = [0, 1, 2].map((n) => vec((P) => P[key][n]));
    return out;
  };
}

const mixDir = (a, b, k) => V(...a).normalize().lerp(V(...b).normalize(), k).normalize();

// joint positions for a blend of two poses
function skeleton(A, B, k, female) {
  const d = (key, i) => (i === undefined ? mixDir(A[key], B[key], k) : mixDir(A[key][i], B[key][i], k));
  const J = { root: A.root.clone().slerp(B.root, k) };
  const spine = d('spine'), chestD = d('chest'), neckD = d('neck');
  J.look = d('look');
  J.pelvis = V(0, 0, 0);
  J.waist = J.pelvis.clone().addScaledVector(spine, LEN.low);
  J.chest = J.waist.clone().addScaledVector(chestD, LEN.mid);
  J.neck = J.chest.clone().addScaledVector(chestD, LEN.up);
  J.head = J.neck.clone().addScaledVector(neckD, LEN.neck);
  // the head's own axes: up along the neck, front towards where it looks
  J.hu = neckD.clone().addScaledVector(J.look, -neckD.dot(J.look)).normalize();
  J.hf = J.look.clone();
  J.hr = V(0, 0, 0).crossVectors(J.hu, J.hf).normalize();
  const side = V(1, 0, 0), front = V(0, 0, 0).crossVectors(side, chestD).normalize();
  Object.assign(J, { side, front, spineDir: spine, chestDir: chestD });
  for (const [s, name] of [[1, 'L'], [-1, 'R']]) {
    const sh = J.neck.clone().addScaledVector(chestD, -0.07).addScaledVector(side, s * (female ? 0.152 : 0.18));
    const el = sh.clone().addScaledVector(d('arm' + name, 0), LEN.upper), wr = el.clone().addScaledVector(d('arm' + name, 1), LEN.fore);
    const handD = d('arm' + name, 2);
    J['arm' + name] = { sh, el, wr, palm: wr.clone().addScaledVector(handD, LEN.hand), handD };
    const hip = V(s * (female ? 0.1 : 0.095), -0.03, 0), kn = hip.clone().addScaledVector(d('leg' + name, 0), LEN.thigh), an = kn.clone().addScaledVector(d('leg' + name, 1), LEN.shin);
    J['leg' + name] = { hip, kn, an, toe: an.clone().addScaledVector(d('leg' + name, 2), LEN.foot), footD: d('leg' + name, 2) };
  }
  return J;
}

// bend the left arm so that its hand rests on the ground behind the shoulder (weight 0..1 blends from the pose)
function propArm(J, at, ground, weight) {
  const A = J.armL, inv = J.root.clone().invert(), toWorld = (p) => p.clone().applyQuaternion(J.root).add(at), toBody = (p) => p.sub(at).applyQuaternion(inv);
  const sh = toWorld(A.sh), goal = V(sh.x - 0.2, ground + 0.03, sh.z - 0.2);
  // the arm never quite locks straight: easing towards full stretch keeps the elbow from twitching
  const dir = goal.clone().sub(sh), most = (LEN.upper + LEN.fore) * 0.955, from = most * 0.82, far = dir.length();
  const d = far < from ? far : from + (most - from) * Math.tanh((far - from) / (most - from));
  dir.normalize();
  const x = (LEN.upper ** 2 - LEN.fore ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, LEN.upper ** 2 - x * x));
  const bend = V(-0.8, 0.1, -0.6); bend.addScaledVector(dir, -bend.dot(dir)).normalize();
  const el = toBody(sh.clone().addScaledVector(dir, x).addScaledVector(bend, h)), wr = toBody(sh.clone().addScaledVector(dir, d));
  const hand = V(-0.75, -0.05, -0.66).normalize().applyQuaternion(inv);
  A.el.lerp(el, weight); A.wr.lerp(wr, weight); A.handD.lerp(hand, weight).normalize(); A.palm.copy(A.wr).addScaledVector(A.handD, LEN.hand);
}

// every rounded shape of the body: [group, start, end, startRadius, endRadius, blend]
function shapes(J, female) {
  const out = [];
  const add = (g, a, b, r1, r2, blend) => out.push([g, a, b, r1, r2, blend]);
  const at = (p, ...steps) => steps.reduce((q, [v, s]) => q.addScaledVector(v, s), p.clone());
  const { side, front, chestDir: cd, spineDir: sd } = J;
  const f = female, slim = f ? 0.84 : 1;
  // 0 torso and neck: [half width, radius] at the hips, waist, ribs and shoulders
  const [hips, waist, ribs, top] = f ? [[0.072, 0.105], [0.036, 0.072], [0.056, 0.095], [0.092, 0.062]] : [[0.06, 0.104], [0.05, 0.084], [0.075, 0.115], [0.11, 0.072]];
  for (const s of [1, -1]) {
    add(0, at(J.pelvis, [side, s * hips[0]]), at(J.waist, [side, s * waist[0]]), hips[1], waist[1], 0.07);
    add(0, at(J.waist, [side, s * waist[0]]), at(J.chest, [side, s * ribs[0]], [front, 0.005]), waist[1], ribs[1], 0.07);
    add(0, at(J.chest, [side, s * ribs[0]]), at(J.neck, [cd, -0.07], [side, s * top[0]]), ribs[1] - 0.001, top[1], 0.06);
    if (f) add(0, at(J.chest, [cd, 0.05], [front, 0.055], [side, s * 0.045]), at(J.chest, [cd, 0.035], [front, 0.072], [side, s * 0.052]), 0.052, 0.04, 0.05);
    else add(0, at(J.chest, [cd, 0.07], [front, 0.052], [side, s * 0.02]), at(J.chest, [cd, 0.09], [front, 0.04], [side, s * 0.12]), 0.05, 0.038, 0.07); // chest muscle
    add(0, at(J.pelvis, [side, s * 0.068], [front, -0.048], [sd, -0.05]), at(J.pelvis, [side, s * 0.075], [front, -0.04], [sd, -0.02]), f ? 0.09 : 0.082, f ? 0.084 : 0.078, 0.045);
    add(0, at(J.neck, [cd, 0.045], [front, -0.012]), at(J.neck, [cd, -0.055], [side, s * (f ? 0.122 : 0.15)], [front, -0.008]), 0.045 * slim, 0.04 * slim, 0.05); // shoulder slope
  }
  add(0, at(J.neck, [cd, -0.025], [front, 0.012]), at(J.chest, [cd, 0.08], [front, 0.028]), 0.05, 0.074, 0.075); // breastbone
  add(0, J.neck.clone(), at(J.head, [J.hu, -0.07], [J.hf, -0.01]), f ? 0.047 : 0.058, f ? 0.042 : 0.05, 0.03);
  // 1 head
  const h = (u, fw, r = 0) => at(J.head, [J.hu, u], [J.hf, fw], [J.hr, r]);
  add(1, h(0.012, -0.012), h(0.03, 0.004), f ? 0.095 : 0.1, f ? 0.09 : 0.094, 0.03);      // skull
  add(1, h(-0.025, 0.028), h(-0.075, 0.046), f ? 0.062 : 0.07, f ? 0.026 : 0.032, 0.03); // jaw and chin
  add(1, h(0.004, 0.084), h(-0.027, f ? 0.101 : 0.108), 0.009, f ? 0.012 : 0.015, 0.014); // nose
  add(1, h(0.028, 0.073, 0.043), h(0.03, 0.079, -0.043), f ? 0.014 : 0.019, f ? 0.014 : 0.019, 0.018); // brow
  add(1, h(-0.05, 0.074, 0.017), h(-0.05, 0.074, -0.017), f ? 0.01 : 0.009, f ? 0.01 : 0.009, 0.012); // lips
  for (const s of [1, -1]) { add(1, h(0.006, -0.006, s * 0.093), h(-0.024, -0.004, s * 0.091), 0.018, 0.013, 0.008); add(1, h(-0.022, 0.058, s * 0.045), h(-0.02, 0.055, s * 0.048), 0.025, 0.025, 0.025); }
  // 2,3 arms
  for (const [g, A] of [[2, J.armL], [3, J.armR]]) {
    const lerpP = (a, b, k) => a.clone().lerp(b, k), arm = (a, b, r1, r2, blend) => add(g, a, b, r1 * slim, r2 * slim, blend);
    arm(A.sh.clone(), lerpP(A.sh, A.el, 0.32), 0.066, 0.047, 0.035);
    arm(lerpP(A.sh, A.el, 0.25), lerpP(A.sh, A.el, 0.68), 0.049, 0.045, 0.028);
    arm(lerpP(A.sh, A.el, 0.62), A.el.clone(), 0.043, 0.036, 0.025);
    arm(A.el.clone(), lerpP(A.el, A.wr, 0.32), 0.037, 0.043, 0.022);
    arm(lerpP(A.el, A.wr, 0.32), A.wr.clone(), 0.042, 0.024, 0.018);
    const hs = V(0, 0, 0).crossVectors(A.handD, front).normalize();
    if (hs.lengthSq() < 0.2) hs.copy(side);
    for (const s of [1, -1]) arm(at(A.wr, [hs, s * 0.012]), at(A.palm, [hs, s * 0.022]), 0.022, 0.019, 0.014);
    [-0.03, -0.01, 0.01, 0.03].forEach((o, i) => { const len = [0.062, 0.078, 0.08, 0.066][i]; arm(at(A.palm, [hs, o * slim]), at(A.palm, [hs, o * 1.2 * slim], [A.handD, len]), 0.0115, 0.0085, 0.006); });
    arm(at(A.wr, [A.handD, 0.025], [hs, 0.03]), at(A.wr, [A.handD, 0.082], [hs, 0.062]), 0.017, 0.01, 0.012);
  }
  // 4,5 legs
  for (const [g, L] of [[4, J.legL], [5, J.legR]]) {
    const lerpP = (a, b, k) => a.clone().lerp(b, k), leg = (a, b, r1, r2, blend) => add(g, a, b, r1 * (f ? 0.9 : 1), r2 * (f ? 0.88 : 1), blend);
    add(g, L.hip.clone(), L.kn.clone(), f ? 0.096 : 0.09, f ? 0.045 : 0.05, 0.045);
    add(g, lerpP(L.hip, L.kn, 0.1), lerpP(L.hip, L.kn, 0.55), f ? 0.095 : 0.09, f ? 0.066 : 0.07, 0.04);
    leg(L.kn.clone(), lerpP(L.kn, L.an, 0.06), 0.051, 0.048, 0.03);
    leg(at(lerpP(L.kn, L.an, 0.16), [front, -0.016]), at(lerpP(L.kn, L.an, 0.38), [front, -0.016]), 0.052, 0.047, 0.035); // calf
    leg(L.kn.clone(), L.an.clone(), 0.047, 0.027, 0.03);
    leg(L.an.clone(), L.toe.clone(), 0.038, 0.026, 0.025);
    leg(at(L.an, [L.footD, -0.02]), at(L.an, [L.footD, 0.035]), 0.034, 0.034, 0.02);
  }
  // 6 her long hair: two locks falling in front over her chest and a wider fall down her back
  if (f) for (const s of [1, -1]) {
    const p = [h(0.06, -0.015, s * 0.07), h(-0.055, -0.012, s * 0.094), at(J.neck, [side, s * 0.088], [front, 0.04]), at(J.chest, [front, 0.098], [side, s * 0.066], [cd, 0.02]), at(J.waist, [front, 0.072], [side, s * 0.056])];
    [[0.044, 0.044], [0.044, 0.042], [0.042, 0.038], [0.038, 0.01]].forEach(([r1, r2], i) => add(6, p[i], p[i + 1], r1, r2, 0.028));
    const q = [h(0.025, -0.062, s * 0.03), at(J.neck, [front, -0.062], [side, s * 0.05]), at(J.chest, [front, -0.096], [side, s * 0.052]), at(J.waist, [front, -0.07], [side, s * 0.04])];
    [[0.07, 0.064], [0.064, 0.055], [0.055, 0.018]].forEach(([r1, r2], i) => add(6, q[i], q[i + 1], r1, r2, 0.04));
  }
  return out;
}

const N = 76, GROUPS = 7;
const FRAG = `precision highp float;
uniform vec4 uA[${N}], uB[${N}], uS[${N / 4}]; uniform float uFem; uniform int uFirst[${GROUPS}], uCount[${GROUPS}]; uniform vec4 uBound[${GROUPS}];
uniform mat4 uMVP; uniform vec3 uCamL,uMin,uMax,uKey,uBack,uUp,uHead,uHU,uHF,uHR; uniform float uForm,uLife,uTime;
// loop limits the graphics driver cannot see in advance: otherwise it copies the whole body into every pass of a loop
// and takes seconds to prepare the first time
uniform int uSteps,uProbes,uGroups;
varying vec3 vL;
// a rounded cone between two balls: smooth right round both ends (a simpler shape left creases on the chest and chin)
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba=b-a; float l2=dot(ba,ba), rr=r1-r2, a2=l2-rr*rr, il2=1./l2; vec3 pa=p-a; float y=dot(pa,ba), z=y-l2; vec3 q=pa*l2-ba*y;
  float x2=dot(q,q), y2=y*y*l2, z2=z*z*l2, k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
// how far life has spread: 1 = living light, 0 = gathered dust; it starts at the head
float living(vec3 p){ return smoothstep(0.,.16,uLife*2.3-length(p-uHead)); }
float hairD(vec3 p){
  vec3 q=p-uHead; float u=dot(q,uHU), f=dot(q,uHF), r=dot(q,uHR);
  float d=length(vec3(r*.97,(u-.022)*1.0,f+.016))-.113;
  d=max(d,(f*.85-u*.55)-.045);                               // keep the face clear
  d=max(d,mix(.012,-.012,uFem)-(u+.7*max(0.,-f)));           // nothing below the hairline
  return d+(vn(q*90.)-.5)*.006;
}
// distance to her long locks
float locks(vec3 p){
  float d=1e3;
  for(int i=uFirst[6];i<uFirst[6]+uCount[6];i++) d=min(d,cone(p,uA[i].xyz,uB[i].xyz,uA[i].w,uB[i].w));
  return d;
}
float map(vec3 p){
  float d=1e3;
  for(int g=0;g<uGroups;g++){
    float bound=length(p-uBound[g].xyz)-uBound[g].w;
    if(bound>.12){ d=min(d,bound); continue; }                 // far from this part of the body
    float part=1e3;
    for(int i=uFirst[g];i<uFirst[g]+uCount[g];i++){
      float c=cone(p,uA[i].xyz,uB[i].xyz,uA[i].w,uB[i].w);
      part= part>900. ? c : smin(part,c,uS[i/4][i%4]);
    }
    if(g==6) part+=(vn(p*vec3(70.,22.,70.))-.5)*.008;             // locks, not smooth tubes
    d= d>900. ? part : smin(d,part,g==0?.01:(g==1?.012:(g==6?.008:.04)));
  }
  float lv=living(uHead+uHU*.06);
  if(lv>0.) d=smin(d,mix(d+.05,hairD(p),lv),.006);
  return d;
}
void main(){
  if(uForm<=.001) discard;                                     // not formed yet
  vec3 ro=uCamL, rd=normalize(vL-uCamL);
  vec3 inv=1./rd, t0=(uMin-ro)*inv, t1=(uMax-ro)*inv, lo=min(t0,t1), hi=max(t0,t1);
  float t=max(max(max(lo.x,lo.y),lo.z),0.), end=min(min(hi.x,hi.y),hi.z), d=1.;
  vec3 p; bool hit=false;
  float near=1e3, tNear=t;
  for(int i=0;i<uSteps;i++){ p=ro+rd*t; d=map(p); if(d<.0012){ hit=true; break; } if(d<near){ near=d; tNear=t; } t+=d*.86; if(t>end) break; }
  if(!hit){                                                    // just beside the body: its glow
    float g=exp(-near*48.)*.5*uForm*(.2+.8*uLife)*(.92+.08*sin(uTime*2.1));
    if(g<.012) discard;
    vec4 c0=uMVP*vec4(ro+rd*tNear,1.);
    gl_FragDepth=c0.z/c0.w*.5+.5;
    gl_FragColor=vec4(1.1,1.1,1.1,g);
    return;
  }
  // the body appears out of the dust grain by grain
  float grain=vn(p*17.)*.6+vn(p*55.)*.4;
  float shown=uForm*1.25-grain;
  if(shown<0.) discard;
  float life=living(p), dim=1.-life;
  // eight more samples in one loop: four for the direction of the surface, then four for the soft shade in the folds
  vec3 n=vec3(0.), probe[4]; probe[0]=vec3(1.,-1.,-1.); probe[1]=vec3(-1.,-1.,1.); probe[2]=vec3(-1.,1.,-1.); probe[3]=vec3(1.,1.,1.);
  float ao=0., weight=1.;
  for(int k=0;k<uProbes;k++){
    if(k==4) n=normalize(n);
    float h=.016*float(k-3);
    float v=map(k<4 ? p+probe[k]*.0022 : p+n*h);
    if(k<4) n+=probe[k]*v; else { ao+=(h-v)*weight; weight*=.65; }
  }
  ao=clamp(1.-ao*9.,.25,1.);
  // before the breath the surface is grainy; once alive it is smooth
  float b1=vn(p*34.), b2=vn(p*95.);
  vec3 bump=vec3(vn(p*34.+11.)-b1, vn(p*34.+23.)-b1, vn(p*34.+37.)-b1)*.7*dim+vec3(vn(p*150.+3.)-.5, vn(p*150.+7.)-.5, vn(p*150.+13.)-.5)*.1*dim;
  n=normalize(n+bump);
  // a gentle face and hair, drawn only as darker and brighter light
  vec3 q=p-uHead; float u=dot(q,uHU), f=dot(q,uHF), r=dot(q,uHR), face=step(.04,f)*step(length(q),.17), ar=abs(r);
  float lid=smoothstep(.0045,.0015,abs(u-.004+(ar-.034)*(ar-.034)*3.))*smoothstep(.018,.01,abs(ar-.034));
  float socket=smoothstep(.026,.004,length(vec2(ar-.034,(u-.004)*1.5)));
  float brow=smoothstep(.0065,.002,abs(u-.027+(ar-.036)*(ar-.036)*5.))*smoothstep(.028,.017,abs(ar-.037));
  float mouth=smoothstep(.0028,.0008,abs(u+.052))*smoothstep(.026,.014,ar);
  float hair=life*step(min(hairD(p),locks(p)),.006);
  float features=face*(1.-hair)*(socket*.16+lid*.45+brow*mix(.32,.22,uFem)+mouth*.42);
  float strand=vn(vec3(r*200.,u*mix(60.,26.,uFem),f*mix(60.,200.,uFem)));
  vec3 V=-rd; float nk=dot(n,uKey), nv=max(dot(n,V),0.);
  float diff=clamp((nk+.45)/1.45,0.,1.), edge=pow(1.-nv,2.2);
  // living light with no colour of its own: it is always brighter than what is behind it, and the shape is told by how
  // much shows through, clear in the middle and bright along the edges
  float flow=vn(p*9.+vec3(0.,-uTime*.9,uTime*.4))*.65+vn(p*23.+vec3(uTime*.6,-uTime*1.4,0.))*.35;
  float rim=pow(1.-nv,2.4), gleam=pow(max(dot(n,normalize(uKey+V)),0.),24.);
  float speck=smoothstep(.9,.99,vn(p*70.+vec3(0.,-uTime*1.6,0.)));
  vec3 glowC=vec3(.74+diff*(.1+.2*ao)+rim*.7);        // too bright in the middle and the bloom fills it in
  glowC*=1.-features*.78;
  float clear=(.17+.27*diff*(.3+.7*ao))*(.9+flow*.2)+rim*.66+gleam*.14+speck*.16;
  clear*=1.-features*.5;
  clear+=features*.55+hair*(.06+strand*.26);                      // the face and the locks stay readable
  clear=clamp(clear,0.,.97);
  // gathered dust: dim and grainy, with bright specks
  vec3 dustC=mix(vec3(.05),vec3(.24),diff*ao)*(.7+b1*.65)+vec3(1.)*(smoothstep(.78,.97,vn(p*120.+vec3(uTime*.7)))*.8+edge*.3);
  vec3 c=mix(dustC,glowC,life);
  // the wave of life, and the bright edge where the body is still gathering
  float wave=uLife*2.3-length(p-uHead);
  c+=vec3(1.)*exp(-wave*wave*110.)*smoothstep(.04,.24,uLife)*step(uLife,.995)*.75; // not while it is still only on the face
  c+=vec3(1.)*smoothstep(.09,0.,shown)*step(uForm,.995)*.9;
  vec4 clip=uMVP*vec4(p,1.);
  gl_FragDepth=clip.z/clip.w*.5+.5;
  gl_FragColor=vec4(c,mix(.9,clear,life));                   // see-through once it lives
}`;

export function humanBody({ female = false } = {}) {
  const U = {
    uFem: { value: female ? 1 : 0 },
    uA: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uS: { value: Array.from({ length: N / 4 }, () => new THREE.Vector4()) }, uFirst: { value: new Array(GROUPS).fill(0) }, uCount: { value: new Array(GROUPS).fill(0) },
    uBound: { value: Array.from({ length: GROUPS }, () => new THREE.Vector4()) },
    uMVP: { value: new THREE.Matrix4() }, uCamL: { value: V(0, 0, 3) }, uMin: { value: V(-1, -1, -1) }, uMax: { value: V(1, 1, 1) },
    uKey: { value: V(0, 1, 0) }, uBack: { value: V(0, 0, -1) }, uUp: { value: V(0, 1, 0) },
    uHead: { value: V(0, 0, 0) }, uHU: { value: V(0, 1, 0) }, uHF: { value: V(0, 0, 1) }, uHR: { value: V(1, 0, 0) },
    uForm: { value: 0 }, uLife: { value: 0 }, uTime: { value: 0 }, uSteps: { value: 90 }, uProbes: { value: 8 }, uGroups: { value: GROUPS },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, fog: false, transparent: true, depthWrite: false,
    vertexShader: 'uniform vec3 uMin,uMax; varying vec3 vL; void main(){ vL=mix(uMin,uMax,position+.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(vL,1.); }',
    fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  mesh.frustumCulled = false;
  const size = female ? 0.95 : 1;
  mesh.scale.setScalar(size);
  // light directions in world space
  const key = V(0.45, 0.62, 0.65).normalize(), back = V(0.3, 0.12, -1).normalize(), inv = new THREE.Quaternion();
  mesh.onBeforeRender = (ren, scene, camera) => {
    mesh.updateMatrixWorld();
    U.uMVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    U.uCamL.value.copy(camera.position); mesh.worldToLocal(U.uCamL.value);
  };
  let J = null, list = [];
  // shape the body between poses a and b (names or pose objects); (x, ground, z) is where the pelvis stands, yaw turns it
  function pose(a, b, k, x, ground, z, yaw = 0) {
    const A = POSES[a] || a, B = POSES[b] || b;
    J = skeleton(A, B, clamp(k), female);
    if (yaw) J.root.premultiply(turn(0, yaw));
    list = shapes(J, female);
    mesh.quaternion.copy(J.root);
    // rest the body on the ground: a soft minimum of the lowest point of the torso, head and each leg, so the height
    // never jerks when the weight passes from the feet to the seat
    const q = V(0, 0, 0), lows = [Infinity, Infinity, Infinity, Infinity], part = { 0: 0, 1: 1, 4: 2, 5: 3 };
    for (const [g, p1, p2, r1, r2] of list) { const n = part[g]; if (n !== undefined) lows[n] = Math.min(lows[n], q.copy(p1).applyQuaternion(J.root).y - r1, q.copy(p2).applyQuaternion(J.root).y - r2); }
    const floor = Math.min(...lows), low = floor - Math.log(lows.reduce((s, v) => s + Math.exp(-(v - floor) * 70), 0)) / 70;
    mesh.position.set(x, ground - (low + 0.008) * size, z);
    const prop = (A.prop || 0) * (1 - clamp(k)) + (B.prop || 0) * clamp(k);
    if (prop > 0) { propArm(J, mesh.position, ground, prop); list = shapes(J, female); }
    const min = U.uMin.value.set(9, 9, 9), max = U.uMax.value.set(-9, -9, -9);
    const boxes = Array.from({ length: GROUPS }, () => new THREE.Box3());
    let i = 0;
    for (let g = 0; g < GROUPS; g++) {
      U.uFirst.value[g] = i;
      for (const [gg, p1, p2, r1, r2, blend] of list) {
        if (gg !== g) continue;
        U.uA.value[i].set(p1.x, p1.y, p1.z, r1); U.uB.value[i].set(p2.x, p2.y, p2.z, r2); U.uS.value[i >> 2].setComponent(i & 3, blend); i++;
        for (const [p, r] of [[p1, r1], [p2, r2]]) { boxes[g].expandByPoint(q.copy(p).addScalar(r + 0.02)); boxes[g].expandByPoint(q.copy(p).addScalar(-r - 0.02)); }
      }
      U.uCount.value[g] = i - U.uFirst.value[g];
    }
    boxes.forEach((box, g) => {
      if (box.isEmpty()) { U.uBound.value[g].set(99, 99, 99, 0); return; } // a part this body does not have
      if (g === 1) box.expandByScalar(0.03); // room for the hair
      const c = box.getCenter(V(0, 0, 0)); let rad = 0;
      for (const [gg, p1, p2, r1, r2] of list) if (gg === g) rad = Math.max(rad, p1.distanceTo(c) + r1, p2.distanceTo(c) + r2);
      U.uBound.value[g].set(c.x, c.y, c.z, rad + (g === 1 ? 0.05 : 0.02));
      min.min(box.min); max.max(box.max);
    });
    min.addScalar(-0.09); max.addScalar(0.09); // room for the glow around the body
    U.uHead.value.copy(J.head); U.uHU.value.copy(J.hu); U.uHF.value.copy(J.hf); U.uHR.value.copy(J.hr);
    inv.copy(J.root).invert();
    U.uKey.value.copy(key).applyQuaternion(inv); U.uBack.value.copy(back).applyQuaternion(inv); U.uUp.value.set(0, 1, 0).applyQuaternion(inv);
    mesh.updateMatrixWorld();
  }
  const world = (p) => p.clone().multiplyScalar(size).applyQuaternion(mesh.quaternion).add(mesh.position);
  // n random points on the surface of the current pose, in world space (where the dust has to arrive)
  function surface(n, seed = 1) {
    const r = rng(seed), weights = list.map(([, a, b, r1, r2]) => (a.distanceTo(b) + (r1 + r2) * 0.6) * (r1 + r2)), total = weights.reduce((s, w) => s + w, 0);
    return Array.from({ length: n }, () => {
      let pick = r() * total, i = 0;
      while (i < list.length - 1 && pick > weights[i]) pick -= weights[i++];
      const [, a, b, r1, r2] = list[i], k = r(), dir = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      return world(a.clone().lerp(b, k).addScaledVector(dir, r1 + (r2 - r1) * k));
    });
  }
  return {
    mesh, u: U, pose, surface,
    point: (name) => world(name === 'head' ? J.head : name === 'chest' ? J.chest : name === 'nose' ? J.head.clone().addScaledVector(J.hf, 0.115).addScaledVector(J.hu, -0.025)
      : name === 'finger' ? J.armR.palm.clone().addScaledVector(J.armR.handD, 0.085) : J.pelvis), // anything else: the hips
    joints: () => [J.pelvis, J.chest, J.head, J.legL.kn, J.legR.kn, J.legL.an, J.legR.an, J.armL.el, J.armR.el].map(world),
  };
}

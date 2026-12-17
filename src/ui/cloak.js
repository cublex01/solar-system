// Clothes that move on the other characters. Loose cloth ripples and is dragged about by a wormhole and ruffles when you
// run; a cloak does more: pinned at the shoulders and free at the hem, it sways, lifts behind you and streams. It is all
// bent on the graphics card, after the bones have moved the body.
import * as THREE from 'three';

const PIN = 1.42, HEM = 0.5;   // a cloak's heights on the body, in metres: held above PIN, fully loose at HEM

// meshes: what the character wears; give(bone): how much that bone's skin may move, 0 to 1; kind(bone): 'head', 'arm' or
// 'body'; cape: the cloak's mesh, if any; hangs: parts that swing free (a skirt, a jacket's hem, long hair), each with the
// heights it runs between, how much it moves, and for hair how far back on the head it starts
export function createCloth(meshes, holder, give, kind, cape, amount = 1, hangs = []) {
  const u = {
    uToBody: { value: new THREE.Matrix4() }, uFromBody: { value: new THREE.Matrix4() },
    uBend: { value: new THREE.Vector4() },   // lift behind, swing to the side, drag forward, flutter
    uWind: { value: new THREE.Vector4() },   // which way it pulls (in the body's own space), and how hard it ruffles
    uDrag: { value: 0 }, uPhase: { value: 0 }, uLoose: { value: new THREE.Vector4() },   // flare out, stream, sway, lift
  };
  holder.updateMatrixWorld(true);
  const patched = new Set(), v = new THREE.Vector3();
  for (const mesh of meshes) {
    const at = mesh.geometry.attributes.position, data = new Float32Array(at.count * 3);
    const toHolder = holder.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const idx = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
    const per = mesh.isSkinnedMesh && idx && sw ? mesh.skeleton.bones.map(give) : null;
    const kinds = per ? mesh.skeleton.bones.map(kind) : null;
    if (mesh === cape) {
      for (let i = 0; i < at.count; i++) {
        mesh.getVertexPosition(i, v); v.applyMatrix4(toHolder);
        data[i * 3] = THREE.MathUtils.clamp((PIN - v.y) / (PIN - HEM), 0, 1);
        data[i * 3 + 1] = THREE.MathUtils.clamp(v.x / 0.33, -1, 1);
      }
    } else if (per) {
      for (let i = 0; i < at.count; i++) {
        let sum = 0, head = 0, arm = 0;
        for (let c = 0; c < 4; c++) {
          const w = sw.getComponent(i, c), b = idx.getComponent(i, c);
          sum += w * (per[b] || 0);
          if (kinds[b] === 'head') head += w; else if (kinds[b] === 'arm') arm += w;
        }
        data[i * 3] = Math.min(1, sum);
        if (!hangs.length) continue;
        mesh.getVertexPosition(i, v); v.applyMatrix4(toHolder);
        for (const h of hangs) {
          if (v.y > h.top || v.y < h.bottom - 0.06) continue;
          const share = h.hair ? THREE.MathUtils.smoothstep(h.back - v.z, 0, 0.05) * (1 - arm) : (1 - head) * (1 - arm);
          const down = (h.top - v.y) / (h.top - h.bottom);
          data[i * 3 + 2] = Math.max(data[i * 3 + 2], h.much * share * Math.pow(Math.min(1, down), 1.4));
        }
      }
    }
    mesh.geometry.setAttribute('aCloth', new THREE.BufferAttribute(data, 3));
    const m = mesh.material; if (patched.has(m)) continue; patched.add(m);
    const before = m.onBeforeCompile, isCape = mesh === cape;
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r);
      Object.assign(sh.uniforms, u);
      const move = isCape ? `
        float w = aCloth.x, side = aCloth.y, loose = pow(w, 1.3);
        p -= vec3(0.0, ${PIN.toFixed(2)}, -0.1);
        float wave = sin(uPhase - w * 5.5 + side * 2.4) + 0.45 * sin(uPhase * 1.63 - w * 9.0 + side * 5.0);
        float a = uBend.x * loose + uBend.w * w * wave * 0.55;
        p.yz = vec2(p.y * cos(a) - p.z * sin(a), p.z * cos(a) + p.y * sin(a));
        float b = uBend.y * loose;
        p.xy = vec2(p.x * cos(b) - p.y * sin(b), p.y * cos(b) + p.x * sin(b));
        float edge = side * side;
        p.z += uBend.z * w * (0.06 + 0.42 * edge) * (1.0 + 0.3 * wave);
        p.x += uBend.z * w * side * 0.16 * (1.0 + 0.4 * wave);
        p.z -= uBend.w * w * 0.07 * (0.6 + 0.6 * sin(uPhase * 1.31 - w * 7.0 + side * 6.5));
        p += vec3(0.0, ${PIN.toFixed(2)}, -0.1);` : `
        float w = aCloth.x;
        vec2 out2 = p.xz / max(length(p.xz), 0.04);
        float ripple = sin(p.y * 34.0 + atan(out2.y, out2.x) * 3.0 - uPhase * 1.5) + 0.5 * sin(p.y * 61.0 - uPhase * 2.3 + p.x * 20.0);
        p.xz += out2 * ripple * w * uWind.w;
        float facing = max(0.0, dot(vec3(out2.x, 0.0, out2.y), uWind.xyz) + 0.3);
        p += uWind.xyz * w * uDrag * facing * (1.0 + 0.45 * sin(uPhase + p.y * 22.0 + p.x * 9.0));
        float h = aCloth.z, beat = sin(uPhase * 0.9 - h * 3.0 + atan(out2.y, out2.x) * 2.0);
        p.xz += out2 * h * uLoose.x * (0.75 + 0.45 * beat);
        p += uWind.xyz * h * uLoose.y * (1.0 + 0.35 * beat);
        p.xz += vec2(sin(uPhase * 0.7), cos(uPhase * 0.53)) * h * uLoose.z;
        p.y += h * uLoose.w * (0.7 + 0.3 * beat);`;
      sh.vertexShader = 'attribute vec3 aCloth;\nuniform mat4 uToBody, uFromBody;\nuniform vec4 uBend, uWind, uLoose; uniform float uDrag, uPhase;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
      if (aCloth.x + aCloth.z > 0.001) {
        vec3 p = (uToBody * modelMatrix * vec4(transformed, 1.0)).xyz;
        ${move}
        transformed = (inverse(modelMatrix) * uFromBody * vec4(p, 1.0)).xyz;
      }`);
    };
    m.customProgramCacheKey = () => (isCape ? 'character-cloak' : 'character-cloth');
    if (isCape) m.side = THREE.DoubleSide;
  }

  const pull = new THREE.Vector3(), was = new THREE.Vector3(), now = new THREE.Vector3(), vel = new THREE.Vector3();
  const X = new THREE.Vector3(), Z = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1), aim = new THREE.Vector3();
  const s = { lift: 0, side: 0, drag: 0, flutter: 0, ruffle: 0, tug: 0, flare: 0, stream: 0, sway: 0, rise: 0 };
  let stamp = 0, still = false;
  return {
    blow(p) { pull.copy(p); },
    airless(on) { still = on; },
    update() {
      const t = performance.now(), dt = Math.min(0.05, (t - stamp) / 1000);
      if (dt <= 0.002) return;   // already done this frame
      const fresh = t - stamp > 400; stamp = t;
      holder.updateWorldMatrix(true, false);
      now.setFromMatrixPosition(holder.matrixWorld);
      const v2 = now.clone().sub(was).divideScalar(dt); was.copy(now);
      if (fresh || v2.length() > 14) v2.set(0, 0, 0);   // stepped through something, not walked
      vel.lerp(v2, Math.min(1, dt * 6));
      X.setFromMatrixColumn(holder.matrixWorld, 0).normalize(); Z.setFromMatrixColumn(holder.matrixWorld, 2).normalize();
      const run = Math.max(0, vel.dot(Z)), k = Math.min(1, pull.length()), f = k ? pull.dot(Z) / pull.length() : 0;
      const gust = Math.max(0, run - 3) / 5.5;
      u.uToBody.value.copy(holder.matrixWorld).invert(); u.uFromBody.value.copy(holder.matrixWorld);
      if (k > 0.02) aim.copy(pull).transformDirection(u.uToBody.value); else aim.set(0, 0, -1);
      dir.lerp(aim, Math.min(1, dt * 5));
      const want = still ? { lift: 0, side: 0, drag: 0, flutter: 0, ruffle: 0, tug: 0, flare: 0, stream: 0, sway: 0, rise: 0 } : {
        flare: 0.03 * gust + 0.05 * k,
        stream: 0.1 * gust + 0.15 * k,
        sway: 0.006 + 0.012 * gust + 0.022 * k,
        rise: 0.035 * gust + 0.055 * k,
        lift: Math.min(1.05, 0.05 + run * 0.105) + k * (0.3 + 0.7 * Math.max(0, -f)),
        side: THREE.MathUtils.clamp((k ? pull.dot(X) * 0.75 : 0) - vel.dot(X) * 0.05, -0.8, 0.8),
        drag: k * Math.max(0, f),
        flutter: 0.045 + Math.min(0.16, run * 0.022) + k * 0.3,
        ruffle: (0.0009 + 0.004 * gust + 0.011 * k) * amount,
        tug: (0.022 * gust + 0.075 * k) * amount,
      };
      for (const key in s) s[key] += (want[key] - s[key]) * Math.min(1, dt * 4);
      u.uBend.value.set(s.lift, s.side, s.drag, s.flutter);
      u.uWind.value.set(dir.x, dir.y, dir.z, s.ruffle); u.uDrag.value = s.tug; u.uLoose.value.set(s.flare, s.stream, s.sway, s.rise);
      u.uPhase.value += dt * (1.9 + run * 0.9 + k * 9);
    },
  };
}

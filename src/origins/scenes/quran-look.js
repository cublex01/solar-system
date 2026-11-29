// The look of the Quran chapters: smoke shaped into seven heavens, a geometric floor of light, mountains, date palms,
// streams and wet earth. People and angels are only ever light, and no faces or living creatures are drawn.
import * as THREE from 'three';
import { clamp, sstep, rng, col, fbm2 } from '../kit.js';
import { genesisSky, river } from './genesis-look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the open sky of space: stars and the Milky Way all around
export function spaceSky() {
  const s = genesisSky();
  s.u.uTop.value.set(0x010106); s.u.uMid.value.set(0x03030c); s.u.uBot.value.set(0x010106);
  s.u.uSunCol.value.set(0, 0, 0); s.u.uCloud.value = 0; s.u.uStars.value = 0.8; s.u.uSpace.value = 1;
  return s;
}

// tileable value noise in a small 3D texture, so the smoke is cheap to draw
function noise3() {
  const N = 48, data = new Uint8Array(N * N * N), r = rng(301);
  const grids = [6, 12, 24].map((p) => ({ p, v: Float32Array.from({ length: p * p * p }, () => r()) }));
  const at = ({ p, v }, x, y, z) => {
    const fx = x * p / N, fy = y * p / N, fz = z * p / N, i = fx | 0, j = fy | 0, k = fz | 0;
    const s = (t) => t * t * (3 - 2 * t), u = s(fx - i), w = s(fy - j), q = s(fz - k);
    const g = (a, b, c) => v[(a % p) + (b % p) * p + (c % p) * p * p], mix = (a, b, t) => a + (b - a) * t;
    return mix(mix(mix(g(i, j, k), g(i + 1, j, k), u), mix(g(i, j + 1, k), g(i + 1, j + 1, k), u), w), mix(mix(g(i, j, k + 1), g(i + 1, j, k + 1), u), mix(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), w), q);
  };
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n++) data[n] = clamp(at(grids[0], x, y, z) * 0.57 + at(grids[1], x, y, z) * 0.29 + at(grids[2], x, y, z) * 0.14) * 255;
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

export const HEAVENS = [0xffd98a, 0xffab7a, 0xff86b0, 0xc890ff, 0x8aa4ff, 0x70d4ff, 0x9affd8];
export const heavenRadius = (i) => 2.3 + i * 0.95;

// smoke that gathers into seven nested heavens; the near half opens (uCut) so all seven can be seen
export function heavensVolume() {
  const noise = noise3();
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uNoise: { value: noise }, uTime: { value: 0 }, uForm: { value: 0 }, uCut: { value: 0 }, uCutN: { value: V(0, 0, 1) }, uOp: { value: 1 }, uCol: { value: HEAVENS.map((c) => col(c)) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `precision highp sampler3D;
uniform sampler3D uNoise; uniform float uTime,uForm,uCut,uOp; uniform vec3 uCutN,uCol[7]; varying vec3 vW;
const float R=10.4;
void main(){
  vec3 ro=cameraPosition, rd=normalize(vW-cameraPosition);
  float b=dot(ro,rd), h=b*b-(dot(ro,ro)-R*R);
  if(h<0.) discard;
  float t0=max(-b-sqrt(h),0.), t1=-b+sqrt(h);
  float he=b*b-(dot(ro,ro)-.86);               // stop at the Earth in the middle
  if(he>0. && -b-sqrt(he)>0.) t1=min(t1,-b-sqrt(he));
  float dt=(t1-t0)/54., t=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec3 sum=vec3(0.); float acc=0.;
  float ca=cos(uTime*.05), sa=sin(uTime*.05);
  for(int i=0;i<54;i++){
    vec3 p=ro+rd*t; float r=length(p);
    vec3 q=vec3(p.x*ca-p.z*sa,p.y,p.x*sa+p.z*ca);
    float warp=texture(uNoise,q*.045+vec3(0.,uTime*.008,0.)).r;
    float n=texture(uNoise,q*.11+warp*.7+vec3(uTime*.012,0.,0.)).r;
    float smoke=smoothstep(.43,.74,n*.75+warp*.35)*smoothstep(R,R*.5,r)*smoothstep(1.1,2.6,r)*(1.-uForm*.96);
    vec3 c=mix(vec3(.3,.24,.46),vec3(1.,.64,.42),exp(-(r-1.5)*.42))*(.25+1.5*n*n);
    sum+=(1.-acc)*c*smoke*dt*.62; acc+=(1.-acc)*clamp(smoke*dt*.5,0.,1.);
    if(uForm>.001){
      float open=1.-uCut*smoothstep(-.15,.1,dot(p,uCutN));
      for(int k=0;k<7;k++){
        float d=r-(2.3+float(k)*.95), on=clamp(uForm*1.9-float(k)*.15,0.,1.);
        sum+=(1.-acc*.6)*uCol[k]*exp(-d*d*38.)*on*open*(.12+n*n*.95)*dt*.2;
      }
    }
    t+=dt;
  }
  // the cut face: seven clear bands
  float down=dot(rd,uCutN);
  if(uCut>.001 && abs(down)>1e-3){
    float tp=-dot(ro,uCutN)/down; vec3 P=ro+rd*tp; float rr=length(P);
    if(tp>0. && tp<=t1+.05){
      float n=texture(uNoise,P*.16+vec3(uTime*.02)).r;
      for(int k=0;k<7;k++){
        float d=rr-(2.3+float(k)*.95), on=clamp(uForm*1.9-float(k)*.15,0.,1.);
        sum+=uCol[k]*(exp(-d*d*260.)*.75+exp(-d*d*14.)*.1*(.4+n))*on*uCut;
      }
    }
  }
  gl_FragColor=vec4(sum*uOp,1.);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(22, 22, 22), m);
  mesh.frustumCulled = false; mesh.renderOrder = 3;
  return { mesh, u: m.uniforms };
}

// a floor of light drawn in the interlacing eight-pointed star of Islamic geometry
export function geometricFloor(radius = 15) {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'), step = 128;
  x.strokeStyle = '#fff'; x.lineJoin = 'miter';
  const square = (cx, cy, a, turn) => { x.beginPath(); for (let i = 0; i < 4; i++) { const t = turn + i * Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * a, cy + Math.sin(t) * a); } x.closePath(); x.stroke(); };
  for (let i = 0; i <= S / step; i++) for (let j = 0; j <= S / step; j++) {
    const cx = i * step, cy = j * step;
    x.lineWidth = 3.4; square(cx, cy, 58, 0); square(cx, cy, 58, Math.PI / 4);
    x.lineWidth = 2; square(cx, cy, 26, Math.PI / 8); square(cx + step / 2, cy + step / 2, 34, Math.PI / 4);
    x.beginPath(); x.moveTo(cx + 58, cy); x.lineTo(cx + step - 58, cy); x.moveTo(cx, cy + 58); x.lineTo(cx, cy + step - 58); x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uMap: { value: tex }, uOp: { value: 0 }, uReach: { value: 0 }, uTime: { value: 0 }, uCol: { value: col(0xffd88a) } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uOp,uReach,uTime; uniform vec3 uCol; varying vec2 vU; void main(){ float r=length(vU-.5)*2.; float line=texture2D(uMap,vU).r; float shown=smoothstep(uReach,uReach-.22,r); float wave=pow(.5+.5*sin(r*17.-uTime*2.2),6.); float fade=smoothstep(1.,.35,r); gl_FragColor=vec4(uCol*(line*(.55+wave*1.5)+.035)*fade*shown,uOp); }',
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.04;
  return { mesh, u: m.uniforms };
}

// ---------- land ----------
// a steep rocky peak with snow near the top
export function peak(radius, height, seed = 1) {
  const g = new THREE.ConeGeometry(radius, height, 40, 28);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = y / height + 0.5, a = Math.atan2(z, x);
    const ridge = fbm2(Math.cos(a) * 3.2 + k * 2.5 + seed, Math.sin(a) * 3.2 + k * 4, seed) - 0.47, fine = fbm2(x * 1.4 + y, z * 1.4 - y, seed + 3) - 0.47;
    const swell = 1 + (ridge * 1.15 + fine * 0.35) * (1 - Math.pow(k, 5)) + (1 - k) * (1 - k) * 0.55;
    p.setXYZ(i, x * swell, y + ridge * height * 0.09 * (1 - k), z * swell);
    const snow = k + ridge * 0.55 + fine * 0.3 > 0.7;
    c.setHex(snow ? 0xeef3f8 : k < 0.22 ? 0x5c5040 : 0x6e625a).multiplyScalar(0.78 + fine * 0.9 + (snow ? 0.2 : ridge * 0.6));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
}

// streams that start on high ground and run downhill to the water
export function springs(terr, count = 4, seed = 311) {
  const r = rng(seed), list = [], starts = [];
  for (let tries = 0; list.length < count && tries < 6000; tries++) {
    let x = (r() - 0.5) * 46, z = (r() - 0.5) * 46 - 6;
    if (terr.hf(x, z) < 4.5 || starts.some(([a, b]) => Math.hypot(a - x, b - z) < 11)) continue;
    const pts = [[x, z]];
    let dx = 0, dz = 0;
    for (let i = 0; i < 40 && terr.hf(x, z) > 0.15; i++) {
      const e = 0.6, gx = terr.hf(x + e, z) - terr.hf(x - e, z), gz = terr.hf(x, z + e) - terr.hf(x, z - e), len = Math.hypot(gx, gz) || 1;
      dx = dx * 0.45 - gx / len * 0.55 + (r() - 0.5) * 0.25; dz = dz * 0.45 - gz / len * 0.55 + (r() - 0.5) * 0.25;
      const d = Math.hypot(dx, dz) || 1; x += dx / d * 1.15; z += dz / d * 1.15; pts.push([x, z]);
    }
    if (pts.length < 8) continue;
    starts.push(pts[0]); list.push(river(terr, pts, 0.55));
  }
  return list;
}

function frondTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.strokeStyle = '#e8e8e8'; x.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const px = 6 + i * 8, len = 44 * Math.sin(Math.min(1, (i + 3) / 14) * Math.PI / 2) * (1 - Math.pow(i / 33, 3));
    x.lineWidth = 5.5;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(px, 48); x.quadraticCurveTo(px + 12, 48 + s * len * 0.55, px + 24, 48 + s * len); x.stroke(); }
  }
  x.lineWidth = 4; x.beginPath(); x.moveTo(0, 48); x.lineTo(250, 48); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a date palm: leaning ringed trunk, arching fronds and bunches of dates
export function datePalm(height = 5, seed = 1) {
  const g = new THREE.Group(), r = rng(seed), bark = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1, flatShading: true });
  const lean = (r() - 0.5) * 1.1, turn = r() * 6.28, at = (k) => V(Math.cos(turn) * lean * k * k, height * k, Math.sin(turn) * lean * k * k);
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = at(i / N), b = at((i + 1) / N), d = b.clone().sub(a), w = 0.24 - (i / N) * 0.09;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 1.12, w * 0.86, d.length() * 1.04, 8), bark);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m);
  }
  const crown = new THREE.Group(); crown.position.copy(at(1)); g.add(crown);
  const L = height * 0.62, leaf = new THREE.PlaneGeometry(L, L * 0.34, 14, 2), p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = p.getX(i) / L + 0.5, y = p.getY(i); p.setXYZ(i, k * L, -k * k * L * 0.55 + Math.abs(y) * -0.35 + k * L * 0.28, y); }
  leaf.computeVertexNormals();
  const tex = frondTex(), fronds = [];
  for (let i = 0; i < 13; i++) {
    const m = new THREE.Mesh(leaf, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, color: [0x4f9a3a, 0x68a83c, 0x3d8436][i % 3], emissive: 0x14300c, roughness: 0.8 }));
    const pv = new THREE.Group(); pv.add(m); pv.rotation.set(0, i * 2.4 + r(), (r() - 0.3) * 0.75); crown.add(pv); fronds.push(pv);
  }
  const date = new THREE.MeshStandardMaterial({ color: 0xc8781c, emissive: 0x4a2400, roughness: 0.6 }), dg = new THREE.SphereGeometry(0.085, 8, 6);
  for (let b = 0; b < 4; b++) for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(dg, date), a = b * 1.57 + 0.4; d.scale.y = 1.5; d.position.set(Math.cos(a) * (0.42 + r() * 0.22), -0.25 - r() * 0.55, Math.sin(a) * (0.42 + r() * 0.22)); crown.add(d); }
  const base = fronds.map((f) => f.rotation.z);
  return { root: g, sway: (t) => fronds.forEach((f, i) => { f.rotation.z = base[i] + Math.sin(t * 1.1 + i + seed) * 0.035; }) };
}

// dry earth broken into plates
export function crackedGround(radius = 40) {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'), r = rng(321), cells = 15, w = S / cells;
  x.fillStyle = '#8a5a36'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const v = r(); x.fillStyle = `rgba(${v > 0.5 ? '190,140,95' : '60,35,18'},${0.08 + r() * 0.16})`; x.beginPath(); x.arc(r() * S, r() * S, 2 + r() * 22, 0, 6.3); x.fill(); }
  const pt = Array.from({ length: (cells + 1) * (cells + 1) }, (_, i) => [(i % (cells + 1)) * w + (r() - 0.5) * w * 0.75, Math.floor(i / (cells + 1)) * w + (r() - 0.5) * w * 0.75]);
  x.strokeStyle = 'rgba(30,14,6,.85)';
  const crack = (a, b) => { x.lineWidth = 1.2 + r() * 3.4; x.beginPath(); x.moveTo(...a); x.lineTo((a[0] + b[0]) / 2 + (r() - 0.5) * 20, (a[1] + b[1]) / 2 + (r() - 0.5) * 20); x.lineTo(...b); x.stroke(); };
  for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) { const k = j * (cells + 1) + i; if (i < cells) crack(pt[k], pt[k + 1]); if (j < cells) crack(pt[k], pt[k + cells + 1]); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 5); tex.anisotropy = 8;
  const g = new THREE.CircleGeometry(radius, 64);
  g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
}

// a pool of dark wet mud with slow rings and bubbles
export function mudPool(radius = 3.2) {
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: { uTime: { value: 0 }, uStir: { value: 0.4 } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime,uStir; varying vec2 vP; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
float surf(vec2 p){ float r=length(p), a=uTime*.35*uStir+2.2/(r+.8); vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p; return n(q*1.5)*.55+n(q*3.7+uTime*.1)*.22+sin(r*7.-uTime*2.6)*.1*uStir*exp(-r*.45); }
void main(){
  float r=length(vP)/${radius.toFixed(2)}, e=.05, s=surf(vP);
  vec3 nrm=normalize(vec3(-(surf(vP+vec2(e,0.))-s)/e*.35,1.,(surf(vP+vec2(0.,e))-s)/e*.35));
  vec3 V=normalize(cameraPosition-vW), L=normalize(vec3(-.45,.55,-.7)), R=reflect(-L,nrm);
  float spec=pow(max(dot(R,V),0.),60.), fr=pow(1.-max(dot(nrm,V),0.),4.);
  vec3 c=mix(vec3(.022,.009,.004),vec3(.1,.045,.018),s)+vec3(1.,.62,.3)*spec*.3+vec3(.16,.07,.04)*fr;
  float edge=smoothstep(1.,.82,r+(n(vP*2.4)-.5)*.22);
  gl_FragColor=vec4(c,edge);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 80), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.03;
  return { mesh, u: m.uniforms };
}

// true near any point of a camera path (p 0..1 gives [x, z]): leafy crowns there would fill the view
export const nearPath = (path, d = 4) => (x, z) => Array.from({ length: 21 }, (_, i) => path(i / 20)).some(([a, b]) => Math.hypot(a - x, b - z) < d);
export { sstep };

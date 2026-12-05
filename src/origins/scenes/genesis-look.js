// The look of the Genesis chapters: sky with clouds and the Milky Way, open water, leafy swaying trees, meadows,
// animals, birds, sea creatures and rivers. Everything is drawn in code, like the rest of the Origins scenes.
import * as THREE from 'three';
import { clamp, sstep, lerp, rng, col, glow, cloud } from '../kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;

// a soft light that is never sliced flat by the ground it sits on
export function aura(color, size, op = 1, k = 1) {
  const s = glow(color, size, op, k);
  s.material.depthTest = false;
  s.renderOrder = 5;
  return s;
}

// ---------- sky ----------
// the same controls as the plain sky dome, plus clouds, the Milky Way and the line dividing light from darkness
export function genesisSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: col(0x1a3a7a) }, uMid: { value: col(0x9ac0e8) }, uBot: { value: col(0x203040) },
      uSunDir: { value: V(0, 0.3, -1) }, uSunCol: { value: col(0xffe0a8) },
      uSunPow: { value: 60 }, uSunSize: { value: 0.0006 }, uStars: { value: 0 }, uTime: { value: 0 },
      uCloud: { value: 0.34 }, uCloudLit: { value: col(0xffffff) }, uCloudDark: { value: col(0x8fa6c8) },
      uSplit: { value: -3 }, uSeam: { value: 0 }, uSpace: { value: 0 }, // 1 = stars below the horizon too (open space)
      uGlory: { value: 0 }, uGloryDir: { value: V(0, 0.3, -1) }, // the heavens opening: parted clouds, a ring of light and rays
    },
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol,uCloudLit,uCloudDark; uniform float uSunPow,uSunSize,uStars,uTime,uCloud,uSplit,uSeam,uSpace,uGlory; uniform vec3 uGloryDir; varying vec3 vD;
${NOISE}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float starAt(vec3 d,float freq,float rare){ vec3 q=d*freq,f=floor(q); float h=h31(f); vec3 j=vec3(h31(f+1.),h31(f+2.),h31(f+3.))*.6+.2;
  return step(rare,h)*(1.-smoothstep(0.,.34,length(fract(q)-j)))*(.6+.4*sin(uTime*2.+h*90.)); }
vec3 night(vec3 d){
  float up=mix(smoothstep(-.02,.18,d.y),1.,uSpace);
  vec3 s=vec3(1.,.95,.88)*starAt(d,150.,.992)*2.6+vec3(.75,.85,1.)*starAt(d,330.,.985)*1.1;
  vec3 n=normalize(vec3(.62,.5,.6)); float off=dot(d,n);
  vec3 a=normalize(cross(n,vec3(0.,1.,0.))), b=cross(n,a);
  vec2 g=vec2(atan(dot(d,b),dot(d,a))*9.,off*13.);
  float dust=fbm(g*1.6+3.), band=exp(-off*off*17.);
  vec3 way=mix(vec3(.16,.2,.42),vec3(.52,.38,.34),fbm(g*.8))*band*dust*dust*1.5;
  way*=1.-.65*smoothstep(.45,.75,fbm(g*3.2+11.))*exp(-off*off*90.);
  return (s*(1.+band*.9)+way+vec3(.9,.93,1.)*starAt(d,520.,.975)*band*.8)*up;
}
void main(){
  vec3 d=normalize(vD); float y=d.y;
  vec3 c = y>0. ? mix(uMid,uTop,pow(y,.55)) : mix(uMid,uBot,pow(-y,.45));
  float s=max(dot(d,normalize(uSunDir)),0.);
  c+=uSunCol*(pow(s,uSunPow)*.8+pow(s,uSunPow*14.)*2.2+smoothstep(1.-uSunSize,1.-uSunSize*.4,s)*7.);
  c+=night(d)*uStars;
  vec3 gd=normalize(uGloryDir); float ga=acos(clamp(dot(d,gd),-1.,1.)), open=uGlory*(1.-smoothstep(.1,.42,ga));
  if(uCloud>.001 && y>0.){
    vec2 uv=d.xz/(y+.16)*1.25+uTime*vec2(.014,.006);
    float warp=fbm(uv*1.9);
    float f=fbm(uv+warp*.9), toSun=fbm(uv+normalize(uSunDir.xz+vec2(1e-4))*.16+warp*.9);
    float cov=smoothstep(.98-uCloud,1.22-uCloud,f+.12*fbm(uv*4.));
    float lit=clamp(.55+(f-toSun)*2.6,0.,1.);
    vec3 cc=mix(uCloudDark,uCloudLit,lit)+uSunCol*pow(s,7.)*.35*(1.-cov*.6);
    cov*=1.-open*.92;                                                    // the clouds draw back
    cc+=vec3(1.,.56,.14)*uGlory*exp(-pow((ga-.36)*5.5,2.))*(.08+lit*.75);  // and their edge catches the light
    c=mix(c,cc,cov*smoothstep(0.,.14,y)*.96);
  }
  if(uGlory>.001){
    vec3 e1=normalize(cross(gd,vec3(0.,1.,0.))), e2=cross(e1,gd);
    vec2 ring=normalize(vec2(dot(d,e1),dot(d,e2))+1e-5);
    float rays=pow(vn(ring*11.+vec2(uTime*.12,0.)),3.)+pow(vn(ring*27.-vec2(0.,uTime*.17)),4.)*.7;
    float halos=pow(.5+.5*sin(ga*58.-uTime*1.3),10.)*exp(-ga*7.);
    vec3 gold=vec3(1.,.72,.3);
    c+=uGlory*(vec3(1.,.86,.56)*exp(-ga*ga*320.)*1.25+gold*(exp(-ga*8.)*.3+rays*exp(-ga*2.5)*.5+halos*.17))*smoothstep(-.02,.05,y);
  }
  if(uSplit>-2.){
    float edge=d.x-uSplit+(fbm(vec2(d.y*6.,uTime*.25))-.5)*.22;
    vec3 dark=vec3(.004,.006,.022)+night(d)*.9;
    c=mix(dark,c,smoothstep(-.16,.16,edge));
    c+=vec3(1.,.82,.5)*uSeam*(exp(-edge*edge*500.)*.45+exp(-edge*edge*30.)*.1)*smoothstep(-.02,.3,y);
  }
  gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), m);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}

// ---------- sea ----------
// open water with irregular waves (no repeating stripes), sun glitter and the same light/darkness divide as the sky
export function genesisSea(size = 1600) {
  const g = new THREE.PlaneGeometry(size, size, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uTime: { value: 0 }, uAmp: { value: 1 }, uGlow: { value: 0 },
      uDeep: { value: col(0x06223b) }, uSky: { value: col(0x6fa8e0) }, uHaze: { value: col(0x9ac0e8) },
      uSunDir: { value: V(0, 0.3, -1) }, uSunCol: { value: col(0xffd9a0) }, uCam: { value: V(0, 0, 0) },
      uSplit: { value: -3 }, uSoft: { value: 0 }, // uSoft 1: smooth swells with no square glints, even in a still frame
      uLamp: { value: V(0, 0, 0) }, uLampCol: { value: col(0x000000) }, // a light hovering over the water
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime,uAmp,uGlow,uSplit,uSoft; uniform vec3 uDeep,uSky,uHaze,uSunDir,uSunCol,uCam,uLamp,uLampCol; varying vec3 vW;
${NOISE}
float waves(vec2 p){
  float h=vn(p*.16+vec2(uTime*.16,uTime*.09))*1.9;
  h+=vn(mat2(.8,.6,-.6,.8)*p*.43+vec2(-uTime*.27,uTime*.18))*.8;
  h+=vn(mat2(.5,-.87,.87,.5)*p*1.15+vec2(uTime*.5,uTime*.34))*.3;
  h+=vn(p*3.1-vec2(uTime*.8,uTime*.55))*.09;
  // smooth swells: the broad noise plus slow sine waves in several directions, no fine grid to show
  float s=vn(p*.16+vec2(uTime*.16,uTime*.09))*1.5+.4;
  for(int i=0;i<9;i++){ float fi=float(i), a=fi*2.39996+.7, f=.22*pow(1.38,fi);
    s+=sin(dot(p,vec2(cos(a),sin(a))*f)+uTime*sqrt(f)*1.1+fi*1.7)*.5/pow(1.62,fi); }
  return mix(h,s,uSoft);
}
void main(){
  vec3 V=normalize(uCam-vW); float dist=length(vW-uCam);
  float e=.12+dist*.004;
  float h0=waves(vW.xz), hx=waves(vW.xz+vec2(e,0.)), hz=waves(vW.xz+vec2(0.,e));
  float k=uAmp*.55/(1.+dist*.018);
  vec3 n=normalize(vec3(-(hx-h0)/e*k,1.,-(hz-h0)/e*k));
  float fr=.025+.975*pow(1.-max(dot(n,V),0.),5.);
  vec3 R=reflect(-V,n); R.y=abs(R.y);
  vec3 refl=mix(uHaze,uSky,pow(R.y,.45));
  vec3 sd=normalize(uSunDir); float sr=max(dot(R,sd),0.);
  float spark=mix(.35+1.6*smoothstep(.55,.95,vn(vW.xz*5.+uTime*2.)),1.,uSoft);
  vec3 c=mix(uDeep,refl,fr)+uSunCol*(pow(sr,420.)*5.*spark+pow(sr,70.)*.55+pow(sr,11.)*.14);
  c+=uDeep*(h0-1.5)*.35+uSunCol*uGlow*.12;
  vec3 L=uLamp-vW; float ld=length(L); float lr=max(dot(R,L/ld),0.);
  c+=uLampCol*(pow(lr,90.)*2.4*spark+pow(lr,12.)*.35+5./(1.+ld*ld*.05)*.12);
  vec3 haze=uHaze;
  if(uSplit>-2.){
    float side=smoothstep(-.22,.22,normalize(vW-uCam).x-uSplit);
    c=mix(c*vec3(.04,.06,.12),c,side); haze=mix(vec3(.004,.006,.022),uHaze,side);
  }
  c=mix(c,haze,1.-exp(-dist*dist*.0000085-dist*.0008));
  gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}

// ---------- foliage ----------
function sprigTex(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), r = rng(kind === 'needle' ? 41 : 17);
  if (kind === 'needle') {
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const px = 14 + r() * 100, py = 64 + (r() - 0.5) * 34 + Math.abs(px - 64) * 0.25, a = Math.PI / 2 + (r() - 0.5) * 1.6, l = 16 + r() * 22, v = 170 + r() * 85 | 0;
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 4.5;
      x.beginPath(); x.moveTo(px, py - l / 2); x.lineTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l / 2); x.stroke();
    }
  } else {
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 50, v = 165 + r() * 90 | 0;
      x.save(); x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(r() * 6.283);
      x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(0, 0, 12, 6, 0, 0, 6.3); x.fill(); x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// a crown made of many small leaf cards; normals point outwards so the whole crown is lit like one soft shape
function crownGeo(n, place, size, seed) {
  const r = rng(seed), pos = [], nor = [], uv = [], cols = [], idx = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), face = new THREE.Vector3(), p = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const shade = place(r, i, p, N);
    face.set(N.x + (r() - 0.5) * 1.5, N.y + (r() - 0.5) * 1.5, N.z + (r() - 0.5) * 1.5).normalize();
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(face).normalize(); b.crossVectors(face, a);
    const s = size * (0.75 + r() * 0.5), base = pos.length / 3;
    for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(p.x + a.x * (u - 0.5) * s + b.x * (w - 0.5) * s, p.y + a.y * (u - 0.5) * s + b.y * (w - 0.5) * s, p.z + a.z * (u - 0.5) * s + b.z * (w - 0.5) * s);
      nor.push(N.x, N.y, N.z); uv.push(u, w); cols.push(shade, shade, shade);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2); // both faces, one normal
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  return g;
}
const LUMPS = [[0, 0.16, 0, 0.5], [0.42, -0.08, 0.1, 0.38], [-0.4, -0.04, -0.14, 0.4], [0.08, -0.1, 0.44, 0.36], [-0.1, -0.12, -0.42, 0.36], [0.18, 0.4, -0.12, 0.32]];
const broadCrown = (n, size, seed) => crownGeo(n, (r, i, p, N) => {
  const [x, y, z, rad] = LUMPS[i % LUMPS.length], u = r() * 2 - 1, t = r() * 6.283, s = Math.sqrt(1 - u * u), d = rad * (0.72 + r() * 0.34);
  p.set(x + s * Math.cos(t) * d, y + u * d * 0.85, z + s * Math.sin(t) * d);
  N.set(p.x * 0.8 + s * Math.cos(t) * 0.5, p.y + 0.25 + u * 0.5, p.z * 0.8 + s * Math.sin(t) * 0.5).normalize();
  return clamp(0.62 + p.y * 0.55 + (r() - 0.5) * 0.25, 0.32, 1.15);
}, size, seed);
const pineCrown = (n, size, seed) => crownGeo(n, (r, i, p, N) => {
  const k = Math.pow(i / n, 1.15), tier = Math.floor(k * 9) / 9, y = -0.82 + k * 1.72, rad = (1 - tier) * 0.6 * (1 - (k * 9 % 1) * 0.35) + 0.05, t = r() * 6.283, d = rad * (0.55 + r() * 0.5);
  p.set(Math.cos(t) * d, y - d * 0.18, Math.sin(t) * d);
  N.set(Math.cos(t), 0.65, Math.sin(t)).normalize();
  return clamp(0.5 + (d / (rad + 0.01)) * 0.45 + k * 0.15, 0.35, 1.1);
}, size, seed);

const wind = { value: 0 };
function swaying(params, amount) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  float ph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.29;
  float lift=max(position.y+${amount[1].toFixed(2)},0.);
  transformed.x+=(sin(uWind*1.5+ph+position.y*2.)+.4*sin(uWind*3.7+ph*3.))*${amount[0].toFixed(3)}*lift;
  transformed.z+=cos(uWind*1.2+ph)*${(amount[0] * 0.6).toFixed(3)}*lift;
#endif`);
  };
  m.customProgramCacheKey = () => 'sway' + amount.join(',');
  return m;
}
function shadowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(0.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// the same placement and growth as the plain forest, drawn with leafy crowns, trunks and ground shade
export function leafyForest(terr, { n = 300, seed = 5, minH = 0.7, maxH = 6.5, area = 38, skip = 0, round = 0.45, avoid = null } = {}) {
  const r = rng(seed);
  const trunk = new THREE.CylinderGeometry(0.06, 0.15, 1.25, 6);
  const trunkM = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), n);
  const leaf = swaying({ map: sprigTex('leaf'), alphaTest: 0.45, vertexColors: true, roughness: 0.82 }, [0.022, 0.9]);
  const needle = swaying({ map: sprigTex('needle'), alphaTest: 0.4, vertexColors: true, roughness: 0.88 }, [0.014, 0.85]);
  const ballM = new THREE.InstancedMesh(broadCrown(230, 0.34, 3), leaf, n);
  const pineM = new THREE.InstancedMesh(pineCrown(210, 0.36, 4), needle, n);
  const shadeG = new THREE.PlaneGeometry(1, 1); shadeG.rotateX(-Math.PI / 2);
  const shadeM = new THREE.InstancedMesh(shadeG, new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), n);
  const items = [], c = new THREE.Color();
  let tries = 0;
  while (items.length < n && tries++ < n * 60) {
    const x = (r() * 2 - 1) * area, z = (r() * 2 - 1) * area;
    if ((skip && Math.hypot(x, z) < skip) || avoid?.(x, z)) continue;
    const h = terr.hf(x, z);
    if (h < minH || h > maxH) continue;
    const ball = r() < round;
    items.push({ x, y: h, z, s: 1.15 + r() * 1.6, d: r() * 0.6, ball, turn: r() * 6.283 });
    c.setHex(ball ? [0x66a83c, 0x4f9434, 0x86b23e, 0x3f8040][r() * 4 | 0] : [0x2f7a4a, 0x286a44, 0x3c8450][r() * 3 | 0]).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.07);
    ballM.setColorAt(items.length - 1, c); pineM.setColorAt(items.length - 1, c);
  }
  trunkM.count = ballM.count = pineM.count = shadeM.count = items.length;
  const group = new THREE.Group();
  group.add(shadeM, trunkM, pineM, ballM);
  const o = new THREE.Object3D(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const setGrow = (g) => {
    items.forEach((it, i) => {
      const k = sstep(it.d, it.d + 0.4, g);
      if (k <= 0) { trunkM.setMatrixAt(i, zero); pineM.setMatrixAt(i, zero); ballM.setMatrixAt(i, zero); shadeM.setMatrixAt(i, zero); return; }
      const s = it.s * k;
      o.rotation.set(0, it.turn, 0);
      o.position.set(it.x, it.y + s * 0.55, it.z); o.scale.set(s, s, s); o.updateMatrix(); trunkM.setMatrixAt(i, o.matrix);
      o.position.y = it.y + s * (it.ball ? 1.42 : 1.4); o.scale.setScalar(s * (it.ball ? 1.08 : 1)); o.updateMatrix();
      (it.ball ? ballM : pineM).setMatrixAt(i, o.matrix); (it.ball ? pineM : ballM).setMatrixAt(i, zero);
      o.rotation.set(0, 0, 0); o.position.y = it.y + 0.06; o.scale.set(s * 2, 1, s * 2); o.updateMatrix(); shadeM.setMatrixAt(i, o.matrix);
    });
    for (const m of [trunkM, pineM, ballM, shadeM]) m.instanceMatrix.needsUpdate = true;
  };
  setGrow(0);
  return { group, setGrow, items, update: (t) => { wind.value = t; } };
}

// one great tree with a spreading trunk, a broad crown and glowing fruit
export function greatTree({ leaves = 0x5aa83a, fruit = 0xffd060, glowCol = 0xffd070, fruitN = 46, seed = 31 } = {}) {
  const g = new THREE.Group(), r = rng(seed);
  const bark = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 });
  const limb = (a, b, r0, r1) => {
    const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 9), bark);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m);
  };
  limb(V(0, -0.2, 0), V(0.05, 2.3, 0), 0.72, 0.4);
  for (let i = 0; i < 5; i++) { const a = i * 1.257, e = V(Math.cos(a) * 1.7, 3.9 + (i % 2) * 0.7, Math.sin(a) * 1.7); limb(V(0, 1.9, 0), e, 0.3, 0.07); limb(V(Math.cos(a) * 0.15, 0.35, Math.sin(a) * 0.15), V(Math.cos(a + 0.5) * 1.05, -0.1, Math.sin(a + 0.5) * 1.05), 0.26, 0.06); }
  const mat = swaying({ map: sprigTex('leaf'), alphaTest: 0.45, vertexColors: true, roughness: 0.8, color: leaves, emissive: leaves, emissiveIntensity: 0.08 }, [0.018, 0.9]);
  const crown = new THREE.InstancedMesh(broadCrown(900, 0.2, seed), mat, 1);
  const o = new THREE.Object3D(); o.position.set(0, 4.7, 0); o.scale.set(3.5, 2.9, 3.5); o.updateMatrix(); crown.setMatrixAt(0, o.matrix); g.add(crown);
  const fm = new THREE.MeshBasicMaterial({ color: col(fruit, 2) }), fg = new THREE.SphereGeometry(0.1, 10, 8), fruits = [];
  for (let i = 0; i < fruitN; i++) {
    const u = r() * 1.5 - 0.75, t = r() * 6.283, s = Math.sqrt(1 - u * u), f = new THREE.Mesh(fg, fm);
    f.position.set(s * Math.cos(t) * 2.75, 4.65 + u * 2.2, s * Math.sin(t) * 2.75); g.add(f);
    const halo = glow(fruit, 0.55, 0.5, 1.4); f.add(halo); fruits.push(f);
  }
  const light = aura(glowCol, 11, 0.16, 1.1); light.position.y = 4.7; g.add(light);
  return { root: g, light, fruits, update: (t) => { wind.value = t; fruits.forEach((f, i) => f.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.14)); } };
}

// grass tufts and flowers over the low ground around the middle of the land
export function meadow(terr, { n = 5200, radius = 24, flowers = 420, seed = 61, avoid = null } = {}) {
  const r = rng(seed), pos = [], nor = [], cols = [], idx = [];
  for (let b = 0; b < 6; b++) {
    const a = b * 1.05 + r(), px = Math.cos(a) * 0.1 * r() * 2, pz = Math.sin(a) * 0.1 * r() * 2, h = 0.22 + r() * 0.2, w = 0.028, lx = Math.cos(a) * h * 0.45, lz = Math.sin(a) * h * 0.45, base = pos.length / 3;
    pos.push(px - Math.sin(a) * w, 0, pz + Math.cos(a) * w, px + Math.sin(a) * w, 0, pz - Math.cos(a) * w, px + lx, h, pz + lz);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); cols.push(0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 1.25, 1.25, 1.25);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx);
  const grass = new THREE.InstancedMesh(g, swaying({ vertexColors: true, roughness: 0.95 }, [0.12, 0]), n);
  const petals = Array.from({ length: 5 }, (_, i) => { const a = i * 1.2566, s = new THREE.Shape(), at = (d, w2) => [Math.cos(a) * d - Math.sin(a) * w2, Math.sin(a) * d + Math.cos(a) * w2]; s.moveTo(0, 0); s.quadraticCurveTo(...at(0.03, 0.036), ...at(0.07, 0.012)); s.quadraticCurveTo(...at(0.078, 0), ...at(0.07, -0.012)); s.quadraticCurveTo(...at(0.03, -0.036), 0, 0); return s; });
  const bloomG = new THREE.ShapeGeometry(petals, 5); bloomG.rotateX(-Math.PI / 2 + 0.25); bloomG.translate(0, 0.3, 0);
  const bloom = new THREE.InstancedMesh(bloomG, swaying({ roughness: 0.6, emissive: 0x222222, side: THREE.DoubleSide }, [0.1, 0]), flowers);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const scatter = (mesh, count, tint, grow) => {
    let k = 0, tries = 0;
    while (k < count && tries++ < count * 30) {
      const a = r() * 6.283, d = Math.pow(r(), 0.65) * radius, x = Math.cos(a) * d, z = Math.sin(a) * d, h = terr.hf(x, z);
      if (h < 0.45 || h > 6 || avoid?.(x, z)) continue;
      o.position.set(x, h - 0.02, z); o.rotation.set(0, r() * 6.283, 0); o.scale.setScalar(grow()); o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix); tint(); mesh.setColorAt(k, c); k++;
    }
    mesh.count = k;
  };
  scatter(grass, n, () => c.setHex([0x5c9c34, 0x6fae3a, 0x4c8a30, 0x88ac40][r() * 4 | 0]), () => 0.5 + r() * 0.65);
  scatter(bloom, flowers, () => c.setHex([0xffffff, 0xffe060, 0xff8fb4, 0xa8b8ff, 0xff7a50][r() * 5 | 0]), () => 0.7 + r() * 0.8);
  const group = new THREE.Group();
  group.add(grass, bloom);
  return { group, update: (t) => { wind.value = t; } };
}

// small bright wings fluttering over the grass
export function butterflies(scene, terr, n = 14, radius = 10, seed = 71) {
  const r = rng(seed), fore = new THREE.Shape(), hind = new THREE.Shape();
  fore.moveTo(0, 0.005); fore.bezierCurveTo(0.03, 0.09, 0.1, 0.16, 0.15, 0.12); fore.bezierCurveTo(0.17, 0.07, 0.09, 0.005, 0, -0.005);
  hind.moveTo(0, -0.008); hind.bezierCurveTo(0.07, -0.012, 0.11, -0.05, 0.075, -0.085); hind.bezierCurveTo(0.04, -0.1, 0.012, -0.05, 0, -0.02);
  const g = new THREE.ShapeGeometry([fore, hind], 8); g.rotateX(-Math.PI / 2);
  const list = Array.from({ length: n }, () => {
    const m = new THREE.MeshBasicMaterial({ color: [0xffd040, 0xff9040, 0xffffff, 0x80c0ff, 0xff90c0][r() * 5 | 0], side: THREE.DoubleSide });
    const b = new THREE.Group(), l = new THREE.Mesh(g, m), rt = new THREE.Mesh(g, m); rt.scale.x = -1; b.add(l, rt); scene.add(b);
    return { b, l, rt, x: (r() - 0.5) * radius * 2, z: (r() - 0.5) * radius * 2, a: r() * 6.28, h: 0.5 + r() * 1.4 };
  });
  return (t) => list.forEach((q) => {
    const x = q.x + Math.sin(t * 0.4 + q.a) * 2.2, z = q.z + Math.cos(t * 0.31 + q.a * 2) * 2.2;
    q.b.position.set(x, terr.hf(x, z) + q.h + Math.sin(t * 2.3 + q.a) * 0.25, z); q.b.rotation.y = t * 0.4 + q.a;
    const f = Math.abs(Math.sin(t * 11 + q.a)) * 1.25; q.l.rotation.z = f; q.rt.rotation.z = -f;
  });
}

// a river as a ribbon of moving water along a list of ground points
export function river(terr, points, width = 0.9) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z))), N = 120, pos = [], uv = [], idx = [], len = curve.getLength();
  for (let i = 0; i <= N; i++) {
    const k = i / N, p = curve.getPoint(k), d = curve.getTangent(k), w = width * (0.35 + 0.65 * Math.min(1, k * 4)) * (1 - sstep(0.8, 1, k) * 0.4);
    for (const s of [-1, 1]) { const x = p.x - d.z * s * w, z = p.z + d.x * s * w; pos.push(x, Math.max(terr.hf(x, z), terr.hf(p.x, p.z), 0) + 0.09, z); uv.push(k * len, s); }
    if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3,
    uniforms: { uTime: { value: 0 }, uFlow: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uFlow; varying vec2 vU;
${NOISE}
void main(){
  float a=vn(vec2(vU.x*1.3-uTime*1.6,vU.y*2.6)), b=vn(vec2(vU.x*3.4-uTime*2.9,vU.y*5.+7.));
  float edge=smoothstep(1.,.62,abs(vU.y));
  vec3 c=mix(vec3(.07,.27,.42),vec3(.42,.72,.86),a*.7+.15)+vec3(1.,.95,.8)*pow(smoothstep(.55,.98,b),2.)*1.1;
  float shown=smoothstep(uFlow,uFlow-.12,vU.x/${len.toFixed(2)});
  gl_FragColor=vec4(c,edge*.92*shown);
}`,
  });
  return { mesh: new THREE.Mesh(g, m), u: m.uniforms };
}

// ---------- animals ----------
// Four-legged creatures facing +x, built from rounded shapes with two-part legs, so each kind can be told apart.
export function creature(kind, s = 1) {
  const K = {
    elephant: { coat: 0x8e8a88, dark: 0x6a6664, len: 1.5, h: 0.95, w: 0.82, leg: 0.8, lr: 0.16, neck: [0.18, 0.18], nr: 0.3, head: 0.34 },
    deer: { coat: 0xa8703c, dark: 0x5a3a20, len: 1.0, h: 0.46, w: 0.36, leg: 0.86, lr: 0.055, neck: [0.34, 0.52], nr: 0.11, head: 0.15 },
    lion: { coat: 0xcf9a50, dark: 0x7a4a20, len: 1.15, h: 0.52, w: 0.44, leg: 0.58, lr: 0.095, neck: [0.24, 0.22], nr: 0.17, head: 0.22 },
    sheep: { coat: 0xefe9dc, dark: 0x3a322c, len: 0.9, h: 0.56, w: 0.52, leg: 0.42, lr: 0.05, neck: [0.2, 0.18], nr: 0.11, head: 0.15 },
    horse: { coat: 0x6e4528, dark: 0x24170e, len: 1.25, h: 0.58, w: 0.46, leg: 0.88, lr: 0.08, neck: [0.42, 0.52], nr: 0.15, head: 0.18 },
    giraffe: { coat: 0xd9a755, dark: 0x7a4a24, len: 1.15, h: 0.6, w: 0.46, leg: 1.2, lr: 0.075, neck: [0.55, 1.35], nr: 0.13, head: 0.17 },
    ox: { coat: 0x4a3830, dark: 0x1c1410, len: 1.35, h: 0.72, w: 0.62, leg: 0.58, lr: 0.11, neck: [0.28, 0.1], nr: 0.24, head: 0.24 },
    rabbit: { coat: 0xd8c8b4, dark: 0x8a7868, len: 0.42, h: 0.28, w: 0.24, leg: 0.16, lr: 0.035, neck: [0.1, 0.14], nr: 0.07, head: 0.11 },
  }[kind];
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const coat = new THREE.MeshStandardMaterial({ color: K.coat, roughness: 0.88 }), dark = new THREE.MeshStandardMaterial({ color: K.dark, roughness: 0.9 });
  const ball = (x, y, z, sx, sy, sz, m = coat, to = body) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); to.add(q); return q; };
  const bone = (a, b, r0, r1, m = coat, to = body) => {
    const d = b.clone().sub(a), q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 10), m);
    q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); to.add(q);
    ball(b.x, b.y, b.z, r1, r1, r1, m, to);
  };
  const top = K.leg + K.h * 0.42;
  // trunk of the body: chest, belly and hips
  ball(0, top, 0, K.len * 0.47, K.h * 0.46, K.w * 0.46);
  ball(K.len * 0.26, top + K.h * 0.05, 0, K.len * 0.28, K.h * 0.53, K.w * 0.5);
  ball(-K.len * 0.28, top + K.h * 0.03, 0, K.len * 0.26, K.h * 0.5, K.w * 0.48);
  // neck and head turn together so the animal can graze
  const neck = new THREE.Group(); neck.position.set(K.len * 0.38, top + K.h * 0.16, 0); body.add(neck);
  const tip = V(K.neck[0], K.neck[1], 0);
  bone(V(0, 0, 0), tip, K.nr * 1.45, K.nr, coat, neck);
  const hx = tip.x + K.head * 0.45, hy = tip.y + K.head * 0.18, H = K.head;
  ball(hx, hy, 0, H, H * 0.86, H * 0.78, coat, neck);
  ball(hx + H * 0.82, hy - H * 0.28, 0, H * 0.58, H * 0.44, H * 0.46, kind === 'sheep' ? dark : coat, neck);
  for (const z of [1, -1]) ball(hx + H * 0.52, hy + H * 0.2, z * H * 0.66, H * 0.11, H * 0.11, H * 0.07, new THREE.MeshBasicMaterial({ color: 0x0a0806 }), neck);
  if (kind !== 'elephant') for (const z of [1, -1]) { const tall = kind === 'rabbit' ? 2.4 : kind === 'deer' || kind === 'horse' ? 1 : 0.62; const e = ball(hx - H * 0.35, hy + H * (0.72 + tall * 0.25), z * H * 0.46, H * 0.17, H * 0.42 * tall, H * 0.24, coat, neck); e.rotation.x = z * 0.35; }
  if (kind === 'elephant') {
    const pts = [V(hx + H * 0.7, hy - H * 0.25, 0), V(hx + H * 1.25, hy - H * 1.1, 0), V(hx + H * 1.3, hy - H * 2.2, 0), V(hx + H * 1.15, hy - H * 3.0, 0), V(hx + H * 1.45, hy - H * 3.35, 0)];
    pts.slice(1).forEach((p, i) => bone(pts[i], p, H * (0.36 - i * 0.07), H * (0.29 - i * 0.065), coat, neck));
    for (const z of [1, -1]) {
      const ear = ball(hx - H * 0.3, hy - H * 0.1, z * H * 0.98, H * 0.62, H * 1.05, H * 0.1, dark, neck); ear.rotation.y = -z * 0.5;
      bone(V(hx + H * 0.75, hy - H * 0.55, z * H * 0.4), V(hx + H * 1.75, hy - H * 1.2, z * H * 0.55), H * 0.11, H * 0.03, new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.5 }), neck);
    }
  }
  if (kind === 'lion') { ball(hx - H * 0.42, hy - H * 0.1, 0, H * 1.05, H * 1.5, H * 1.4, dark, neck); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; ball(hx - H * 0.18, hy - H * 0.08 + Math.sin(a) * H * 1.16, Math.cos(a) * H * 1.06, H * 0.36, H * 0.36, H * 0.36, dark, neck); } }
  if (kind === 'deer') for (const z of [1, -1]) { const a = V(hx - H * 0.15, hy + H * 0.6, z * H * 0.3), b = V(hx - H * 0.5, hy + H * 2.1, z * H * 1.1); bone(a, b, H * 0.1, H * 0.05, dark, neck); bone(a.clone().lerp(b, 0.45), V(hx + H * 0.55, hy + H * 1.7, z * H * 0.95), H * 0.07, H * 0.03, dark, neck); bone(b, V(hx + H * 0.05, hy + H * 2.7, z * H * 1.35), H * 0.05, H * 0.02, dark, neck); }
  if (kind === 'ox') for (const z of [1, -1]) { const m = new THREE.MeshStandardMaterial({ color: 0xe4d8c0, roughness: 0.5 }); bone(V(hx - H * 0.1, hy + H * 0.55, z * H * 0.55), V(hx, hy + H * 0.8, z * H * 1.45), H * 0.16, H * 0.1, m, neck); bone(V(hx, hy + H * 0.8, z * H * 1.45), V(hx + H * 0.35, hy + H * 1.5, z * H * 1.55), H * 0.1, H * 0.02, m, neck); }
  if (kind === 'horse') for (let i = 0; i < 8; i++) { const k = i / 7, q = ball(tip.x * k - K.nr * 0.8, tip.y * k + K.nr * 0.5, 0, K.nr * 0.55, K.nr * 0.95, K.nr * 0.28, dark, neck); q.rotation.z = -0.6; }
  if (kind === 'giraffe') { const r = rng(5); for (let i = 0; i < 46; i++) { const a = r() * 6.283, x = (r() - 0.5) * K.len * 0.9, k = Math.sqrt(1 - Math.pow(x / (K.len * 0.55), 2)); ball(x, top + Math.sin(a) * K.h * 0.47 * k, Math.cos(a) * K.w * 0.47 * k, 0.085, 0.07, 0.085, dark); } for (let i = 1; i < 8; i++) { const k = i / 8, a = i * 2.4; ball(tip.x * k + Math.cos(a) * 0.02, tip.y * k, Math.sin(a) * K.nr * 0.95, 0.08, 0.095, 0.06, dark, neck); } for (const z of [1, -1]) bone(V(hx - H * 0.15, hy + H * 0.6, z * H * 0.3), V(hx - H * 0.25, hy + H * 1.45, z * H * 0.34), H * 0.09, H * 0.1, dark, neck); }
  if (kind === 'sheep') { const r = rng(9); for (let i = 0; i < 70; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u); ball(q * Math.cos(a) * K.len * 0.5, top + u * K.h * 0.5 + 0.03, q * Math.sin(a) * K.w * 0.5, 0.12, 0.11, 0.12); } }
  // tail
  const tail = new THREE.Group(); tail.position.set(-K.len * 0.5, top + K.h * 0.18, 0); body.add(tail);
  const hang = kind === 'rabbit' || kind === 'sheep' ? 0.14 : K.leg * 0.62;
  if (kind === 'rabbit') ball(-0.04, 0, 0, 0.09, 0.09, 0.09, coat, tail);
  else { bone(V(0, 0, 0), V(-hang * 0.32, -hang, 0), K.lr * 0.55, K.lr * 0.22, coat, tail); if (kind === 'lion' || kind === 'horse' || kind === 'ox' || kind === 'giraffe') ball(-hang * 0.36, -hang * 1.08, 0, K.lr * 0.7, K.lr * 1.7, K.lr * 0.7, dark, tail); }
  // legs: hip and knee
  const legs = [];
  for (const [x, z] of [[0.31, 1], [0.31, -1], [-0.31, 1], [-0.31, -1]]) {
    const hip = new THREE.Group(); hip.position.set(x * K.len, K.leg + K.h * 0.14, z * K.w * 0.27); root.add(hip);
    const half = (K.leg + K.h * 0.14) / 2, knee = new THREE.Group(); knee.position.y = -half;
    bone(V(0, 0.04, 0), V(0, -half, 0), K.lr * 1.55, K.lr, coat, hip); hip.add(knee);
    bone(V(0, 0, 0), V(0, -half + K.lr * 0.5, 0), K.lr, K.lr * 0.82, kind === 'sheep' ? dark : coat, knee);
    ball(K.lr * 0.22, -half + K.lr * 0.45, 0, K.lr * 1.2, K.lr * 0.55, K.lr * 1.05, kind === 'elephant' ? coat : dark, knee);
    legs.push({ hip, knee });
  }
  root.scale.setScalar(s);
  // walk(t, graze): graze 0..1 lowers the head to the grass
  const walk = (t, graze = 0, speed = 3.2) => {
    legs.forEach((l, i) => { const ph = t * speed + [0, Math.PI, Math.PI * 1.5, Math.PI * 0.5][i]; l.hip.rotation.z = Math.sin(ph) * 0.3 * (1 - graze); l.knee.rotation.z = -Math.max(0, Math.cos(ph)) * 0.5 * (1 - graze); });
    const low = kind === 'giraffe' ? 1.5 : kind === 'elephant' ? 0.25 : 1.15;
    neck.rotation.z = -graze * low + Math.sin(t * speed * 2) * 0.035 * (1 - graze) + Math.sin(t * 0.9) * 0.04;
    body.position.y = Math.abs(Math.sin(t * speed)) * 0.025 * (1 - graze);
    tail.rotation.x = Math.sin(t * 2.2) * 0.3;
  };
  walk(0);
  return { root, walk };
}

// ---------- birds and sea creatures ----------
function wingGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.16); s.quadraticCurveTo(0.55, 0.3, 1.25, 0.02); s.quadraticCurveTo(0.7, 0.0, 0.5, -0.13); s.quadraticCurveTo(0.2, -0.16, 0, -0.12);
  const g = new THREE.ShapeGeometry(s, 8); g.rotateX(-Math.PI / 2);
  return g;
}
// a soaring bird facing +x
export function bird(color = 0x2a2018, s = 1) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), wg = wingGeo();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), m); body.scale.set(2.6, 0.75, 0.8); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), m); head.position.set(0.38, 0.05, 0); g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 3), m); tail.rotation.z = -Math.PI / 2; tail.scale.z = 1.6; tail.position.x = -0.44; tail.scale.x = 0.25; g.add(tail);
  const side = (k) => { const pv = new THREE.Group(), w = new THREE.Mesh(wg, m); w.rotation.y = -k * Math.PI / 2; w.scale.z = k; pv.add(w); g.add(pv); return pv; };
  const l = side(1), r = side(-1);
  g.scale.setScalar(s);
  return { g, flap: (a) => { l.rotation.x = -a; r.rotation.x = a; } };
}
const lathe = (profile, mat) => { const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(y, x)), 24); g.rotateZ(-Math.PI / 2); return new THREE.Mesh(g, mat); };
function fluke(mat, s) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.quadraticCurveTo(-0.35, 0.28, -0.75, 1); sh.quadraticCurveTo(-0.9, 0.35, -0.55, 0); sh.quadraticCurveTo(-0.9, -0.35, -0.75, -1); sh.quadraticCurveTo(-0.35, -0.28, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 8); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.scale.setScalar(s);
  return m;
}
// whale and dolphin, nose towards +x, about len units long
export function swimmer(kind = 'whale', len = 7) {
  const whale = kind === 'whale', k = len / 7;
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: whale ? 0x2c4258 : 0x59788e, roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide });
  const belly = new THREE.MeshStandardMaterial({ color: 0xc8d4dc, roughness: 0.45 });
  const prof = whale ? [[-3.5, 0.05], [-2.8, 0.22], [-1.7, 0.62], [-0.4, 1.0], [0.9, 1.08], [2.2, 0.95], [3.1, 0.62], [3.5, 0.02]] : [[-3.5, 0.05], [-2.6, 0.2], [-1.2, 0.55], [0.4, 0.72], [1.7, 0.6], [2.45, 0.36], [2.75, 0.17], [3.5, 0.03]];
  const body = lathe(prof, skin); g.add(body);
  const under = lathe(prof.map(([x, y]) => [x * 0.92, y * 0.9]), belly); under.position.set(0.15, -0.2, 0); g.add(under);
  const tail = new THREE.Group(); tail.position.x = -3.35; tail.add(fluke(skin, whale ? 1.25 : 0.95)); g.add(tail);
  for (const z of [1, -1]) { const f = fluke(skin, whale ? 1.2 : 0.65); f.scale.z *= 0.35; f.position.set(0.9, -0.55, z * 0.75); f.rotation.set(z * 0.5, z * 0.85, 0); g.add(f); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x05080a })); eye.position.set(whale ? 2.45 : 1.9, 0.1, z * (whale ? 0.88 : 0.55)); g.add(eye); }
  if (!whale) { const fin = new THREE.Shape(); fin.moveTo(0.5, 0); fin.quadraticCurveTo(0.05, 0.75, -0.55, 0.85); fin.quadraticCurveTo(-0.3, 0.45, -0.45, 0); const f = new THREE.Mesh(new THREE.ShapeGeometry(fin, 8), skin); f.position.set(0, 0.62, 0); g.add(f); }
  g.scale.setScalar(k);
  return { g, swim: (t) => { tail.rotation.z = Math.sin(t * (whale ? 1.6 : 5)) * 0.35; } };
}
// spray thrown up where something breaks the surface: call with a 0..1 age
export function splash(scene, n = 220, seed = 81) {
  const r = rng(seed), d = Array.from({ length: n }, () => ({ a: r() * 6.283, v: 0.3 + r(), u: 0.5 + r() }));
  const pts = cloud(n, () => {}, { size: 0.34, color: 0xeaf4ff, op: 0 });
  scene.add(pts);
  return (x, z, k, s = 1, spread = 1) => {
    const on = k > 0 && k < 1;
    pts.visible = on;
    if (!on) return;
    const p = pts.geometry.attributes.position;
    d.forEach((q, i) => p.setXYZ(i, x + Math.cos(q.a) * q.v * k * 2.4 * s * spread, Math.max(0.03, (q.u * k * 5 - k * k * 5.2) * s), z + Math.sin(q.a) * q.v * k * 2.4 * s * spread));
    p.needsUpdate = true; pts.material.opacity = (1 - k) * 0.9;
  };
}
export const blend = (a, b, k) => col(a).lerp(col(b), clamp(k));
export const arc = (k) => Math.sin(clamp(k) * Math.PI);
export { lerp };

// Standing on Nibiru: the cities you can walk and fly through. This file holds what they share (the sky, the light, the
// hours of the day and walking); each city is built in the city folder, the first time you travel to it.
import * as THREE from 'three';
import { V, clamp, city, SMALL } from './city/kit.js';
import { skyDome, HOURS, MOON_DIR } from './city/sky.js';
import { buildCapital } from './city/capital.js';
import { LANDS } from './city/lands.js';
import { buildSkyport } from './city/skyport.js';

const BUILD = { anu: buildCapital, ...LANDS, skyport: buildSkyport };
const EYE = 2.3;

export function createGround(renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, 0.3, 9000);
  camera.rotation.order = 'YXZ';
  const sky = skyDome();
  scene.add(sky.mesh);
  scene.fog = new THREE.Fog(0x806080, 400, 2800);
  const sun = new THREE.DirectionalLight(0xffc090, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(SMALL ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 1800 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.7;
  scene.add(sun, sun.target);
  const air = new THREE.HemisphereLight(0xb4a4ee, 0x8a5a44, 1);
  scene.add(air);

  // the glass and metal of the cities mirror the sky of the moment
  const pmrem = new THREE.PMREMGenerator(renderer), mirrored = new THREE.Scene();
  mirrored.add(new THREE.Mesh(sky.mesh.geometry, sky.mat));
  let mirror = null;

  const built = new Map(), lightFrom = V(0, 1, 0);
  const me = { x: 0, z: 0, y: EYE, feet: 0, yaw: 0, pitch: 0.17 };
  let place = null, placeId = '', hour = 'day', flying = false;

  function setTime(name) {
    hour = HOURS[name] ? name : 'day';
    const mood = { ...HOURS[hour], ...place.sky?.all, ...place.sky?.[hour] };
    const [elev, azim] = mood.sun;
    const dir = V(Math.sin(azim) * Math.cos(elev), Math.sin(elev), Math.cos(azim) * Math.cos(elev));
    const u = sky.u;
    u.uSun.value.copy(dir);
    u.uZenith.value.setRGB(...mood.zenith); u.uHorizon.value.setRGB(...mood.horizon); u.uUnder.value.setRGB(...mood.under); u.uSunCol.value.setRGB(...mood.sunCol);
    u.uStars.value = mood.stars; u.uAurora.value = mood.aurora; u.uMoon.value = mood.moon || 1;
    // at night the light comes from the larger moon
    lightFrom.copy(elev < 0 ? MOON_DIR : dir).normalize();
    sun.color.setRGB(...mood.sunCol); sun.intensity = mood.light;
    air.color.set(mood.sky); air.groundColor.set(mood.ground); air.intensity = mood.amb;
    scene.fog.color.setRGB(...mood.fog);
    [scene.fog.near, scene.fog.far] = place.fog || [400, 2800];
    city.uLamps.value = mood.lamps;
    place.setMood?.(mood);
    const old = mirror;
    mirror = pmrem.fromScene(mirrored, 0.012, 1, 5000);
    scene.environment = mirror.texture;
    scene.environmentIntensity = mood.env;
    old?.dispose();
  }

  const blocked = (x, z) => Math.hypot(x, z) > place.limit || place.blocked(x, z);

  // start where visitors arrive in this city
  function arrive() {
    Object.assign(me, { yaw: 0, pitch: 0.17 }, place.arrive);
    me.feet = place.floor(me.x, me.z);
    me.y = me.feet + EYE;
    flying = false;
    camera.fov = 68;
    camera.updateProjectionMatrix();
  }

  // travel to another city, building it the first time
  function go(id, name = hour) {
    if (!BUILD[id]) id = 'anu';
    hour = name;
    if (!built.has(id)) built.set(id, BUILD[id]({ sky: sky.u }));
    if (place) scene.remove(place.group);
    place = built.get(id); placeId = id;
    scene.add(place.group);
    arrive();
    setTime(hour);
  }

  let leftFromInside = false; // flying must not be a way over a garden wall

  // keys: { forward, back, left, right, turnL, turnR, up, down, run }
  function update(dt, t, keys) {
    sky.u.uTime.value = t; city.uTime.value = t;
    const speed = (flying ? 70 : 9) * (keys.run ? 2.8 : 1);
    me.yaw += ((keys.turnL ? 1 : 0) - (keys.turnR ? 1 : 0)) * dt * 1.7;
    const f = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0), s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (f || s) {
      const len = Math.hypot(f, s), step = (speed * dt) / len;
      const dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * step, dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * step;
      // move in small pieces, sliding along whatever is in the way
      const parts = Math.ceil(Math.hypot(dx, dz) / 0.45) || 1;
      for (let i = 0; i < parts; i++) {
        for (const [ax, az] of [[dx / parts, 0], [0, dz / parts]]) {
          const nx = me.x + ax, nz = me.z + az;
          if (flying) { if (Math.hypot(nx, nz) < place.limit) { me.x = nx; me.z = nz; } continue; }
          const h = place.floor(nx, nz);
          if (!blocked(nx, nz) && h - me.feet < 1.7 && me.feet - h < 3.2) { me.x = nx; me.z = nz; me.feet = h; }
        }
      }
    }
    if (flying) {
      me.y += ((keys.up ? 1 : 0) - (keys.down ? 1 : 0)) * speed * dt;
      me.y = clamp(me.y, place.floor(me.x, me.z) + EYE, 900);
      me.feet = place.floor(me.x, me.z);
    } else {
      me.y += (me.feet + EYE - me.y) * (1 - Math.exp(-dt * 12));
    }
    camera.position.set(me.x, me.y, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    city.eye.copy(camera.position);
    sky.mesh.position.copy(camera.position);
    // the sharp shadows follow the visitor, moving in whole steps so that they do not shimmer
    sun.target.position.set(Math.round(me.x / 8) * 8, 0, Math.round(me.z / 8) * 8);
    sun.position.copy(lightFrom).multiplyScalar(900).add(sun.target.position);
    place.update(t, dt);
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  return {
    scene, camera, me, update, setTime, go, arrive,
    get flying() { return flying; },
    get placeId() { return placeId; },
    get holy() { return place?.holy?.() || 0; }, // how far inside a holy place the visitor is, 0 to 1
    fly(on) {
      flying = on;
      if (!on) { // land where you are, or beside whatever is below; a walled garden is entered by its door
        if (place.garden?.inside(me.x, me.z) && !leftFromInside) { Object.assign(me, place.garden.door); me.feet = place.floor(me.x, me.z); return; }
        let x = me.x, z = me.z;
        for (let i = 0; i < 4000 && blocked(x, z); i++) { x = me.x + Math.cos(i * 0.7) * i * 0.2; z = me.z + Math.sin(i * 0.7) * i * 0.2; }
        if (blocked(x, z)) { arrive(); return; }
        me.x = x; me.z = z; me.feet = place.floor(x, z);
      } else { leftFromInside = !!place.garden?.inside(me.x, me.z); me.y += 40; }
    },
    // what can be tapped at a point on the screen: { item } for a picture tablet, { god } for a great god, { ufo } for a craft, or nothing
    pick(x, y) {
      if (!place.pickables) return null;
      ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(place.pickables, false)[0];
      return hit && hit.distance < (hit.object.userData.reach || 120) ? hit.object.userData : null; // craft in the sky can be tapped from further
    },
  };
}

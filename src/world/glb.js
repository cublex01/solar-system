// Loads a model from its small copy (models/<name>.glb.gz, made by tools/shrink.py), and from the full file if the
// small one is missing or cannot be read. Used just like GLTFLoader's load().
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function small(url) {
  const res = await fetch(url + '.gz');
  if (!res.ok) throw new Error(`${res.status} for ${url}.gz`);
  const data = await res.arrayBuffer(), head = new Uint8Array(data, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return data;   // a server may have unzipped it on the way
  return new Response(new Response(data).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export const loads = { total: 0, done: 0 };   // how many models have been asked for and how many have arrived (or failed): for loading screens
export function loadModel(url, loaded, onProgress, failed = () => {}) {
  loads.total++;
  const onLoad = (g) => { try { loaded(g); } finally { loads.done++; } }, onError = (e) => { loads.done++; failed(e); };
  const loader = new GLTFLoader(), whole = () => loader.load(url, onLoad, undefined, onError);
  small(url).then((data) => loader.parse(data, url.slice(0, url.lastIndexOf('/') + 1), onLoad, whole), whole);
}

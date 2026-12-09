import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { glassMat, makeSnowman } from './common.js';

const SNOW_H = 4.3;

function snowGlass(dark) {
  return glassMat({
    transparent: true, thickness: 1.4, ior: 1.5, roughness: 0.02, iridescence: 0.55, clearcoat: 0.4,
    envMapIntensity: dark ? 0.6 : 1.0, color: dark ? 0xe9f3ff : 0xf4f9ff,
    // three r180+ tints transmission much more strongly than the r169 prototype, so the tint is kept faint here
    attenuationColor: new THREE.Color(dark ? 0xbfe2ff : 0xadd0f0), attenuationDistance: dark ? 6 : 6.5,
  });
}

/* Load a .glb snowman, normalise it (height 4.3, centred), glass body + coloured accessories by material name. */
export async function loadSnowman(url, { dark = false, rotY = 0 } = {}) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);   // models are meshopt-compressed (~4x smaller)
  const model = gltf.scene;
  model.rotation.y = rotY; model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = SNOW_H / size.y;
  model.scale.setScalar(s); model.position.set(-c.x * s, -c.y * s, -c.z * s);
  const root = new THREE.Group(); root.add(model);
  const glass = snowGlass(dark), mats = [glass];
  const pal = { Coal: [0x0b0c10, 0.35, 1], Hat: [0x0c1018, 0.3, 1], Carrot: [0xff7a2e, 0.5, 0], Band: [0x8fd6ff, 0.25, 1], Scarf: [0xff6f66, 0.85, 0], Wood: [0x3a2618, 0.8, 0] };
  model.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.material && o.material.name || '').replace(/\.\d+$/, '');
    if (pal[n]) { const m = new THREE.MeshPhysicalMaterial({ color: pal[n][0], roughness: pal[n][1], clearcoat: pal[n][2], transparent: true }); o.material = m; mats.push(m); }
    else o.material = glass;
    if (o.geometry && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();
  });
  return { root, mats, glass, source: url };
}

/* Used when the .glb can't load (e.g. double-clicked file:// copy). */
export function fallbackSnowman({ dark = false } = {}) {
  const glass = snowGlass(dark), root = new THREE.Group();
  const sm = makeSnowman(glass, { band: 0x8fd6ff }); root.add(sm);
  const mats = []; root.traverse((o) => { if (o.isMesh && !mats.includes(o.material)) { o.material.transparent = true; mats.push(o.material); } });
  return { root, mats, glass, source: 'procedural' };
}

/* Area-weighted points on the model's surface; part = 0 base, 1 torso, 2 head (by height). */
export function sampleModel(root, n, cuts = [0.42, 0.66]) {
  root.updateMatrixWorld(true);
  const ms = []; root.traverse((o) => o.isMesh && ms.push(o));
  const S = ms.map((m) => { const s = new MeshSurfaceSampler(m).build(); const d = s.distribution; return { m, s, area: d[d.length - 1] * m.matrixWorld.getMaxScaleOnAxis() ** 2 }; });
  const cum = []; let acc = 0; S.forEach((x) => { acc += x.area; cum.push(acc); });
  const box = new THREE.Box3().setFromObject(root), y0 = box.min.y, hh = box.max.y - box.min.y;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), part = new Float32Array(n);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (let i = 0; i < n; i++) {
    const r = Math.random() * acc; let k = 0; while (k < cum.length - 1 && r > cum[k]) k++;
    const x = S[k]; x.s.sample(p, q); p.applyMatrix4(x.m.matrixWorld); nm.getNormalMatrix(x.m.matrixWorld); q.applyMatrix3(nm).normalize();
    pos.set([p.x, p.y, p.z], i * 3); nrm.set([q.x, q.y, q.z], i * 3);
    const f = (p.y - y0) / hh; part[i] = f > cuts[1] ? 2 : f > cuts[0] ? 1 : 0;
  }
  return { pos, nrm, part };
}

/* Glass shards on the model's surface (cheap non-transmissive glass so hundreds stay smooth). */
export function makeShards(sample, { count = 700, dark = false } = {}) {
  const geo = new THREE.CylinderGeometry(0.17, 0.17, 0.035, 3); geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({
    color: dark ? 0xdff4ff : 0x9fcaf2, metalness: 0.1, roughness: 0.06, transparent: true, opacity: dark ? 0.6 : 0.82,
    iridescence: 0.8, iridescenceIOR: 1.3, clearcoat: 1, envMapIntensity: dark ? 1.4 : 1.9, side: THREE.DoubleSide, flatShading: true, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.frustumCulled = false;
  const Z = new THREE.Vector3(0, 0, 1), d = { rest: [], qRest: [], dir: [], axis: [], seed: [], part: [], qFace: [] };
  const step = Math.max(1, Math.floor(sample.part.length / count));
  for (let i = 0; i < count; i++) {
    const j = (i * step) % sample.part.length;
    const r = new THREE.Vector3(sample.pos[j * 3], sample.pos[j * 3 + 1], sample.pos[j * 3 + 2]);
    const n = new THREE.Vector3(sample.nrm[j * 3], sample.nrm[j * 3 + 1], sample.nrm[j * 3 + 2]);
    d.rest.push(r); d.part.push(sample.part[j]); d.seed.push(Math.random());
    d.qRest.push(new THREE.Quaternion().setFromAxisAngle(n, Math.random() * 6.283).multiply(new THREE.Quaternion().setFromUnitVectors(Z, n)));
    const out = new THREE.Vector3(r.x, r.y * 0.4, r.z).normalize().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(1.1)).normalize();
    d.dir.push(out.multiplyScalar(2.5 + Math.random() * 6.5));
    d.axis.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
    d.qFace.push(new THREE.Quaternion().setFromAxisAngle(Z, (Math.random() - 0.5) * 1.2));
  }
  return { mesh, mat, d, count };
}

/* point on a rounded-rectangle outline, u in 0..1 */
export function rectPerimeter(u, w, h, out) {
  const P = 2 * (w + h); let s = (u % 1) * P;
  if (s < w) return out.set(-w / 2 + s, h / 2, 0); s -= w;
  if (s < h) return out.set(w / 2, h / 2 - s, 0); s -= h;
  if (s < w) return out.set(w / 2 - s, -h / 2, 0); s -= w;
  return out.set(-w / 2, -h / 2 + s, 0);
}

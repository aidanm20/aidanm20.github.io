/* "New" shatter: the glass snowman is pre-fractured (Blender Voronoi cells) into ~120 real chunks.
   All chunks are merged into ONE mesh and animated on the GPU, so assembled it is indistinguishable from the
   intact snowman — no swap — and breaking it apart is a single draw call even with transmission glass.
   Accessories (hat, scarf, face, buttons, arms) stay whole and fly off as rigid groups.

   Per-part progress k (x = base, y = torso, z = head) drives the burst; uM pulls the chunks onto the first
   card's outline (transition A); uGlintA/uGlintY sweep a light across the glass just before it breaks. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { glassMat } from './common.js';

const SNOW_H = 4.3;

function toFloat(attr) {   // meshopt quantizes to int16; un-quantize before transforming
  const out = new Float32Array(attr.count * attr.itemSize);
  for (let i = 0; i < attr.count; i++) for (let c = 0; c < attr.itemSize; c++) out[i * attr.itemSize + c] = attr.getComponent(i, c);
  return new THREE.BufferAttribute(out, attr.itemSize);
}

const normOf = (model) => {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = SNOW_H / size.y;
  return new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
};

/* url = the fractured chunks; intactUrl = the uncut snowman, shown while it's whole (the re-cut surface catches
   tiny seam glints), swapped for the chunks under the crack + glint */
export async function loadFractured(url, intactUrl) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [gltf, intact] = await Promise.all([loader.loadAsync(url), intactUrl ? loader.loadAsync(intactUrl) : null]);
  const model = gltf.scene;
  const norm = normOf(model);

  /* ---- merge every chunk into one geometry with per-chunk attributes ---- */
  // a chunk = its outer glass surface + its flat cut faces (material "Cap"), possibly split into 2 primitives
  const pieces = [], acc = [], byId = {};
  model.traverse((o) => {
    if (!o.isMesh) return;
    let p = o, id = null; while (p) { if (/^Piece_/.test(p.name)) { id = p.name; break; } p = p.parent; }
    if (!id) { acc.push(o); return; }
    (byId[id] ||= { id, node: p, prims: [] }).prims.push({ m: o });
  });
  Object.values(byId).forEach((x) => pieces.push(x));
  const partCenters = [new THREE.Vector3(0, -1.15, 0), new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 0.98, 0)];
  let total = 0; const geos = [];
  pieces.forEach((pc, pi) => {
    const cen = pc.node.getWorldPosition(new THREE.Vector3()).applyMatrix4(norm);
    const part = +pc.id.split('_')[1] || 0;
    const dir = cen.clone().sub(partCenters[part]); dir.y *= 0.45;
    dir.normalize().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.9)).normalize();
    const seed = Math.random(), u = (pi + Math.random() * 0.5) / pieces.length;
    pc.prims.forEach(({ m }) => {
      let g = m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.setAttribute('position', toFloat(g.attributes.position)); g.setAttribute('normal', toFloat(g.attributes.normal));
      if (g.index) g = g.toNonIndexed();   // group ranges (index ranges) now map 1:1 onto vertex ranges
      // which triangles are cut faces? either the whole mesh uses "Cap", or it's a multi-material mesh with groups
      const isCap = (mt) => /^Cap/.test((mt && mt.name) || '');
      const capFlags = new Float32Array(g.attributes.position.count);
      if (Array.isArray(m.material)) (m.geometry.groups || []).forEach((gr) => { if (isCap(m.material[gr.materialIndex])) capFlags.fill(1, gr.start, Math.min(capFlags.length, gr.start + gr.count)); });
      else if (isCap(m.material)) capFlags.fill(1);
      g.clearGroups();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(norm, m.matrixWorld));
      const n = g.attributes.position.count; total += n;
      const C = new Float32Array(n * 3), R = new Float32Array(n * 4), P = new Float32Array(n * 2), K = capFlags;
      for (let i = 0; i < n; i++) { C.set([cen.x, cen.y, cen.z], i * 3); R.set([dir.x, dir.y, dir.z, seed], i * 4); P.set([part, u], i * 2); }
      g.setAttribute('aCenter', new THREE.BufferAttribute(C, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(R, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(P, 2)); g.setAttribute('aCap', new THREE.BufferAttribute(K, 1));
      geos.push(g);
    });
  });
  const merged = mergeAll(geos);

  const mat = glassMat({ transparent: true, thickness: 1.4, ior: 1.5, roughness: 0.02, iridescence: 0.55, clearcoat: 0.4, envMapIntensity: 1.0, color: 0xf4f9ff,
    attenuationColor: new THREE.Color(0xadd0f0), attenuationDistance: 6.5 });
  const U = { uK: { value: new THREE.Vector3() }, uT: { value: 0 }, uM: { value: 0 }, uShrink: { value: 0 }, uShiver: { value: 0 },
    uCardS: { value: 1 }, uCardY: { value: 0.9 }, uGlintA: { value: 0 }, uGlintY: { value: 3 }, uCrack: { value: 0 } };
  mat.customProgramCacheKey = () => 'fractured-glass-v2';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aCenter; attribute vec4 aRand; attribute vec2 aPart; attribute float aCap; varying float vCapHide;
        uniform vec3 uK; uniform float uT, uM, uShrink, uShiver, uCardS, uCardY, uCrack;
        varying vec3 vWPos;
        mat3 rotAxis(vec3 a, float t){ float c=cos(t), s=sin(t), oc=1.0-c;
          return mat3(oc*a.x*a.x+c, oc*a.x*a.y+a.z*s, oc*a.z*a.x-a.y*s,  oc*a.x*a.y-a.z*s, oc*a.y*a.y+c, oc*a.y*a.z+a.x*s,  oc*a.z*a.x+a.y*s, oc*a.y*a.z-a.x*s, oc*a.z*a.z+c); }
        vec3 perim(float u, vec2 wh){ float P=2.0*(wh.x+wh.y), d=fract(u)*P;
          if(d<wh.x) return vec3(-wh.x*0.5+d, wh.y*0.5, 0.); d-=wh.x;
          if(d<wh.y) return vec3(wh.x*0.5, wh.y*0.5-d, 0.); d-=wh.y;
          if(d<wh.x) return vec3(wh.x*0.5-d, -wh.y*0.5, 0.); d-=wh.x;
          return vec3(-wh.x*0.5, -wh.y*0.5+d, 0.); }`)
      .replace('#include <beginnormal_vertex>', `
        float kk = (aPart.x < 0.5 ? uK.x : (aPart.x < 1.5 ? uK.y : uK.z));
        float kc = kk + uCrack;                                     // tiny crack gap before the burst
        vCapHide = aCap * (1.0 - smoothstep(0.0005, 0.004, kc));   // cut faces stay invisible while assembled
        float ang = kk*(2.2+aRand.w*5.0) + uT*(aRand.w-0.5)*kk*1.1;
        mat3 Rm = rotAxis(normalize(aRand.xyz + vec3(0.31,0.7,0.2)), ang*(1.0-uM));
        vec3 objectNormal = Rm * normal;`)
      .replace('#include <begin_vertex>', `
        vec3 local = (position - aCenter) * (1.0 - uShrink);
        float ke = 1.0 - exp(-4.0*kc);                             // fast burst, then it slows and floats
        vec3 transformed = Rm*local + aCenter + aRand.xyz*(0.05 + 2.4 + aRand.w*5.0)*ke
          + vec3(sin(uT*0.4+aRand.w*30.0)*0.45, cos(uT*0.3+aRand.w*20.0)*0.35, 0.0)*kk
          + uShiver*0.02*vec3(sin(uT*83.0+aRand.w*50.0), cos(uT*71.0+aRand.w*40.0), 0.0);
        if (uM > 0.001) {
          vec3 tgt = perim(aPart.y, vec2(2.75, 3.77)*uCardS); tgt.y += uCardY; tgt.z = 0.15 + (aRand.w-0.5)*0.12;
          transformed = mix(transformed, tgt + local*0.35, uM);
        }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uGlintA, uGlintY; varying vec3 vWPos; varying float vCapHide;`)
      .replace('#include <clipping_planes_fragment>', `if (vCapHide > 0.5) discard;
        #include <clipping_planes_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float gl = smoothstep(0.22, 0.0, abs(vWPos.y - uGlintY + vWPos.x*0.35));
        totalEmissiveRadiance += vec3(0.85, 0.95, 1.0) * gl * uGlintA * 1.6;`);
  };
  const glassMesh = new THREE.Mesh(merged, mat); glassMesh.frustumCulled = false;

  /* ---- accessories: rigid groups that fly with their part ---- */
  const root = new THREE.Group(); root.add(glassMesh);

  /* ---- the uncut glass body (accessories come from the fractured file, so only the snow) ---- */
  let whole = null;
  if (intact) {
    const im = intact.scene, inorm = normOf(im);
    const wmat = glassMat({ transparent: true, thickness: 1.4, ior: 1.5, roughness: 0.02, iridescence: 0.55, clearcoat: 0.4, envMapIntensity: 1.0, color: 0xf4f9ff,
      attenuationColor: new THREE.Color(0xadd0f0), attenuationDistance: 6.5 });
    whole = new THREE.Group();
    im.traverse((o) => {
      if (!o.isMesh || !/^Snow/.test((o.material && o.material.name) || '')) return;
      const m = new THREE.Mesh(o.geometry, wmat);
      new THREE.Matrix4().multiplyMatrices(inorm, o.matrixWorld).decompose(m.position, m.quaternion, m.scale);
      whole.add(m);
    });
    if (whole.children.length) root.add(whole); else whole = null;
  }
  const pal = { Coal: [0x0b0c10, 0.35, 1], Hat: [0x0c1018, 0.3, 1], Carrot: [0xff7a2e, 0.5, 0], Band: [0x8fd6ff, 0.25, 1], Scarf: [0xff6f66, 0.85, 0], Wood: [0x3a2618, 0.8, 0] };
  const groupOf = (name, x) => (/^Hat/.test(name) ? 'hat' : /^(Eye|Smile|Carrot|Scarf)/.test(name) ? 'face' : /^Button/.test(name) ? 'buttons' : /^(Arm|Twig|Finger)/.test(name) ? (x > 0 ? 'armR' : 'armL') : 'face');
  const groups = {};
  const mats = whole ? [mat, whole.children[0].material] : [mat];
  acc.forEach((m) => {
    const wc = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).applyMatrix4(norm);
    const key = groupOf(m.name, wc.x);
    const g = (groups[key] ||= { obj: new THREE.Group(), meshes: [] });
    const mesh = new THREE.Mesh(m.geometry); mesh.name = m.name;
    new THREE.Matrix4().multiplyMatrices(norm, m.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
    const nm = (m.material && m.material.name || '').replace(/\.\d+$/, '');
    const p = pal[nm] || pal.Coal; mesh.material = new THREE.MeshPhysicalMaterial({ color: p[0], roughness: p[1], clearcoat: p[2], transparent: true }); mats.push(mesh.material);
    g.meshes.push(mesh);
  });
  const PART = { hat: 2, face: 2, buttons: 1, armR: 1, armL: 1 };
  const rigid = Object.entries(groups).map(([key, g]) => {
    const box = new THREE.Box3(); g.meshes.forEach((m) => box.expandByObject(m));
    // pivot: shoulder for arms, brim centre for the hat, centre otherwise
    const piv = key === 'armR' ? new THREE.Vector3(box.min.x, box.min.y + 0.05, (box.min.z + box.max.z) / 2)
      : key === 'armL' ? new THREE.Vector3(box.max.x, box.min.y + 0.05, (box.min.z + box.max.z) / 2)
      : key === 'hat' ? new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2)
      : box.getCenter(new THREE.Vector3());
    g.obj.position.copy(piv); g.meshes.forEach((m) => { m.position.sub(piv); g.obj.add(m); });
    root.add(g.obj);
    const dir = piv.clone().sub(partCenters[PART[key]]); dir.y = Math.abs(dir.y) * 0.6 + 0.4; dir.normalize();
    return { key, obj: g.obj, base: piv.clone(), part: PART[key], dir, axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), seed: Math.random() };
  });

  return { root, glassMesh, whole, U, rigid, mats, merged, source: url, pieceCount: pieces.length, vertexCount: total };
}

function mergeAll(geos) {
  const names = ['position', 'normal', 'aCenter', 'aRand', 'aPart', 'aCap'];
  const count = geos.reduce((a, g) => a + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  names.forEach((nm) => {
    const size = geos[0].attributes[nm].itemSize, arr = new Float32Array(count * size); let off = 0;
    geos.forEach((g) => { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
    out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
  });
  return out;
}

/* ---- ice dust: a puff of fine frost that bursts out with each part ---- */
export function makeIceDust(geo, count = 1400) {
  const pos = geo.attributes.position, part = geo.attributes.aPart;
  const P = new Float32Array(count * 3), D = new Float32Array(count * 4), Q = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const j = (Math.random() * pos.count) | 0;
    P.set([pos.getX(j), pos.getY(j), pos.getZ(j)], i * 3);
    const d = new THREE.Vector3(pos.getX(j), pos.getY(j) * 0.3, pos.getZ(j)).normalize().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5)).normalize();
    D.set([d.x, d.y, d.z, Math.random()], i * 4); Q[i] = part.getX(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(D, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(Q, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uK: { value: new THREE.Vector3() }, uPR: { value: Math.min(devicePixelRatio, 1.5) } },
    vertexShader: `attribute vec4 aDir; attribute float aPart; uniform vec3 uK; uniform float uPR; varying float vA;
      void main(){ float k = aPart < 0.5 ? uK.x : (aPart < 1.5 ? uK.y : uK.z);
        float e = 1.0 - exp(-5.0*k); vec3 p = position + aDir.xyz * (0.6 + aDir.w*2.6) * e; p.y -= k*k*0.8;
        vA = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.15, 0.55, k)) * (0.4 + 0.6*aDir.w);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPR * (1.5 + aDir.w*2.5) * (11.0 / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(0.62, 0.78, 0.94, smoothstep(0.5,0.0,d)*vA); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return { points: pts, U: m.uniforms };
}

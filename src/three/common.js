import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { PROJECTS } from '../content';
export { PROJECTS };

/* ---------- materials ---------- */
export const glassMat = (o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({
  color: 0xffffff, transmission: 1, thickness: 1.6, roughness: 0.04, ior: 1.35,
  iridescence: 1, iridescenceIOR: 1.4, iridescenceThicknessMinimum: 150, iridescenceThicknessMaximum: 700,
  clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3,
  attenuationColor: new THREE.Color(0xcfe9ff), attenuationDistance: 4,
}, o));

export const iceMat = (o = {}) => glassMat(Object.assign({
  roughness: 0.4, thickness: 2.4, color: 0xeaf5ff, iridescence: 0.35,
  attenuationColor: new THREE.Color(0x9fd0ff), attenuationDistance: 2.2, clearcoat: 0.6,
}, o));

const solid = (c, r = 0.35) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 1, clearcoatRoughness: 0.2 });

/* ---------- snowman (3 spheres + hat/nose/eyes/buttons, split into groups so it can come apart) ---------- */
export function makeSnowman(mat, accent = {}) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = -1.15;
  root.add(inner);

  const bottom = new THREE.Group();
  bottom.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat));

  const mid = new THREE.Group();
  mid.position.y = 1.4;
  mid.add(new THREE.Mesh(new THREE.SphereGeometry(0.72, 64, 48), mat));
  [0.3, 0, -0.3].forEach((dy) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), solid(0x15151c, 0.2));
    b.position.set(0, dy, Math.sqrt(0.72 * 0.72 - dy * dy) - 0.01);
    mid.add(b);
  });

  const head = new THREE.Group();
  head.position.y = 2.35;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 48), mat));
  const hatM = solid(accent.hat ?? 0x15151c, 0.25);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 40), hatM); hat.position.y = 0.7;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 48), hatM); brim.position.y = 0.45;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.352, 0.1, 40), solid(accent.band ?? 0xff9ad5, 0.3)); band.position.y = 0.56;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 24), solid(accent.nose ?? 0xff8a3d, 0.4));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.03, 0.68);
  head.add(hat, brim, band, nose);
  [-0.17, 0.17].forEach((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), solid(0x111111, 0.2));
    e.position.set(x, 0.15, 0.45);
    head.add(e);
  });

  inner.add(bottom, mid, head);
  root.userData = { bottom, mid, head, midY: 1.4, headY: 2.35 };
  return root;
}

/* offset the three groups vertically (0 = assembled, 1 = fully exploded) */
export function explodeSnowman(sm, k) {
  const u = sm.userData;
  u.mid.position.y = u.midY + k * 0.9;
  u.head.position.y = u.headY + k * 1.8;
  u.head.rotation.y = k * 1.2;
  u.mid.rotation.y = -k * 0.8;
}

export function addEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
}

/* ---------- iridescent oil-on-water background (one fullscreen fragment shader) ---------- */
export function makeBackground({ dark = 0, hue = 0 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uHue: { value: hue }, uDark: { value: dark },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 }, uPastel: { value: 0.36 }, uDim: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.9999,1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime,uHue,uDark,uAspect,uPastel,uDim; uniform vec2 uMouse;
      vec3 pal(float t){ return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)+uHue)); }
      void main(){
        vec2 p=(vUv-0.5)*vec2(uAspect,1.0)*2.0;
        vec2 m=(uMouse-0.5)*vec2(uAspect,1.0)*2.0;
        float t=uTime*0.12;
        vec2 d=p-m; p+=d*0.35*exp(-dot(d,d)*2.5);
        for(int i=1;i<5;i++){ float fi=float(i);
          p+=vec2(0.55/fi*sin(fi*p.y*1.7+t*1.3+fi), 0.55/fi*cos(fi*p.x*1.7-t*1.1+fi*1.7)); }
        float v=0.5+0.5*sin(p.x*1.4+p.y*1.1+t*2.0);
        float band=fract(v*2.2+0.15*length(p));
        vec3 col=pal(band*0.85+0.1*sin(p.x+p.y));
        vec3 light=mix(vec3(1.0),col,uPastel); light=mix(light,vec3(1.0),0.1*smoothstep(0.7,1.0,v));
        vec3 darkc=col*col*0.55+vec3(0.015,0.02,0.05);
        vec3 c=mix(light,darkc,uDark);
        c*=1.0-0.18*dot(vUv-0.5,vUv-0.5)*2.0;
        c*=uDim;
        gl_FragColor=vec4(c,1.0);
      }`,
    depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, mat };
}

export function makeRenderer(canvas, { alpha = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}

export const mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 };
addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth; mouse.y = 1 - e.clientY / innerHeight; });
export function smoothMouse(k = 0.06) { mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k; }
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

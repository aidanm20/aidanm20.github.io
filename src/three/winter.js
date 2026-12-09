import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PROJECTS, glassMat, mouse, smoothMouse, lerp, clamp, smooth, addEnvironment } from './common.js';

export const bump = (x, c, w) => Math.max(0, 1 - Math.abs(x - c) / w);

export async function waitFonts(...specs) {
  await Promise.race([Promise.all(specs.map((s) => document.fonts.load(s))), new Promise((r) => setTimeout(r, 2500))]);
}

/* ---------- renderer / scene / camera / loop ---------- */
export function createStage(canvas, { exposure = 1.05, fov = 32, z = 11, maxDpr = 1.75 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, maxDpr));
  if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.6;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100); camera.position.set(0, 0, z);
  addEnvironment(renderer, scene);
  const view = { halfH: 0, halfW: 0, aspect: 1 }, listeners = [];
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    view.aspect = camera.aspect; view.halfH = z * Math.tan(THREE.MathUtils.degToRad(fov / 2)); view.halfW = view.halfH * view.aspect;
    listeners.forEach((f) => f(view));
  }
  addEventListener('resize', resize);
  const stage = {
    dispose() { removeEventListener('resize', resize); renderer.setAnimationLoop(null); renderer.dispose(); },
    renderer, scene, camera, view,
    onResize(f) { listeners.push(f); f(view); },
    run(fn) {
      const timer = new THREE.Timer(); let last = 0;
      renderer.setAnimationLoop((ts) => { timer.update(ts); const t = timer.getElapsed(); const dt = Math.min(0.05, t - last); last = t; smoothMouse(0.06); fn(t, dt); renderer.render(scene, camera); });
    },
  };
  resize(); return stage;
}

export function secProgress(el, y = scrollY) { const h = el.offsetHeight - innerHeight; return h <= 0 ? 0 : clamp((y - el.offsetTop) / h); }
export function getP(secs, y = scrollY) { const P = {}; for (const k in secs) P[k] = secProgress(secs[k], y); return P; }

/* shared timeline: what the snowman is doing at each point of the scroll */
export function phases(P, y = scrollY) {
  return {
    morph: smooth(0.35, 1, P.hero),
    split: smooth(0.1, 0.55, P.split) * (1 - smooth(0.8, 1, P.split)),
    carIn: smooth(0, 0.14, P.work) * (1 - smooth(0.9, 1, P.work)),
    spin: (y / innerHeight) * 0.9,
  };
}
let wLastIdx = -1; const wCache = {};
const wq = (s) => (wCache[s] ||= document.querySelector(s));
export function updateUI(P, idx) {
  const set = (s, o, y = 0) => { const e = wq(s); if (e) { e.style.opacity = o; e.style.transform = `translateY(${y}px)`; e.inert = o < 0.05; } };
  set('.hero-copy', 1 - smooth(0.05, 0.35, P.hero), -smooth(0, 0.4, P.hero) * 30);
  // fully up from 20% to 86% of the about section (was 30%–80% of a shorter section)
  set('.about-copy', smooth(0.04, 0.2, P.about) * (1 - smooth(0.86, 1, P.about)), (1 - smooth(0.04, 0.2, P.about)) * 30);
  document.querySelectorAll('.part').forEach((el, i) => el.classList.toggle('on', P.split > 0.1 + i * 0.2 && P.split < 0.97));
  set('.work-hud', smooth(0, 0.1, P.work) * (1 - smooth(0.92, 1, P.work)));
  set('.contact-copy', smooth(0, 0.45, P.contact), (1 - smooth(0, 0.45, P.contact)) * 30);
  if (idx !== wLastIdx) { wLastIdx = idx; dispatchEvent(new CustomEvent('deck:index', { detail: idx })); }
}

/* ---------- sky: night aurora or pale ice-day gradient ---------- */
export function makeSky({ day = 0, strength = 0.5 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDay: { value: day }, uStr: { value: strength }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.9999,1.0); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uTime,uDay,uStr,uAspect; uniform vec2 uMouse;
      void main(){
        vec2 p=(vUv-vec2(0.5,0.0))*vec2(uAspect,1.0); p.x+=(uMouse.x-0.5)*0.15;
        float t=uTime*0.07, cur=0.0;
        for(int i=0;i<3;i++){ float fi=float(i);
          float xx=p.x*(1.1+fi*0.5)+t*(1.0+fi*0.45)+sin(p.y*2.2+t*2.0+fi)*0.45;
          cur+=smoothstep(0.0,1.0,sin(xx*3.0+fi*2.1)*0.5+0.5)*(0.55-0.13*fi); }
        float vert=smoothstep(0.12,0.5,vUv.y)*(1.0-smoothstep(0.55,1.0,vUv.y));
        vec3 night=mix(vec3(0.012,0.02,0.05),vec3(0.03,0.07,0.15),vUv.y);
        vec3 aur=mix(vec3(0.15,0.9,0.7),vec3(0.55,0.38,0.95),clamp(vUv.y*1.2+sin(p.x+t)*0.2,0.0,1.0))*cur*vert;
        night+=aur*uStr;
        vec3 dayc=mix(vec3(0.96,0.985,1.0),vec3(0.76,0.87,0.96),vUv.y);
        dayc+=vec3(0.55,0.5,0.9)*cur*vert*uStr*0.12;
        vec3 c=mix(night,dayc,uDay); c*=1.0-0.2*dot(vUv-0.5,vUv-0.5)*2.0;
        gl_FragColor=vec4(c,1.0); }`,
    depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, mat, u: mat.uniforms, update(t, aspect) { mat.uniforms.uTime.value = t; mat.uniforms.uMouse.value.set(mouse.sx, mouse.sy); mat.uniforms.uAspect.value = aspect; } };
}

/* ---------- falling snow ---------- */
export function makeSnowfall({ count = 2500, light = false, size = 1, box = [18, 10, 9], color = null, alpha = 0.9 } = {}) {
  const seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uPR: { value: Math.min(devicePixelRatio, 1.75) }, uSize: { value: size }, uMouse: { value: new THREE.Vector2(99, 99) }, uBox: { value: new THREE.Vector3(...box) }, uColor: { value: new THREE.Color(color ?? (light ? 0x7ea6cf : 0xe8f4ff)) }, uAlpha: { value: alpha } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime,uWind,uPR,uSize,uAlpha; uniform vec2 uMouse; uniform vec3 uBox; varying float vA;
      void main(){ vec3 p; float sp=0.3+aSeed.w*0.5;
        p.y=uBox.y*0.5-mod(aSeed.y*uBox.y+uTime*sp,uBox.y);
        p.x=mod(aSeed.x*uBox.x+uWind*(0.4+aSeed.w)+sin(uTime*0.4+aSeed.z*30.0)*0.35,uBox.x)-uBox.x*0.5;
        p.z=(aSeed.z-0.7)*uBox.z;
        vec2 d=p.xy-uMouse; float l=length(d); p.xy+=normalize(d+vec2(1e-4))*exp(-l*l*1.5)*0.5;
        vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
        gl_PointSize=uPR*uSize*(1.2+aSeed.w*2.6)*(11.0/-mv.z); vA=uAlpha*(0.3+0.7*aSeed.w); }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor=vec4(uColor,smoothstep(0.5,0.0,d)*vA); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false;
  let windOff = 0;
  return { points, u: mat.uniforms, update(t, dt, windSpeed, view) { windOff += dt * windSpeed; mat.uniforms.uTime.value = t; mat.uniforms.uWind.value = windOff; if (view) mat.uniforms.uMouse.value.set((mouse.sx * 2 - 1) * view.halfW, (mouse.sy * 2 - 1) * view.halfH); } };
}

/* ---------- snowman sampled as points (also used for shards) ---------- */
export function sampleSnowman(n) {
  const parts = [[1, 0, 1, 0], [0.72, 1.4, 0.52, 1], [0.5, 2.35, 0.25, 2]], tot = 1.77;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), part = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i < n * 0.07) { const a = Math.random() * 6.283, y = 2.8 + Math.random() * 0.5; pos.set([0.34 * Math.cos(a), y - 1.15, 0.34 * Math.sin(a)], i * 3); nrm.set([Math.cos(a), 0, Math.sin(a)], i * 3); part[i] = 2; continue; }
    let r = Math.random() * tot, pi = 0; for (; pi < 2; pi++) { if (r < parts[pi][2]) break; r -= parts[pi][2]; }
    const [R, Y] = parts[pi]; let x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    pos.set([x * R, Y - 1.15 + y * R, z * R], i * 3); nrm.set([x, y, z], i * 3); part[i] = pi;
  }
  return { pos, nrm, part };
}

/* ---------- the name: particles that swirl/fall/blow into text, then become a snowman ---------- */
export function makeNameParticles({ text = 'AIDAN', font = '800 310px sans-serif', N = 22000, light = false, c1 = [0.7, 0.92, 1], c2 = [0.85, 0.8, 1], style = 0, scatter = 'ring', snowScale = 1, snowPos = [0, 0, 0], size = 1, alpha = 1, snowSample = null, crisp = false } = {}) {
  /* crisp (?name=crisp): text sampled every pixel, far less jitter, hard-edged dots (the soft look is crisp = false) */
  const step = crisp ? 1 : 2, jit = crisp ? 0.008 : 0.03, zJit = crisp ? 0.06 : 0.25;
  const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 460; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font; const m = g.measureText(text).width; const px = parseFloat(font.match(/(\d+)px/)[1]);
  g.font = font.replace(/\d+px/, Math.floor(px * Math.min(1, 1300 / m)) + 'px'); g.fillText(text, 700, 240);
  const d = g.getImageData(0, 0, cv.width, cv.height).data, tp = [];
  for (let y = 0; y < cv.height; y += step) for (let x = 0; x < cv.width; x += step) if (d[(y * cv.width + x) * 4 + 3] > 128) tp.push([(x / cv.width - 0.5) * 9.6, -(y / cv.height - 0.5) * 3.15]);
  const sm = snowSample || sampleSnowman(N);
  const aText = new Float32Array(N * 3), aSnow = new Float32Array(N * 3), aScat = new Float32Array(N * 3), aSeed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const t = tp[(Math.random() * tp.length) | 0] || [0, 0];
    aText.set([t[0] + (Math.random() - 0.5) * jit, t[1] + (Math.random() - 0.5) * jit, (Math.random() - 0.5) * zJit], i * 3);
    aSnow.set([sm.pos[i * 3] * snowScale + snowPos[0], sm.pos[i * 3 + 1] * snowScale + snowPos[1], sm.pos[i * 3 + 2] * snowScale + snowPos[2]], i * 3);
    const a = Math.random() * 6.283;
    if (scatter === 'ring') { const r = 3.2 + Math.pow(Math.random(), 1.6) * 3.4; aScat.set([Math.cos(a) * r, Math.sin(a) * r * 0.55, (Math.random() - 0.5) * 2.5 - 1], i * 3); }
    else if (scatter === 'wind') aScat.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8 - 1], i * 3);
    else aScat.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 7 - 1], i * 3);
    aSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aText', new THREE.BufferAttribute(aText, 3)); geo.setAttribute('aSnow', new THREE.BufferAttribute(aSnow, 3));
  geo.setAttribute('aScat', new THREE.BufferAttribute(aScat, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
  geo.setAttribute('aPart', new THREE.BufferAttribute(sm.part, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uIntro: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uRot: { value: 0 }, uScale: { value: 1 }, uPR: { value: Math.min(devicePixelRatio, crisp ? 2 : 1.75) }, uHard: { value: crisp ? 1 : 0 }, uMouse: { value: new THREE.Vector2(99, 99) }, uSplit: { value: 0 }, uPartOff: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uSize: { value: size }, uAlpha: { value: alpha }, uStyle: { value: style }, uStorm: { value: 0 }, uSpinScat: { value: scatter === 'ring' ? 1 : 0 }, uC1: { value: new THREE.Vector3(...c1) }, uC2: { value: new THREE.Vector3(...c2) } },
    vertexShader: `attribute vec3 aText; attribute vec3 aSnow; attribute vec3 aScat; attribute vec4 aSeed; attribute float aPart;
      uniform float uHard,uTime,uIntro,uA,uB,uRot,uScale,uPR,uSplit,uSize,uAlpha,uStyle,uStorm,uSpinScat; uniform vec2 uMouse; uniform vec3 uPartOff[3]; uniform vec3 uC1,uC2;
      varying vec3 vCol; varying float vA;
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
      void main(){
        vec3 snow=aSnow; snow.xz=rot(uRot)*snow.xz; snow+=uPartOff[int(aPart+0.5)]*uSplit;
        vec3 sc=aScat; sc.xy=mix(sc.xy,rot(uTime*0.12)*sc.xy,uSpinScat);
        vec3 p=mix(aText*vec3(uScale,uScale,1.0),snow,uA); p=mix(p,sc,uB);
        float k=1.0-uIntro;
        if(uStyle<0.5){ p.xy=rot(k*k*(7.0+aSeed.x*5.0))*p.xy*(1.0+k*(1.5+aSeed.y*3.5)); p.z+=(aSeed.z-0.5)*k*7.0; }
        else if(uStyle<1.5){ p.y+=k*(7.0+aSeed.x*9.0); p.x+=sin(aSeed.y*20.0+uTime*0.8)*k*1.8; p.z+=(aSeed.z-0.5)*k*5.0; }
        else { p.x-=k*(16.0+aSeed.x*12.0); p.y+=sin(aSeed.y*30.0+uTime*3.0)*k*1.2; p.z+=(aSeed.z-0.5)*k*5.0; }
        p.x+=uStorm*(aSeed.x-0.3)*7.0; p.y+=uStorm*sin(aSeed.y*20.0+uTime*4.0)*0.8;
        p+=0.025*(1.0-0.75*uHard*(1.0-uA))*vec3(sin(uTime*1.3+aSeed.x*30.0),cos(uTime*1.1+aSeed.y*30.0),sin(uTime+aSeed.z*30.0));
        vec2 d=p.xy-uMouse; float l=length(d); p.xy+=normalize(d+vec2(1e-4))*exp(-l*l*1.3)*0.7;
        vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
        gl_PointSize=uPR*uSize*(2.0+aSeed.w*2.4)*(11.0/-mv.z);
        vCol=mix(uC1,uC2,fract(aSeed.w*7.0+p.x*0.05+uTime*0.03));
        vA=uAlpha*(0.45+0.55*aSeed.w)*(0.75+0.25*sin(uTime*2.0+aSeed.z*40.0)); }`,
    // soft: alpha fades from the centre (fuzzy); hard: solid dot with a ~1px anti-aliased rim
    fragmentShader: `uniform float uHard; varying vec3 vCol; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
      float a=mix(smoothstep(0.5,0.0,d),1.0-smoothstep(0.36,0.5,d),uHard); gl_FragColor=vec4(vCol,a*mix(vA,min(1.0,vA*1.25),uHard)); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false;
  return { points, u: mat.uniforms, fit(view) { mat.uniforms.uScale.value = clamp((view.halfW * 2 * 0.84) / 9.6, 0.35, 1.2); },
    pointer(view, moved) { mat.uniforms.uMouse.value.set(moved ? (mouse.sx * 2 - 1) * view.halfW : 99, moved ? (mouse.sy * 2 - 1) * view.halfH : 99); } };
}
let _moved = false; addEventListener('pointermove', () => (_moved = true));
export const pointerMoved = () => _moved;

/* ---------- project carousel (placeholder covers; swap in Figma PNGs later) ---------- */
function coverTexture(p, i, o) {
  const W = 560, H = 780, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.beginPath(); g.roundRect(0, 0, W, H, 34); g.clip();
  const h0 = o.hue + ((i * 23) % 70), dk = o.dark;
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, `hsl(${h0},70%,${dk ? 26 : 84}%)`); gr.addColorStop(0.5, `hsl(${h0 + 25},75%,${dk ? 36 : 90}%)`); gr.addColorStop(1, `hsl(${h0 + 55},70%,${dk ? 22 : 80}%)`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const img = o.images && o.images[i];
  if (img && img.full) {   // a finished cover design: full-bleed, keep only the icy frame
    g.drawImage(img.el, 0, 0, W, H);
  }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.35})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  for (let k = 0; k < 4; k++) { const s = g.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,255,.2)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(W / 2, H / 2); g.rotate(-0.5); g.fillStyle = s; g.fillRect(-W, -H / 2 + k * 220 - 160, W * 2, 70); g.restore(); }
  if (img && !img.full) {   // screenshot panel in the top of the card
    const ix = 30, iy = 78, iw = W - 60, ih = 392, s = Math.max(iw / img.el.width, ih / img.el.height), sw = iw / s, sh = ih / s;
    g.save(); g.beginPath(); g.roundRect(ix, iy, iw, ih, 18); g.clip();
    g.drawImage(img.el, (img.el.width - sw) / 2, 0, sw, sh, ix, iy, iw, ih);
    const sh2 = g.createLinearGradient(0, iy, 0, iy + ih); sh2.addColorStop(0, 'rgba(255,255,255,.18)'); sh2.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = sh2; g.fillRect(ix, iy, iw, ih);
    g.restore();
    g.beginPath(); g.roundRect(ix, iy, iw, ih, 18); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
  }
  const ink = dk ? 'rgba(235,245,255,.95)' : 'rgba(10,25,50,.9)';
  if (!(img && img.full)) {
  g.fillStyle = ink; g.textBaseline = 'top'; g.font = o.mono.replace('%s', '22px'); g.fillText(`0${i + 1} / 0${PROJECTS.length}`, 40, 40);
  g.textAlign = 'right'; g.fillText(img ? 'LIVE' : 'PROJECT', W - 40, 40); g.textAlign = 'left';
  g.font = o.title.replace('%s', '78px'); const words = p.name.split(/(?<=[a-z])(?=[A-Z])|\s+|-/); let y = H - 120 - words.length * 80; if (y < 140) y = 140; if (img) y = Math.max(y, 486);
  words.forEach((w, k) => { let fs = 78; g.font = o.title.replace('%s', fs + 'px'); const ww = g.measureText(w).width; if (ww > W - 90) { fs = Math.floor(fs * (W - 90) / ww); g.font = o.title.replace('%s', fs + 'px'); } g.fillText(w, 40, y + k * 80 + (78 - fs) * 0.5); });
  if (o.accent) { g.save(); g.translate(40, H - 74); g.rotate(-0.06); let ts = 34; g.font = o.accent.replace('%s', ts + 'px'); const tw = g.measureText(p.tag).width; if (tw > W - 90) { ts = Math.max(16, Math.floor(ts * (W - 90) / tw)); g.font = o.accent.replace('%s', ts + 'px'); } g.fillStyle = dk ? '#bfe6ff' : '#2a6fb3'; g.fillText(p.tag, 0, 0); g.restore(); } else { g.font = o.mono.replace('%s', '20px'); g.globalAlpha = 0.7; g.fillText(p.tag.toUpperCase(), 40, H - 70); g.globalAlpha = 1; }
  }
  g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, 32); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
  if (o.icy) {
    g.save(); g.shadowColor = 'rgba(170,225,255,1)'; g.shadowBlur = 26; g.lineWidth = 10;
    const eg = g.createLinearGradient(0, 0, W, H); eg.addColorStop(0, 'rgba(255,255,255,.95)'); eg.addColorStop(0.5, 'rgba(190,232,255,.55)'); eg.addColorStop(1, 'rgba(255,255,255,.95)');
    g.strokeStyle = eg; g.beginPath(); g.roundRect(12, 12, W - 24, H - 24, 28); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6;
    const per = 2 * (W + H);
    for (let k = 0; k < 260; k++) {
      let d = Math.random() * per, x, y, nx, ny;
      if (d < W) { x = d; y = 14; nx = 0; ny = 1; } else if (d < W + H) { x = W - 14; y = d - W; nx = -1; ny = 0; } else if (d < 2 * W + H) { x = d - W - H; y = H - 14; nx = 0; ny = -1; } else { x = 14; y = d - 2 * W - H; nx = 1; ny = 0; }
      let a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.6, len = 6 + Math.random() * 26;
      g.beginPath(); g.moveTo(x, y); const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineTo(x2, y2);
      g.moveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5); g.lineTo(x + Math.cos(a) * len * 0.5 + Math.cos(a + 0.7) * len * 0.35, y + Math.sin(a) * len * 0.5 + Math.sin(a + 0.7) * len * 0.35);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function makeCarousel({ mode = 'arc', frame = false, dark = true, hue = 190, title = '700 %s "Syne"', mono = '500 %s monospace', icy = false, accent = null, images = null } = {}) {
  const group = new THREE.Group(), N = PROJECTS.length, items = [];
  const frameMat = frame ? glassMat({ thickness: 0.7, roughness: 0.12, ior: 1.4, attenuationDistance: 3, attenuationColor: new THREE.Color(0x9fdcff), iridescence: 0.5, transparent: true }) : null;
  PROJECTS.forEach((p, i) => {
    const it = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.62), new THREE.MeshBasicMaterial({ map: coverTexture(p, i, { hue, dark, title, mono, icy, accent, images }), transparent: true, side: THREE.DoubleSide, toneMapped: false }));
    it.add(plane); it.userData.plane = plane;
    if (frame) { const fr = new THREE.Mesh(new RoundedBoxGeometry(2.85, 3.9, 0.2, 4, 0.1), frameMat); fr.position.z = -0.13; it.add(fr); it.userData.fr = fr; }
    group.add(it); items.push(it);
  });
  const R = 4.6;
  function layout(d, i, fit, t) {
    const a = Math.abs(d);
    if (mode === 'arc') { const th = d * 0.56; return { x: Math.sin(th) * 6.5 * fit, y: 0.1 + Math.sin(t * 0.9 + i) * 0.05, z: Math.cos(th) * 6.5 - 6.5 - a * 0.2, ry: -th * 0.95, rz: 0, s: lerp(1.1, 0.88, clamp(a)), dim: lerp(1, 0.3, clamp(a / 1.4)), vis: a < 3.4 }; }
    if (mode === 'track') return { x: d * 3.5 * fit, y: Math.sin(t * 0.8 + i) * 0.06, z: -a * 0.9, ry: -d * 0.16, rz: 0, s: lerp(1.1, 0.88, clamp(a)), dim: lerp(1, 0.35, clamp(a / 1.3)), vis: a < 3.3 };
    if (mode === 'ring') { const th = d * (Math.PI * 2 / N); const c = (Math.cos(th) + 1) / 2; return { x: Math.sin(th) * R * fit, y: 0, z: Math.cos(th) * R - R * 0.5, ry: th, rz: 0, s: 1, dim: lerp(0.12, 1, c * c), vis: true }; }
    /* deck */ if (d >= 0) return { x: 0, y: -d * 0.2, z: -d * 0.7, ry: 0, rz: 0, s: 1 - d * 0.05, dim: 1 - d * 0.2, vis: d < 4 };
    const k = clamp(-d); return { x: k * 7 * fit, y: k * 1.4, z: 0.3, ry: 0, rz: -k * 0.6, s: 1, dim: 1 - k, vis: d > -1.05 };
  }
  return {
    group, count: N, mode,
    update(pos, t, { fit = 1, vis = 1, look = 0 } = {}) {
      group.visible = vis > 0.01;
      items.forEach((it, i) => {
        let d = i - pos; if (mode === 'arc' || mode === 'ring') d = ((d + N / 2) % N + N) % N - N / 2;
        const L = layout(d, i, fit, t);
        it.visible = L.vis; it.position.set(L.x, L.y + 0.55, L.z); it.rotation.set(Math.abs(d) < 0.5 ? (0.5 - mouse.sy) * 0.1 * look : 0, L.ry + (Math.abs(d) < 0.5 ? (mouse.sx - 0.5) * 0.15 * look : 0), L.rz);
        it.scale.setScalar(L.s * lerp(0.7, 1, vis));
        const m = it.userData.plane.material; m.opacity = vis; m.color.setScalar(L.dim);
        if (frameMat) frameMat.opacity = vis;
      });
    },
    index(pos) { return ((Math.round(pos) % N) + N) % N; },
  };
}

/* ---------- frost overlay you can wipe with the cursor (2D canvas) ---------- */
export function makeFrost({ dark = false, holdMs = 9000 } = {}) {
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:8;pointer-events:none'; document.body.appendChild(c);
  const g = c.getContext('2d'); let W, H;
  function paint() {
    W = c.width = Math.floor(innerWidth / 2); H = c.height = Math.floor(innerHeight / 2);
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, H * 0.95); if (dark) { gr.addColorStop(0, 'rgba(34,52,74,.72)'); gr.addColorStop(1, 'rgba(22,36,54,.93)'); } else { gr.addColorStop(0, 'rgba(236,246,255,.74)'); gr.addColorStop(1, 'rgba(214,232,248,.95)'); }
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    g.strokeStyle = dark ? 'rgba(200,225,255,.14)' : 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 160; i++) { let x = Math.random() * W, y = Math.random() * H, a = Math.random() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += Math.cos(a) * 9; y += Math.sin(a) * 9; a += (Math.random() - 0.5) * 0.9; g.lineTo(x, y); } g.stroke(); }
  }
  paint(); addEventListener('resize', paint);
  const offs = [() => removeEventListener('resize', paint)];
  let lx = -1, ly = -1, lastWipe = 0;
  const onMove = (e) => { lastWipe = performance.now();
    const x = e.clientX / 2, y = e.clientY / 2; g.globalCompositeOperation = 'destination-out';
    const steps = lx < 0 ? 1 : Math.ceil(Math.hypot(x - lx, y - ly) / 6);
    for (let s = 0; s < steps; s++) { const px = lx < 0 ? x : lerp(lx, x, (s + 1) / steps), py = lx < 0 ? y : lerp(ly, y, (s + 1) / steps); const br = g.createRadialGradient(px, py, 4, px, py, 52); br.addColorStop(0, 'rgba(0,0,0,.9)'); br.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = br; g.beginPath(); g.arc(px, py, 52, 0, 6.28); g.fill(); }
    lx = x; ly = y; g.globalCompositeOperation = 'source-over';
  };
  addEventListener('pointermove', onMove); offs.push(() => removeEventListener('pointermove', onMove));
  let f = 0;
  return { el: c, dispose() { offs.forEach((f) => f()); c.remove(); }, update(opacity) { c.style.opacity = opacity; if (performance.now() - lastWipe > holdMs && (f++ % 4) === 0) { g.fillStyle = dark ? 'rgba(30,46,66,.004)' : 'rgba(224,238,250,.004)'; g.fillRect(0, 0, W, H); } } };
}

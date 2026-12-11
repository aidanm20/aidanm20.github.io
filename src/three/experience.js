/* The whole scroll-driven scene: frost wipe → particle name → glass snowman → shatter (services) → shards form the
   first card → icy project deck → snowman reforms (contact). Ported from the Dec 1 prototype (12-winter.html,
   settings: snow-white base, transition A, Blender snowman, Imperial + Sedgwick type).

   start(opts) → Promise<{ stop() }>
   opts: { canvas, secs: {hero, about, split, work, contact}, fonts: {script, accent, mono},
           getMailHover(): 0|1, lite: boolean, reducedMotion: boolean, signal: AbortSignal } */
import * as THREE from 'three';
import { smooth, clamp, lerp, mouse } from './common.js';
import { createStage, getP, phases, updateUI, makeSky, makeSnowfall, makeNameParticles, makeCarousel, makeFrost, waitFonts, pointerMoved, bump } from './winter.js';
import { loadSnowman, fallbackSnowman, sampleModel, makeShards, rectPerimeter } from './snow3.js';
import { PROJECTS } from '../content';
import { loadFractured, makeIceDust } from './fracture.js';

const yieldToMain = () => new Promise((r) => setTimeout(r, 0));
const TAU0 = Math.PI * 2;

export async function start(opts) {
  const { canvas, secs, fonts, getMailHover = () => 0, lite = false, reducedMotion = false, signal, shatter = 'old', name: nameMode = 'soft', work: workMode = 'fan', follow = { rate: 6, cap: 1.8 } } = opts;
  const CRISP = nameMode === 'crisp';   // ?name=crisp: sharper particle "Aidan" (more, smaller, hard-edged dots at a higher pixel ratio)
  const NEW = shatter === 'new';   // new = the snowman itself fractures into real chunks (see fracture.js)
  const FAN = workMode !== 'deck';   // fan (default) = a few dozen big shards; six of them are dealt into the fanned hand of DOM cards (ProjectFan.tsx)
  const aborted = () => signal && signal.aborted;

  await waitFonts(`400 300px ${fonts.script}`, `400 300px ${fonts.accent}`, `500 20px ${fonts.mono}`);
  if (aborted()) return { stop() {} };

  const S = createStage(canvas, { maxDpr: CRISP ? (lite ? 1.5 : 2) : (lite ? 1.25 : 1.5), exposure: 1.0 });
  const cleanups = [() => S.dispose()];
  const stop = () => { cleanups.forEach((f) => { try { f(); } catch {} }); };

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* atmosphere */
  const sky = makeSky({ day: 1, strength: 0.5 }); S.scene.add(sky.mesh);
  const snowfall = makeSnowfall({ count: lite ? 700 : 1600, light: true, size: 1.15 }); S.scene.add(snowfall.points);
  const frost = reducedMotion ? null : makeFrost({ dark: false, holdMs: 10000 });
  if (frost) cleanups.push(() => frost.dispose());

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* snowman */
  let SM, FR = null;
  try {
    if (NEW) { FR = await loadFractured('/models/snowman_fractured.v3.glb', '/models/snowman_blender.opt.glb'); SM = { root: FR.root, mats: FR.mats, source: FR.source }; if (process.env.NODE_ENV !== 'production') window.__fr = FR; }
    else SM = await loadSnowman('/models/snowman_blender.opt.glb', { dark: false });
  }
  catch (e) { console.warn('model load failed, using procedural snowman', e); SM = fallbackSnowman({ dark: false }); }
  if (aborted()) { stop(); return { stop() {} }; }
  S.scene.add(SM.root);
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 6); S.scene.add(key);
  const rim = new THREE.PointLight(0x9cc8ff, 30, 30); rim.position.set(-5, 2, -2); S.scene.add(rim);
  const crack = new THREE.PointLight(0xffffff, 0, 12); crack.position.set(0, 1, 3); S.scene.add(crack);

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* name particles → model surface */
  const N = CRISP ? (lite ? 14000 : 30000) : (lite ? 8000 : 16000), sample = sampleModel(SM.root, N);
  const name = makeNameParticles({
    text: 'Aidan', font: `400 330px ${fonts.accent}`, N, light: true, style: 0, scatter: 'field', snowSample: sample, size: CRISP ? (lite ? 0.95 : 0.72) : (lite ? 1.4 : 1.15), crisp: CRISP,
    c1: [0.06, 0.2, 0.42], c2: [0.2, 0.45, 0.75],
  });
  // nameUS: the title's own fit-to-width scale, kept so the phone layout can shrink the snowman without shrinking the title
  let nameUS = name.u.uScale.value;
  S.scene.add(name.points); S.onResize((v) => { name.fit(v); nameUS = name.u.uScale.value; });

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* shards */
  const SH = NEW ? null : makeShards(sampleModel(SM.root, 3000), { count: lite ? 350 : 700, dark: false });
  // the solid snowman breaks a part at a time: everything below the breaking part stays solid glass (clipped at the
  // same head / torso cut heights the shards are grouped by) until its own turn comes
  const cutLocal = [0, 0], clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4), cv = new THREE.Vector3();
  if (SH) {
    SM.root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(SM.root);
    [0.42, 0.66].forEach((c, n) => (cutLocal[n] = SM.root.worldToLocal(cv.set(0, bb.min.y + (bb.max.y - bb.min.y) * c, 0)).y));
    S.renderer.localClippingEnabled = true; SM.mats.forEach((mt) => (mt.clippingPlanes = [clip]));
  }
  // the six shards that become the six cards: the ones nearest the front of the snowman, so you see them leave it
  const cardOf = new Int8Array(SH ? SH.count : 0).fill(-1);
  if (SH && FAN) SH.d.rest.map((r, i) => [r.z, i]).sort((a, b) => b[0] - a[0]).slice(0, PROJECTS.length).forEach(([, i], j) => (cardOf[i] = j));
  const shardGroup = new THREE.Group(); if (SH) { shardGroup.add(SH.mesh); S.scene.add(shardGroup); }
  const dust = NEW ? makeIceDust(FR.merged, lite ? 600 : 1400) : null;
  if (dust) FR.root.add(dust.points);

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* contact rig: right twig arm waves on arrival; hat floats up while hovering Email me */
  SM.root.updateMatrixWorld(true);
  function pivotFor(test, pickPoint) {
    const ms = []; SM.root.traverse((o) => { if (o.isMesh && test(o)) ms.push(o); });
    if (!ms.length) return null;
    const box = new THREE.Box3(); ms.forEach((m) => box.expandByObject(m));
    const p = new THREE.Group(); SM.root.add(p); p.position.copy(SM.root.worldToLocal(pickPoint(box))); p.updateMatrixWorld(true);
    ms.forEach((m) => p.attach(m)); return p;
  }
  const centerOf = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  const armP = NEW ? null : pivotFor((o) => /^(Arm|Twig|Finger)/.test(o.name) && centerOf(o).x > 0, (b) => new THREE.Vector3(b.min.x, b.min.y + 0.05, (b.min.z + b.max.z) / 2));
  const hatP = NEW ? null : pivotFor((o) => /^Hat/.test(o.name), (b) => new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2));
  const hatY0 = hatP ? hatP.position.y : 0;
  let waveStart = -99, wasInContact = false, tipK = 0;

  await yieldToMain(); if (aborted()) { stop(); return { stop() {} }; }
  /* icy deck (with project screenshots, or a finished cover if one is set in content.ts) */
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  let car = null;
  if (!FAN) {
    const images = await Promise.all(PROJECTS.map(async (p) => { const full = await loadImg(p.cover); if (full) return { el: full, full: true }; const shot = await loadImg(p.shot); return shot ? { el: shot, full: false } : null; }));
    if (aborted()) { stop(); return { stop() {} }; }
    car = makeCarousel({ images, mode: 'deck', icy: true, dark: false, hue: 200, title: `400 %s ${fonts.script}`, mono: `500 %s ${fonts.mono}`, accent: `400 %s ${fonts.accent}` });
    S.scene.add(car.group);
  }
  /* fanned hand (DOM): the scene deals the cards in by setting --vis per card and --spread on the fan */
  const fanDom = { fan: null, ghost: null, cards: [] };
  const fanEls = () => { if (!fanDom.fan) { fanDom.fan = document.querySelector('.fan'); fanDom.ghost = document.querySelector('.fan-ghost'); fanDom.cards = [...document.querySelectorAll('.fan .fcard')]; } return fanDom.fan ? fanDom : null; };
  const ndc = new THREE.Vector3(), tgt = new THREE.Vector3(), gInv = new THREE.Quaternion(), qW = new THREE.Quaternion();
  const land = (j) => 0.2 + j * 0.105;
  // write a style only when its value changes, so the fan doesn't restyle the page every frame while nothing moves
  const put = (el, k, val) => { const c = el.__put || (el.__put = {}); if (c[k] !== val) { c[k] = val; if (k[0] === '-') el.style.setProperty(k, val); else el.style[k] = val; } };   // when card j's shard lands (in units of the work section's "deal" progress)

  /* warm-up: compile every shader and upload every texture now, during the intro, instead of the first time each part
     comes on screen (the shatter, the shards, the cards). That first-time GPU work is what made the first run through
     the site stutter while later runs were smooth. Hidden parts are shown only for the synchronous compile call (no frame
     is drawn in between); compileAsync then finishes linking in the background without blocking the page. */
  {
    const hidden = []; S.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    S.scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((mt) => {
        for (const k in mt) { const x = mt[k]; if (x && x.isTexture) S.renderer.initTexture(x); }
        if (mt.uniforms) for (const k in mt.uniforms) { const x = mt.uniforms[k].value; if (x && x.isTexture) S.renderer.initTexture(x); }
      });
    });
    let warm = null;
    try { warm = S.renderer.compileAsync ? S.renderer.compileAsync(S.scene, S.camera) : (S.renderer.compile(S.scene, S.camera), null); } catch {}
    hidden.forEach((o) => (o.visible = false));
    if (warm) warm.catch(() => {});
  }

  /* loop */
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), tv = new THREE.Vector3(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), sc = new THREE.Vector3();
  let sy = scrollY, pos = 0, lastNow = performance.now();
  let dealIn = 0, dealOut = 0;   // fan deal progress (0..1), driven by time once triggered
  const DEAL_IN = 3.2, DEAL_BACK = 2.2;   // seconds for the whole deal in, and for gathering back into shards
  const toward = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step));
  // As the shards gather into the cards, the spinning group comes to rest facing front. It turns on to the next full
  // turn in the direction it was already spinning (decided when the gathering starts), never winding back.
  let spinTo = 0, spinDir = 1, lastSpin = 0;
  const settleSpin = (spin, mm) => {
    if (mm < 1e-4) { spinDir = spin >= lastSpin ? 1 : -1; spinTo = spinDir > 0 ? Math.ceil((spin + 0.8) / TAU0) * TAU0 : Math.floor((spin - 0.8) / TAU0) * TAU0; }
    lastSpin = spin;
    return lerp(spinDir > 0 ? Math.min(spin, spinTo) : Math.max(spin, spinTo), spinTo, mm);
  };
  let qFrames = 0, qT0 = performance.now(), qStep = 0, qBad = 0, qGood = 0;   // adaptive quality
  const DPR0 = S.renderer.getPixelRatio();
  S.run((t, dt) => {
    const now = performance.now(), rdt = Math.min(0.5, (now - lastNow) / 1000); lastNow = now;
    // if a laptop is really struggling (under ~40fps for 6s straight) render at 1x instead of the screen's full sharpness,
    // and go back to full sharpness once it runs smoothly again. Never below 1x (that blurred the title), and very low
    // readings are ignored: those come from the tab being covered or throttled, not from a slow machine.
    qFrames++;
    if (now - qT0 > 2000) {
      const fps = qFrames * 1000 / (now - qT0); qFrames = 0; qT0 = now;
      if (document.hidden || fps < 12) { qBad = qGood = 0; }
      else if (fps < 40) { qGood = 0; if (++qBad >= 3 && !qStep && DPR0 > 1) { qStep = 1; qBad = 0; S.renderer.setPixelRatio(1); S.renderer.setSize(innerWidth, innerHeight, false); } }
      else if (fps > 55) { qBad = 0; if (++qGood >= 5 && qStep) { qStep = 0; qGood = 0; S.renderer.setPixelRatio(DPR0); S.renderer.setSize(innerWidth, innerHeight, false); } }
      else qBad = qGood = 0;
    }
    // the scene follows a smoothed scroll that may only advance ~1.8 screens/s: fast flicks still show the animation, scrolling is never blocked
    const want = (scrollY - sy) * (1 - Math.exp(-rdt * follow.rate)), maxStep = innerHeight * follow.cap * rdt;
    // ...except during a nav-link jump (already paced by its own smooth scroll): then the scene keeps up exactly, so the
    // 3D shards and the page's cards and text stay in step all the way through
    if ((window.__navJump || 0) > now) sy = scrollY;
    else sy += Math.sign(want) * Math.min(Math.abs(want), maxStep);
    const P = getP(secs, sy), ph = phases(P, sy);
    const fit = clamp(S.view.aspect / 1.7, 0.55, 1);

    const morph = ph.morph;
    // "Ice to meet you." beat: no turning back to the camera. The snowman just starts further round, so its steady
    // scroll spin brings it to face forward (turned a touch toward the text) right at the middle of the about section,
    // where the scroll snaps.
    const aMid = secs.about.offsetTop + Math.max(0, secs.about.offsetHeight - innerHeight) * 0.5, FACE = S.view.aspect < 0.9 ? 0 : 0.3;
    const off = FACE - (aMid / innerHeight) * 0.9, TAU = Math.PI * 2;
    const spin = ph.spin + (off - Math.round(off / TAU) * TAU);
    const shat = smooth(0.05, 0.62, P.split);   // a slow break over most of the (long) section, then all three services hold
    const reform = smooth(0, 0.85, P.contact);
    const kP = [smooth(0.5, 1, shat), smooth(0.25, 0.7, shat), smooth(0, 0.45, shat)].map((k) => k * (1 - reform));
    // fan: the deal runs on time, not scroll. Once the projects section is reached it plays all the way to the full hand
    // (and back out to shards at the end of the section) at its own pace, so it never stops half-dealt or rushes.
    if (FAN) {
      const inT = P.work > 0.03 ? 1 : 0, outT = P.work > 0.9 ? 1 : 0;
      dealIn = reducedMotion ? inT : toward(dealIn, inT, rdt / (inT ? DEAL_IN : DEAL_BACK));
      dealOut = reducedMotion ? outT : toward(dealOut, outT, rdt / (outT ? DEAL_BACK : DEAL_IN));
    }
    const m = FAN ? dealIn * (1 - dealOut) : ph.carIn;   // deal, hold on the full hand, then back to shards
    const broken = kP.map((k) => k > 0.04);   // per part (base, torso, head): solid glass, or already triangles
    const modelVis = NEW ? smooth(0.86, 1, morph) : smooth(0.86, 1, morph) * (broken[0] ? 0 : 1);
    const shardVis = smooth(0, 0.05, shat) * (1 - smooth(0.9, 1, reform));

    sky.update(t, S.view.aspect);
    snowfall.update(t, dt, 0.25, S.view);
    if (frost) frost.update(clamp(1 - smooth(0, 0.5, P.hero)));

    const e = reducedMotion ? 1 : clamp((t - 0.3) / 3.4); name.u.uIntro.value = 1 - Math.pow(1 - e, 3);
    name.u.uTime.value = t; name.pointer(S.view, pointerMoved());
    name.u.uA.value = morph; name.u.uRot.value = spin; name.u.uB.value = Math.max(shat * (1 - reform), m);
    name.u.uAlpha.value = 1 - smooth(0.84, 1, morph);

    SM.root.visible = modelVis > 0.01; SM.mats.forEach((mt) => (mt.opacity = modelVis));
    const cutN = !SH || !broken[2] ? -1 : broken[1] ? 0 : 1;
    const side = (S.view.aspect < 0.9 ? 0 : -3.3 * fit) * reform;     // on narrow screens the snowman stays centred behind the contact text
    const faceSpin = lerp(spin, Math.round(spin / (Math.PI * 2)) * Math.PI * 2 + 0.35, smooth(0.15, 1, reform));
    // phones (portrait): a smaller snowman, lifted so the text in the lower part of the screen stays clear of it
    const PH = S.view.aspect < 0.9, phS = PH ? clamp(0.62 + (S.view.aspect - 0.55) * 0.8, 0.62, 0.82) : 1,   // phone 0.62, portrait tablet ~0.78
      phY = PH ? lerp(0.95, 1.15, reform) : 0;
    SM.root.rotation.y = faceSpin; SM.root.position.set(side, Math.sin(t * 0.8) * 0.05 + phY, 0);
    const inContact = reform > 0.9;
    if (inContact && !wasInContact) waveStart = t; wasInContact = inContact;
    if (armP) { const wp = inContact ? (t - waveStart) % 9 : 99, on = wp < 2.2 ? Math.sin(Math.PI * wp / 2.2) : 0; armP.rotation.z = on * (0.55 + Math.sin(wp * 11) * 0.28); }
    tipK += ((inContact ? getMailHover() : 0) - tipK) * 0.12;
    if (hatP) hatP.position.y = hatY0 + tipK * (0.28 + Math.sin(t * 3) * 0.03);
    name.points.position.set(side, phY * morph, 0); name.points.scale.setScalar(lerp(1, phS, morph)); name.u.uScale.value = nameUS / name.points.scale.x;   // the particle snowman matches the glass one; the title keeps its size
    SM.root.scale.setScalar((0.94 + 0.06 * modelVis) * phS);
    if (cutN < 0) clip.constant = 1e4;
    else { SM.root.updateMatrixWorld(); clip.constant = SM.root.localToWorld(cv.set(0, cutLocal[cutN], 0)).y; }
    crack.intensity = NEW ? 0 : bump(shat, 0.06, 0.06) * 160 + (FAN ? PROJECTS.reduce((a, _, j) => a + bump(m, land(j), 0.025), 0) * 45 : 0);   // white flash; in fan mode a small glint as each card lands
    const mm = m * m * (3 - 2 * m);

    if (NEW) {
      // crack → shiver → glint sweep → burst (head, torso, base) → chunks trace the first card → reform at contact
      const s2 = smooth(0.06, 0.62, P.split);
      const kN = [smooth(0.5, 1, s2), smooth(0.25, 0.7, s2), smooth(0, 0.45, s2)].map((k) => k * (1 - reform));
      const rs = SM.root.scale.x;
      FR.U.uK.value.set(kN[0], kN[1], kN[2]); FR.U.uT.value = t;
      FR.U.uCrack.value = smooth(0.06, 0.11, P.split) * 0.012 * (1 - reform);
      FR.U.uShiver.value = reducedMotion ? 0 : bump(P.split, 0.075, 0.05) * (1 - reform);
      FR.U.uGlintA.value = bump(P.split, 0.085, 0.045); FR.U.uGlintY.value = lerp(2.8, -2.8, smooth(0.04, 0.13, P.split));
      FR.U.uM.value = mm; FR.U.uShrink.value = smooth(0.65, 1, m) * 0.9;
      FR.U.uCardS.value = fitCard(S) / rs; FR.U.uCardY.value = (0.55 * fitCard(S) + DECK_Y) / rs;
      dust.U.uK.value.set(kN[0], kN[1], kN[2]);
      // whole snowman until the first crack (mid-glint), and again once it has fully reformed
      const intact = FR.U.uCrack.value < 1e-5 && Math.max(...kN) < 1e-4 && mm < 1e-4;
      if (FR.whole) { FR.whole.visible = intact; FR.glassMesh.visible = !intact; }
      SM.root.rotation.y = settleSpin(faceSpin, mm); SM.root.position.set(side * (1 - mm), SM.root.position.y * (1 - mm), 0);
      const wp = inContact ? (t - waveStart) % 9 : 99, wave = wp < 2.2 ? Math.sin(Math.PI * wp / 2.2) * (0.55 + Math.sin(wp * 11) * 0.28) : 0;
      FR.rigid.forEach((r) => {
        const k = kN[r.part], ke = 1 - Math.exp(-4 * k);
        r.obj.position.copy(r.base).addScaledVector(r.dir, (2.2 + r.seed * 3) * ke);
        r.obj.position.y += Math.sin(t * 0.5 + r.seed * 9) * 0.3 * k;
        r.obj.quaternion.setFromAxisAngle(r.axis, k * (2 + r.seed * 3));
        r.obj.scale.setScalar(1 - smooth(0.15, 0.7, m));
        r.obj.visible = r.obj.scale.x > 0.01;
        if (r.key === 'armR') r.obj.rotateZ(wave);
        if (r.key === 'hat') r.obj.position.y += tipK * (0.28 + Math.sin(t * 3) * 0.03);
      });
    }

    // shards: burst head → torso → base, then fly together to trace the first card's outline
    shardGroup.visible = !!SH && shardVis > 0.01;
    if (SH && shardGroup.visible) {   // skip all 700 shard updates while none are on screen (intro, contact)
    shardGroup.rotation.y = NEW ? SM.root.rotation.y : settleSpin(faceSpin, mm); shardGroup.position.set(side, Math.sin(t * 0.8) * 0.05 * (1 - mm) + phY, 0); shardGroup.scale.setScalar(phS);
    const d = SH.d, spinMul = reducedMotion ? 0.3 : 1;
    // fan: where the dealt cards land (the hidden .fan-ghost), in the shard group's local space, and the card's size
    let cardSz = 0;
    // The scene follows a smoothed scroll that lags behind fast jumps (nav links), while the DOM cards follow the real
    // scroll. So shards only give way to the cards while the projects section is actually on screen; if it has already
    // scrolled past (or not arrived yet), the shards stay as shards instead of leaving the screen empty.
    let ms = m;
    if (FAN && m > 0.001 && secs.work) { const wr = secs.work.getBoundingClientRect(); ms = m * smooth(0.6, 1, clamp((Math.min(innerHeight, wr.bottom) - Math.max(0, wr.top)) / innerHeight)); }
    const fd = FAN && ms > 0.001 ? fanEls() : null;
    if (fd) {
      const gr = fd.ghost.getBoundingClientRect();
      ndc.set((gr.left + gr.width / 2) / innerWidth * 2 - 1, -((gr.top + gr.height / 2) / innerHeight * 2 - 1), 0.5).unproject(S.camera).sub(S.camera.position).normalize();
      tgt.copy(S.camera.position).addScaledVector(ndc, (0.15 - S.camera.position.z) / ndc.z);
      shardGroup.updateMatrixWorld(); shardGroup.worldToLocal(tgt); gInv.copy(shardGroup.quaternion).invert();
      cardSz = (gr.height / innerHeight) * 2 * S.view.halfH * 0.5 / 0.17 / shardGroup.scale.x;   // a shard about the size of the card's opening triangle
    }
    for (let i = 0; i < SH.count; i++) {
      const k = kP[d.part[i]], s = d.seed[i];
      v.copy(d.rest[i]).addScaledVector(d.dir[i], k);
      v.x += k * Math.sin(t * 0.4 + s * 30) * 0.5 * spinMul; v.y += k * Math.cos(t * 0.3 + s * 20) * 0.4 * spinMul;
      qs.setFromAxisAngle(d.axis[i], k * (3 + s * 6) + t * (s - 0.5) * k * 1.6 * spinMul); q.copy(qs).multiply(d.qRest[i]);
      // while a shard still sits on the snowman's surface it is drawn bigger so neighbours overlap and the shell has no gaps;
      // it shrinks to its flying size as it breaks away (and grows back as the snowman reforms)
      let sz = broken[d.part[i]] ? shardVis * (0.6 + 0.4 * s) * lerp(1.85, 1, smooth(0, 0.3, k)) : 0;   // a part still solid shows no shards
      if (fd) {
        const j = cardOf[i];
        if (j < 0) { v.addScaledVector(d.dir[i], ms * 0.5); sz *= 1 - smooth(0.25, 0.8, ms); }   // the rest drift off and melt away while the cards are dealt, so the screen is never empty
        else {
          const f = smooth(land(j) - 0.3, land(j), ms);
          tv.copy(tgt); tv.x += (j - 2.5) * 0.015; tv.y += j * 0.012; tv.z += j * 0.01;
          v.lerp(tv, f); q.slerp(qW.copy(gInv).multiply(d.qFace[i]), f);
          sz = lerp(sz, cardSz, f) * (1 - smooth(land(j), land(j) + 0.025, ms));   // hands over to the DOM card, which opens out of the same triangle
        }
      } else if (!FAN && m > 0.001) {
        rectPerimeter(i / SH.count, 2.75 * fitCard(S), 3.77 * fitCard(S), tv); tv.y += 0.55 * fitCard(S) + DECK_Y; tv.z = 0.15 + (s - 0.5) * 0.12;
        v.lerp(tv, mm); q.slerp(d.qFace[i], mm); sz *= 1 - smooth(0.65, 1, m) * 0.9;
      }
      m4.compose(v, q, sc.set(sz, sz, sz)); SH.mesh.setMatrixAt(i, m4);
    }
    SH.mesh.instanceMatrix.needsUpdate = true;
    }

    // deck: hold on card 1 while it forms, dwell on each card, hold the last one before leaving
    if (car) {
      const deckVis = smooth(0.55, 1, m);
      const u = clamp((P.work - 0.2) / (0.78 - 0.2)) * (car.count - 1), fl = Math.min(Math.floor(u), car.count - 2);
      const posT = fl + smooth(0.3, 0.7, u - fl);
      pos += (posT - pos) * (1 - Math.exp(-rdt * 8));
      car.group.scale.setScalar(fitCard(S)); car.group.position.y = DECK_Y;
      car.update(pos, t, { fit, vis: deckVis, look: lite ? 0 : 1 });
    }
    // fan: each card fades in as its shard lands, then the hand fans out (reverses on the way to contact)
    const fd2 = FAN ? fanEls() : null;
    if (fd2) {
      const spread = smooth(0.8, 0.95, m);
      put(fd2.fan, '--spread', spread.toFixed(4));
      put(fd2.fan.parentElement, '--head', smooth(0.76, 0.95, m).toFixed(3));
      fd2.cards.forEach((c, j) => {
        // the card appears as a glass triangle over its shard, then unfolds into the full card and clears up
        // the card grows out of its shard: fades in small and soft, then sharpens to full size
        const vis = SH ? smooth(land(j) - 0.01, land(j) + 0.025, m) : smooth(0.5, 0.8, m);
        const mo = SH ? smooth(land(j) - 0.005, land(j) + 0.075, m) : 1;
        put(c, '--vis', vis.toFixed(3)); put(c, '--mo', mo.toFixed(3));
        // clickable as soon as it's a whole card, even mid-deal (the scroll can come to rest there)
        const live = vis > 0.5 && mo > 0.9;
        put(c, 'pointerEvents', live ? 'auto' : 'none');
        if (c.tabIndex !== (live ? 0 : -1)) c.tabIndex = live ? 0 : -1;
        // the hover / tilt easing only once the hand has settled: while the scene moves the cards every frame, an
        // easing restarted each frame makes them lag and wobble behind where they should be
        put(c, '--tr', spread > 0.999 && mo > 0.999 ? '1' : '0');
      });
    }

    S.camera.position.set((mouse.sx - 0.5) * 0.6, (mouse.sy - 0.5) * 0.3, 11); S.camera.lookAt(0, 0, 0);
    updateUI(P, car ? car.index(pos) : 0);
  });

  return { stop };
}

/* the deck sits a little high so the project text under it never overlaps the card */
const DECK_Y = 0.36;

/* cards shrink on narrow (portrait) screens so they fit */
function fitCard(S) { return S.view.aspect < 0.9 ? Math.max(0.62, S.view.aspect / 0.9 * 0.85) : 1; }

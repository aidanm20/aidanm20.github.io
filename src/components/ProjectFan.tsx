'use client';

import { useEffect, useRef } from 'react';
import { PROJECTS } from '@/content';
import { GH } from './Contact';

/* The projects as a fanned hand of glass cards. The 3D scene (experience.js) deals them in: six of the snowman's
   shards land on `.fan-ghost` one after another, each turns into its card (--vis), then the hand fans out (--spread).
   Clicking a card flies a copy of it to the middle of the screen and flips it to the detail side.
   With a mouse, cards tilt toward the pointer with a glare that follows it, like a trading card. */

const pad = (i: number) => String(i + 1).padStart(2, '0');
const N = PROJECTS.length;
const nameSize = (n: string) => (n.length > 14 ? 'long' : n.length > 8 ? 'mid' : '');

function Card({ i }: { i: number }) {
  const p = PROJECTS[i];
  return (
    <div className="fc-inner">
      <div className="face front">
        <div className="fc-cov">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.shot && <img src={p.shot} alt="" draggable={false} />}
        </div>
        <div className="fc-meta">
          <span className="fc-n">{pad(i)} / {pad(N - 1)}</span>
          <span className={`fc-name ${nameSize(p.name)}`}>{p.name}</span>
          <span className="fc-tag">{p.tag.split(' · ').slice(0, 2).join(' · ')}</span>
        </div>
        <i className="glint" />
      </div>
      <div className="face back">
        <div className="fc-cov">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.shot && <img src={p.shot} alt={`${p.name} screenshot`} draggable={false} />}
        </div>
        <div className="fc-top"><span className={`fc-pn ${p.name.length > 12 ? 'long' : ''}`}>{p.name}</span><span className="fc-count">{pad(i)}/{pad(N - 1)}</span></div>
        <div className="chips">{p.tag.split(' · ').map((t) => <span className="chip" key={t}>{t}</span>)}</div>
        <p>{p.blurb}</p>
        {p.credit && <div className="credit">{p.credit}</div>}
        <div className="fc-links">
          {p.live && <a href={p.live} target="_blank" rel="noopener noreferrer">Live ↗</a>}
          <a className="gh" href={p.repo} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} code on GitHub`} title="Code on GitHub">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GH} /></svg>
          </a>
        </div>
        <i className="glint" />
      </div>
    </div>
  );
}

export default function ProjectFan() {
  const fanRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fan = fanRef.current; if (!fan) return;
    const cards = [...fan.querySelectorAll<HTMLElement>('.fcard')];
    // decode the screenshots now, so the first deal and the first card opened don't stall on image decoding
    fan.querySelectorAll('img').forEach((im) => { im.decode?.().catch(() => {}); });
    const mid = (N - 1) / 2;
    const backdrop = document.createElement('div'); backdrop.className = 'fc-backdrop';
    const ctr = document.createElement('div'); ctr.className = 'fc-controls';
    ctr.innerHTML = `<button type="button" data-a="prev" aria-label="Previous project">←</button><span class="fc-c"></span><button type="button" data-a="next" aria-label="Next project">→</button><button type="button" data-a="close">Close ✕</button>`;
    document.body.append(backdrop, ctr);
    const DUR = 1500, BACK = 950, EASE = 'cubic-bezier(.22,.9,.25,1)';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = -1, clone: HTMLElement | null = null, lastFocus: HTMLElement | null = null;
    const lenis = () => (window as unknown as { __lenis?: { stop(): void; start(): void } }).__lenis;

    // hover: lift a card and nudge its neighbours apart
    const hover = (h: number) => cards.forEach((c, i) => {
      c.classList.toggle('lift', i === h);
      c.style.setProperty('--push', h < 0 || i === h ? '0deg' : `${(i < h ? -1 : 1) * Math.max(0, 3.2 - Math.abs(i - h) * 0.6)}deg`);
    });

    const size = () => { const ctl = 90, h = Math.min(innerHeight - ctl - 70, innerWidth * 0.9 * 1.4, 760); return { w: h / 1.4, h, dy: -ctl / 2 + 20 }; };
    const spreadDeg = () => parseFloat(getComputedStyle(fan).getPropertyValue('--angle')) * (parseFloat(fan.style.getPropertyValue('--spread')) || 0);
    function startTransform(src: HTMLElement, s: { w: number; h: number; dy: number }) {
      const r = src.getBoundingClientRect(), i = +(src.dataset.i ?? 0);
      const dx = r.left + r.width / 2 - innerWidth / 2, dy = r.top + r.height / 2 - (innerHeight / 2 + s.dy);
      // same list of functions as END, so the browser tweens each one straight across (a mismatched list falls back to
      // matrix interpolation, which threw the card off the top of the screen mid-flight)
      return `translate3d(${dx}px, ${dy}px, 0) rotate(${spreadDeg() * (i - mid)}deg) scale(${src.offsetWidth / s.w})`;
    }
    const END = 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)';
    // the flip: a little past the back, a swing back past it, then it settles (rotateY values; 180 = detail side)
    const FLIP = [0, 200, 166, 186, 177, 180], FLIP_AT = [0, 0.5, 0.68, 0.82, 0.92, 1];
    function fly(c: HTMLElement, i: number) {
      const src = cards[i], s = size();
      c.style.zIndex = '79'; c.classList.remove('flipped', 'settled'); tilt(c, 0, 0, false);
      const inner = c.firstElementChild as HTMLElement;
      // sent back mid-flight (quick ←/→): carry on from wherever it is right now instead of jumping
      const busy = c.getAnimations({ subtree: true }).length > 0;
      const from = busy ? getComputedStyle(c).transform : END, fromI = busy ? getComputedStyle(inner).transform : 'rotateY(180deg)';
      c.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      inner.style.transition = 'none';
      const done = () => { c.remove(); if (!document.querySelector(`.fc-clone[data-i="${i}"]`)) src.style.visibility = ''; };
      if (still) return done();
      // back to its place in the hand: shrinks a touch first, turns face-up on the way, then drops in
      c.animate([{ transform: from }, { transform: 'translate3d(0px, 0px, 0px) rotate(0deg) scale(.9)', offset: 0.25 }, { transform: startTransform(src, s) }],
        { duration: BACK, easing: 'cubic-bezier(.5,0,.25,1)', fill: 'forwards' }).onfinish = done;
      inner.animate([{ transform: fromI }, { transform: 'rotateY(-12deg)', offset: 0.7 }, { transform: 'rotateY(0deg)' }],
        { duration: BACK, easing: 'ease-in-out', fill: 'forwards' });
    }
    function open(i: number) {
      if (clone) fly(clone, cur);
      else { lastFocus = document.activeElement as HTMLElement; lenis()?.stop(); }
      cur = i; hover(-1);
      const src = cards[i], s = size();
      const c = src.cloneNode(true) as HTMLElement;
      c.classList.add('fc-clone'); c.classList.remove('flipped', 'lift');
      c.removeAttribute('tabindex'); c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', PROJECTS[i].name);
      c.style.cssText = `width:${s.w}px;height:${s.h}px;margin:${-s.h / 2 + s.dy}px 0 0 ${-s.w / 2}px;transform:${END};transition:none;--vis:1;--mo:1`;
      const inner = c.firstElementChild as HTMLElement; inner.style.transition = 'none';
      document.body.appendChild(c);
      src.style.visibility = 'hidden';
      c.classList.add('flipped');
      if (!still) {
        // rises out of the hand and zooms up to the middle (a little past full size, then eases back) while it turns over,
        // swinging back and forth before it settles on the detail side
        c.animate([{ transform: startTransform(src, s) }, { transform: 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1.05)', offset: 0.55 }, { transform: END }],
          { duration: DUR, easing: EASE });
        inner.animate(FLIP.map((y, k) => ({ transform: `rotateY(${y}deg)`, offset: FLIP_AT[k] })), { duration: DUR, delay: 120, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'backwards' });
      }
      setTimeout(() => { if (clone === c) { inner.style.transition = ''; c.classList.add('settled'); } }, still ? 0 : DUR + 150);   // flip done: tilt follows the pointer quickly from here
      tiltOn(c, 9, 11);
      clone = c;
      document.body.classList.add('fc-open');
      ctr.querySelector('.fc-c')!.textContent = `${pad(i)} / ${pad(N - 1)}`;
      (ctr.querySelector('[data-a="close"]') as HTMLElement).focus({ preventScroll: true });
    }
    function close() {
      if (!clone) return;
      fly(clone, cur); clone = null; cur = -1;
      document.body.classList.remove('fc-open'); lenis()?.start();
      lastFocus?.focus({ preventScroll: true });
    }
    // tilt toward the pointer (mouse / pen only): the side nearest it dips away, and a glare follows it
    function tilt(c: HTMLElement, x: number, y: number, on: boolean, ax = 0, ay = 0) {
      c.style.setProperty('--rx', `${(-y * ax).toFixed(2)}deg`); c.style.setProperty('--ry', `${(x * ay).toFixed(2)}deg`);
      c.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`); c.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
      c.style.setProperty('--glare', on ? '1' : '0');
    }
    function tiltOn(c: HTMLElement, ax: number, ay: number) {
      const move = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        const r = c.getBoundingClientRect();
        tilt(c, Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5)), Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5)), true, ax, ay);
      };
      const leave = () => tilt(c, 0, 0, false);
      c.addEventListener('pointermove', move); c.addEventListener('pointerleave', leave);
      return () => { c.removeEventListener('pointermove', move); c.removeEventListener('pointerleave', leave); };
    }
    const step = (d: number) => { if (cur >= 0) open((cur + d + N) % N); };

    const offs: (() => void)[] = [];
    const on = (t: EventTarget, ev: string, f: (e: Event) => void, o?: AddEventListenerOptions) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f)); };
    cards.forEach((c, i) => {
      offs.push(tiltOn(c, 12, 14));
      on(c, 'click', () => open(i));
      on(c, 'keydown', (e) => { const k = (e as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { e.preventDefault(); open(i); } });
      on(c, 'pointerenter', (e) => { if ((e as PointerEvent).pointerType !== 'touch') hover(i); });
    });
    on(fan, 'pointerleave', () => hover(-1));
    on(backdrop, 'click', close);
    on(ctr, 'click', (e) => { const a = (e.target as HTMLElement).closest('button')?.dataset.a; if (a === 'close') close(); if (a === 'next') step(1); if (a === 'prev') step(-1); });
    on(window, 'keydown', (e) => {
      if (cur < 0) return; const k = (e as KeyboardEvent).key;
      if (k === 'Escape') close(); if (k === 'ArrowRight') step(1); if (k === 'ArrowLeft') step(-1);
    });
    let sx: number | null = null;
    on(window, 'touchstart', (e) => { if (cur >= 0) sx = (e as TouchEvent).touches[0].clientX; }, { passive: true });
    on(window, 'touchend', (e) => { if (sx == null) return; const d = (e as TouchEvent).changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 60) step(d < 0 ? 1 : -1); });

    return () => { offs.forEach((f) => f()); clone?.remove(); backdrop.remove(); ctr.remove(); document.body.classList.remove('fc-open'); lenis()?.start(); };
  }, []);

  return (
    <div className="fan-wrap">
      <div className="fan-head">
        <h2>Pick a card.</h2>
      </div>
      <div className="fan" ref={fanRef} style={{ '--spread': 1 } as React.CSSProperties}>
        <div className="fan-ghost" aria-hidden="true" />
        {PROJECTS.map((p, i) => (
          <div className="fcard" data-i={i} key={p.name} role="button" tabIndex={0} aria-label={`${p.name}: open details`}
            style={{ '--a': `calc(var(--angle) * ${i - (N - 1) / 2} * var(--spread))`, zIndex: i } as React.CSSProperties}>
            <Card i={i} />
          </div>
        ))}
      </div>
      <ul className="proj-list">
        {PROJECTS.map((q) => (
          <li key={q.name}>
            <h3>{q.name}</h3><p>{q.blurb}</p>
            <div className="tagline">{q.tag}</div>
            <div className="links">{q.live && <a href={q.live} target="_blank" rel="noopener noreferrer">Live ↗</a>}<a href={q.repo} target="_blank" rel="noopener noreferrer">Code ↗</a></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

'use client';

import { useEffect, useRef } from 'react';

/* Liquid-ice AM logo (Home) + DM Mono caps labels. A liquid-ice snowflake marks the active section and
   fades in place on Home. Clicking scrolls to a point in each section where its content is showing. */
const ITEMS = [
  { id: 'hero', label: '', short: '', at: 0 },
  { id: 'about', label: 'Introduction', short: 'Intro', at: 0.5 },
  { id: 'split', label: 'Services', short: 'Services', at: 0.75 },
  { id: 'work', label: 'Projects', short: 'Projects', at: 0.2, fanAt: 0.64 },   // fanned hand: once every card is dealt
  { id: 'contact', label: 'Contact', short: 'Contact', at: 1 },
];

export default function Nav() {
  const navRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLCanvasElement>(null);
  const flakeRef = useRef<HTMLCanvasElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    let raf = 0, alive = true;
    const offs: (() => void)[] = [];
    (async () => {
      const { liquid, drawAM, drawFlake } = await import('@/three/liquid');
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--font-accent').trim() || 'cursive';
      await Promise.race([document.fonts.load(`400 150px ${accent}`), new Promise((r) => setTimeout(r, 2500))]);
      if (!alive || !logoRef.current || !flakeRef.current || !navRef.current) return;
      const logo = liquid(logoRef.current, drawAM(accent), 9), flake = liquid(flakeRef.current, drawFlake, 7);
      offs.push(() => { logo.dispose(); flake.dispose(); });
      const nav = navRef.current, links = linkRefs.current;
      let speed = 1, tt = 0, last = performance.now(), mx = 0.5, my = 0.7, active = -1, fx: number | null = null, fy = 0, fr = 0;
      const enter = () => (speed = 3), leave = () => (speed = 1);
      links[0]?.addEventListener('pointerenter', enter); links[0]?.addEventListener('pointerleave', leave);
      const move = (e: PointerEvent) => { const r = logoRef.current!.getBoundingClientRect(); mx = Math.min(1, Math.max(0, (e.clientX - r.left) / 220 + 0.5)); my = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / 220)); };
      addEventListener('pointermove', move, { passive: true });
      offs.push(() => removeEventListener('pointermove', move));
      const frame = () => {
        const now = performance.now(); tt += (now - last) / 1000 * speed; last = now;
        let a = 0; ITEMS.forEach((it, i) => { const s = document.getElementById(it.id); if (s && s.getBoundingClientRect().top <= innerHeight * 0.4) a = i; });
        let jump = false;
        if (a !== active) {
          jump = active === 0; active = a;
          links.forEach((l, i) => { l?.classList.toggle('on', i === a); if (l) { if (i === a) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current'); } });
          nav.classList.toggle('home', a === 0);
        }
        if (a !== 0 && links[a]) {   // on Home the snowflake just fades where it is
          const n = nav.getBoundingClientRect(), r = links[a]!.getBoundingClientRect();
          const tx = r.left - n.left + 8, ty = r.top - n.top + r.height / 2 - 1.5;
          if (fx === null || jump) { fx = tx; fy = ty; }
          fx += (tx - fx) * 0.2; fy += (ty - fy) * 0.2;
        }
        fr += 0.3;
        nav.style.setProperty('--fx', (fx ?? 0) + 'px'); nav.style.setProperty('--fy', fy + 'px'); nav.style.setProperty('--fr', fr + 'deg');
        logo.render(tt, mx, my); flake.render(tt * 1.4 + 3, mx, my);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); offs.forEach((f) => f()); };
  }, []);

  const go = (i: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    const s = document.getElementById(ITEMS[i].id); if (!s) return;
    const span = Math.max(0, s.offsetHeight - innerHeight);
    const it = ITEMS[i], at = it.fanAt != null && s.classList.contains('fanmode') ? it.fanAt : it.at;   // same points the scroll snaps to
    const top = s.offsetTop + span * at;
    const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;   // smooth-scroll mode
    (window as unknown as { __navJump?: number }).__navJump = performance.now() + 1800;   // the scene keeps pace with this jump
    if (lenis) lenis.scrollTo(top, { duration: 1.6 });
    else scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <nav id="snav" ref={navRef} className="home" aria-label="Sections">
      <canvas className="fl" ref={flakeRef} width={96} height={96} aria-hidden="true" />
      {ITEMS.map((it, i) =>
        i === 0 ? (
          <a key={it.id} className="lg" href="#hero" title="Home" aria-label="Aidan M. (home)" ref={(el) => { linkRefs.current[i] = el; }} onClick={go(i)}>
            <canvas ref={logoRef} width={180} height={180} aria-hidden="true" />
          </a>
        ) : (
          <a key={it.id} className="it" href={`#${it.id}`} ref={(el) => { linkRefs.current[i] = el; }} onClick={go(i)}><span className="full">{it.label}</span><span className="short" aria-hidden="true">{it.short}</span></a>
        )
      )}
    </nav>
  );
}

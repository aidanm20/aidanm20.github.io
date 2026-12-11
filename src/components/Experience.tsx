'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Nav from './Nav';
import WorkHud from './WorkHud';
import ProjectFan from './ProjectFan';
import Contact from './Contact';
import LabPanel from './LabPanel';
import { ABOUT, SERVICES, PROJECTS } from '@/content';

/* Section heights drive the scroll timeline (the 3D scene reads each section's scroll progress).
   The "new" scroll mode trims the dead zones between moments. */
const H_OLD = { hero: 150, about: 240, split: 420, work: 460, contact: 130 } as const;
/* about was 150/170: the "Ice to meet you." text was only fully up for ~25vh of scroll; now ~75vh */
const H_NEW = { hero: 130, about: 220, split: 370, work: 400, contact: 120 } as const;

/* Defaults: old shatter (triangles + flash), new scrolling (smooth + snap).
   ?shatter=new / ?scroll=old switch them back for comparison; ?name=crisp tries a sharper particle "Aidan";
   ?work=deck brings back the one-card-at-a-time deck (default is the fanned hand); ?lab=1 shows the switch panel. */
/* the fanned hand needs far less scroll than the deck (one beat instead of six) */
const WORK_FAN = { old: 340, new: 300 } as const;   // the deal plays on its own clock, so the section only needs room to rest on the hand
const DEFAULTS = { shatter: 'old', scroll: 'new', name: 'soft' } as const;
const NAME_MODES = ['soft', 'crisp'] as const;
const useSearch = () => useSyncExternalStore(() => () => {}, () => location.search, () => '');
const nameOf = (search: string) => {
  const v = new URLSearchParams(search).get('name');
  return (NAME_MODES as readonly string[]).includes(v ?? '') ? (v as string) : DEFAULTS.name;
};
const modeOf = (search: string, key: 'shatter' | 'scroll') => {
  const v = new URLSearchParams(search).get(key);
  return v === 'old' || v === 'new' ? v : DEFAULTS[key];
};

export default function Experience() {
  const search = useSearch();
  const shatter = modeOf(search, 'shatter'), scrollMode = modeOf(search, 'scroll'), lab = new URLSearchParams(search).get('lab') === '1', nameMode = nameOf(search);
  const workMode = new URLSearchParams(search).get('work') === 'deck' ? 'deck' : 'fan';
  // previews: ?lite=1 = the lighter phone-level scene on any screen, ?no3d=1 = the plain page shown when 3D can't run
  const forceLite = new URLSearchParams(search).get('lite') === '1', force2d = new URLSearchParams(search).get('no3d') === '1';
  const H = { ...(scrollMode === 'new' ? H_NEW : H_OLD), ...(workMode === 'fan' ? { work: WORK_FAN[scrollMode] } : {}) };

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null), about = useRef<HTMLElement>(null), split = useRef<HTMLElement>(null), work = useRef<HTMLElement>(null), contact = useRef<HTMLElement>(null);
  const mailHover = useRef(0);
  const [moved, setMoved] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [ready, setReady] = useState(false);

  /* always start at the top on load/reload (the intro is the first beat), instead of the browser restoring the old spot */
  useEffect(() => {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
  }, []);

  /* 3D scene */
  useEffect(() => {
    // no WebGL2 (old device, disabled GPU; three.js needs WebGL2)? show the content as a normal page instead
    const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
    try { if (sessionStorage.getItem('fb-dismissed')) document.body.classList.add('fb-dismissed'); } catch {}   // simple-version note stays closed for this visit
    if (!hasGL || force2d) { document.body.classList.add('no3d'); return; }
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lite = forceLite || matchMedia('(max-width: 820px), (pointer: coarse)').matches;
    const css = getComputedStyle(document.documentElement);
    const fam = (v: string) => css.getPropertyValue(v).trim() || 'serif';
    const ac = new AbortController();
    let handle: { stop: () => void } | null = null;
    import('@/three/experience')
      .then(({ start }) => start({
        canvas: canvasRef.current, signal: ac.signal, lite, reducedMotion: rm, shatter, name: nameMode, work: workMode,
        // with smooth scrolling on, the scene can follow more tightly (the scroll itself is already smoothed)
        follow: scrollMode === 'new' ? { rate: 10, cap: 2.4 } : { rate: 6, cap: 1.8 },
        secs: { hero: hero.current, about: about.current, split: split.current, work: work.current, contact: contact.current },
        fonts: { script: fam('--font-script'), accent: fam('--font-accent'), mono: fam('--font-mono') },
        getMailHover: () => mailHover.current,
      }))
      .then((h) => { if (ac.signal.aborted) h.stop(); else { handle = h; setReady(true); } })
      .catch((e) => { console.error('3D scene failed to start', e); document.body.classList.add('no3d'); });

    const onMove = () => setMoved(true);
    const onScroll = () => setScrolled(scrollY > 20);
    addEventListener('pointermove', onMove, { once: true, passive: true });
    addEventListener('scroll', onScroll, { passive: true });
    return () => { ac.abort(); handle?.stop(); removeEventListener('pointermove', onMove); removeEventListener('scroll', onScroll); };
  }, [shatter, scrollMode, nameMode, workMode, forceLite, force2d]);

  /* new scroll mode: even wheel/trackpad feel (Lenis) + soft snapping to each "beat" */
  useEffect(() => {
    if (scrollMode !== 'new' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true, off = () => {};
    (async () => {
      const [{ default: Lenis }, { default: Snap }] = await Promise.all([import('lenis'), import('lenis/snap')]);
      if (!alive) return;
      const lenis = new Lenis({ autoRaf: true, lerp: 0.1, wheelMultiplier: 0.85 });
      const snap = new Snap(lenis, { type: 'proximity', distanceThreshold: '30%', debounce: 260, duration: 0.9 });
      (window as unknown as { __lenis?: unknown }).__lenis = lenis;
      let removers: (() => void)[] = [];
      const at = (el: HTMLElement | null, f: number) => (el ? el.offsetTop + Math.max(0, el.offsetHeight - innerHeight) * f : 0);
      const place = () => {
        removers.forEach((r) => r()); removers = [];
        const beats = [0, at(about.current, 0.5),   // middle of the Ice-to-meet-you hold
          ...[0.2, 0.4, 0.75].map((f) => at(split.current, f)),                                  // each service as it breaks off, then all three held
          ...(workMode === 'fan' ? [at(work.current, 0.5)]                                        // the fanned hand, fully dealt
            : PROJECTS.map((_, i) => at(work.current, 0.2 + (i * 0.58) / (PROJECTS.length - 1)))), // each card's dwell
          at(contact.current, 1)];
        beats.forEach((y) => removers.push(snap.add(y)));
      };
      place(); addEventListener('resize', place);
      off = () => { removeEventListener('resize', place); removers.forEach((r) => r()); snap.destroy(); lenis.destroy(); delete (window as unknown as { __lenis?: unknown }).__lenis; };
    })();
    return () => { alive = false; off(); };
  }, [scrollMode, workMode]);

  return (
    <>
      <canvas id="c" ref={canvasRef} aria-hidden="true" className={ready ? 'on' : ''} />
      <div id="wipe" aria-hidden="true" className={moved || scrolled ? 'gone' : ''}>wipe the glass</div>
      <div id="scrollhint" aria-hidden="true" className={scrolled ? 'gone' : ''}>scroll<span>↓</span></div>

      <Nav />
      {/* only visible on the no-3D page (CSS): tells people there's more to see, without blaming their device */}
      <div className="fb-note" role="note">
        <span>You&apos;re seeing the simple version. This site has a 3D glass snowman that couldn&apos;t load here. Open it in Chrome or Edge on a computer to see it.</span>
        <button type="button" aria-label="Dismiss" onClick={() => { document.body.classList.add('fb-dismissed'); try { sessionStorage.setItem('fb-dismissed', '1'); } catch {} }}>✕</button>
      </div>
      {lab &&<LabPanel shatter={shatter} scroll={scrollMode} name={nameMode} work={workMode} />}

      <main>
        <section id="hero" ref={hero} className="sec hero" style={{ height: `${H.hero}vh` }}>
          <div className="stick"><h1 className="sr-only">Aidan M. · full stack developer</h1>
            {/* only shown when 3D can't run (the particle "Aidan" is drawn by the scene otherwise) */}
            <div className="hero-2d" aria-hidden="true"><span className="nm">Aidan</span><span className="tagline">Full Stack Developer</span></div>
          </div>
        </section>

        <section id="about" ref={about} className="sec about" style={{ height: `${H.about}vh` }} aria-labelledby="about-h">
          <div className="stick">
            <div className="about-copy">
              <h2 id="about-h">{ABOUT.heading}</h2>
              <p>{ABOUT.body}</p>
            </div>
          </div>
        </section>

        <section id="split" ref={split} className="sec split" style={{ height: `${H.split}vh` }} aria-label="Services">
          <div className="stick">
            <h2 className="sr-only">Services</h2>
            <div className="parts">
              {SERVICES.map((s, i) => (
                <div className="part" data-i={i} key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  <div className="tagline">{s.tools}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="work" ref={work} className={`sec work${workMode === 'fan' ? ' fanmode' : ''}`} style={{ height: `${H.work}vh` }} aria-label="Projects">
          <div className="stick"><h2 className="sr-only">Projects</h2>{workMode === 'fan' ? <ProjectFan /> : <WorkHud />}</div>
        </section>

        <section id="contact" ref={contact} className="sec contact" style={{ height: `${H.contact}vh` }} aria-label="Contact">
          <div className="stick">
            <Contact onMailHover={(v) => (mailHover.current = v)} />
            <footer className="foot"><span>© 2026 Aidan M.</span><span className="am">AM</span></footer>
          </div>
        </section>
      </main>
    </>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { PROJECTS, type Project } from '@/content';

/* Text under the 3D card deck (the scene says which card is in front via 'deck:index'),
   a Details button that opens a project panel, and a plain list used when 3D isn't available. */
export default function WorkHud() {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState<Project | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const on = (e: Event) => setI((e as CustomEvent<number>).detail);
    addEventListener('deck:index', on);
    return () => removeEventListener('deck:index', on);
  }, []);

  useEffect(() => {
    const d = dlg.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const p = PROJECTS[i];
  return (
    <>
      <div className="work-hud" aria-live="polite">
        <h3>{p.name}</h3>
        <p>{p.blurb}</p>
        <div className="tagline">{p.tag}{p.credit ? ` · ${p.credit}` : ''}</div>
        <div className="links">
          <button type="button" onClick={() => setOpen(p)}>Details</button>
          {p.live && <a href={p.live} target="_blank" rel="noopener noreferrer">Live ↗</a>}
          <a href={p.repo} target="_blank" rel="noopener noreferrer">Code ↗</a>
        </div>
        <div className="count">{String(i + 1).padStart(2, '0')} / {String(PROJECTS.length).padStart(2, '0')}</div>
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

      <dialog ref={dlg} className="proj-dialog" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dlg.current) setOpen(null); }} aria-labelledby="pd-title">
        {open && (
          <div className="pd">
            <button type="button" className="pd-x" onClick={() => setOpen(null)} aria-label="Close">×</button>
            {(open.cover || open.shot) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={open.shot || open.cover} alt={`${open.name} screenshot`} className="pd-img" />
            )}
            <h3 id="pd-title">{open.name}</h3>
            <p>{open.blurb}</p>
            <div className="tagline">{open.tag}{open.credit ? ` · ${open.credit}` : ''}</div>
            <div className="links">
              {open.live && <a href={open.live} target="_blank" rel="noopener noreferrer">Visit live site ↗</a>}
              <a href={open.repo} target="_blank" rel="noopener noreferrer">View code on GitHub ↗</a>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

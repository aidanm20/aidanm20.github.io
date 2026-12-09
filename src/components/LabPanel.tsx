'use client';

/* Mockup switch panel (only with ?lab=1): compare the old and new shatter / scrolling. Links reload the page. */
export default function LabPanel({ shatter, scroll, name, work }: { shatter: string; scroll: string; name: string; work: string }) {
  const href = (s: string, sc: string, n = name, w = work) => `?lab=1&shatter=${s}&scroll=${sc}&name=${n}&work=${w}`;
  return (
    <div className="lab" role="group" aria-label="Mockup switches">
      <div className="row"><span className="lbl">Shatter</span>
        <a href={href('old', scroll)} className={shatter === 'old' ? 'on' : ''}>Old · triangles + flash</a>
        <a href={href('new', scroll)} className={shatter === 'new' ? 'on' : ''}>New · real chunks</a>
      </div>
      <div className="row"><span className="lbl">Scrolling</span>
        <a href={href(shatter, 'old')} className={scroll === 'old' ? 'on' : ''}>Old</a>
        <a href={href(shatter, 'new')} className={scroll === 'new' ? 'on' : ''}>New · smooth + snap</a>
      </div>
      <div className="row"><span className="lbl">Name</span>
        <a href={href(shatter, scroll, 'soft')} className={name === 'soft' ? 'on' : ''}>Soft · current</a>
        <a href={href(shatter, scroll, 'crisp')} className={name === 'crisp' ? 'on' : ''}>Crisp · sharper dots</a>
      </div>
      <div className="row"><span className="lbl">Work</span>
        <a href={href(shatter, scroll, name, 'fan')} className={work === 'fan' ? 'on' : ''}>Fanned hand</a>
        <a href={href(shatter, scroll, name, 'deck')} className={work === 'deck' ? 'on' : ''}>Old deck</a>
      </div>
    </div>
  );
}

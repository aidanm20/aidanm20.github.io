'use client';

import { useRef, useState } from 'react';
import { CONTACT } from '@/content';

/* The email address is never in the HTML or the JS as plain text: it's stored as reversed, XOR-scrambled
   char codes and only assembled after a real (trusted) click. Stops the bulk of address-harvesting bots. */
const EMAIL_CODES = [122, 120, 116, 57, 123, 126, 118, 122, 112, 87, 37, 39, 39, 38, 122, 121, 118, 115, 126, 118];
const decode = () => String.fromCharCode(...EMAIL_CODES.slice().reverse().map((c) => c ^ 23));

export const GH = 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';
const LI = 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';

function flakes(x: number, y: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('i'); el.className = 'flake'; el.textContent = '❄'; el.setAttribute('aria-hidden', 'true');
    el.style.left = x + 'px'; el.style.top = y + 'px'; document.body.appendChild(el);
    const a = Math.random() * 6.283, d = 80 * (0.4 + Math.random() * 0.8);
    requestAnimationFrame(() => { el.style.transform = `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${Math.random() * 540}deg)`; el.style.opacity = '0'; });
    setTimeout(() => el.remove(), 1200);
  }
}

/* glass buttons lean toward the cursor with a moving highlight */
const magnet = {
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
    const b = e.currentTarget, r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    b.style.setProperty('--mx', (x / r.width * 100) + '%'); b.style.setProperty('--my', (y / r.height * 100) + '%');
    b.style.transform = `translate(${(x - r.width / 2) * 0.18}px,${(y - r.height / 2) * 0.25}px)`;
  },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ''; },
};

export default function Contact({ onMailHover }: { onMailHover: (v: number) => void }) {
  const [toast, setToast] = useState('');
  const last = useRef(0), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const email = async (e: React.MouseEvent) => {
    flakes(e.clientX, e.clientY);
    if (!e.isTrusted || Date.now() - last.current < 1500) return;   // ignore scripted clicks + double fires
    last.current = Date.now();
    const addr = decode();
    let copied = false; try { await navigator.clipboard.writeText(addr); copied = true; } catch {}
    setToast(copied ? `Copied ❄  ${addr}` : addr);
    clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 3200);
    setTimeout(() => { location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent('Hey Aidan!'); }, 450);
  };

  return (
    <div className="contact-copy">
      <h2>Let&apos;s build<br />something.</h2>
      <div className="cta2">
        <a className="ic" href={CONTACT.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" {...magnet} onClick={(e) => flakes(e.clientX, e.clientY)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GH} /></svg>
        </a>
        <button className="mail" type="button" {...magnet} onPointerEnter={() => onMailHover(1)} onPointerLeave={(e) => { onMailHover(0); magnet.onPointerLeave(e); }} onFocus={() => onMailHover(1)} onBlur={() => onMailHover(0)} onClick={email}>
          <span className="lbl">Email me</span>
        </button>
        <a className="ic" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" {...magnet} onClick={(e) => flakes(e.clientX, e.clientY)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={LI} /></svg>
        </a>
      </div>
      <div className="avail">{CONTACT.availability}</div>
      <div id="mailtoast" role="status" className={toast ? 'on' : ''}>{toast}</div>
    </div>
  );
}

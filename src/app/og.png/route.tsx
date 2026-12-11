import { ImageResponse } from 'next/og';

/* The preview card shown when the link is shared (LinkedIn, iMessage, Slack...). Drawn once at build time and saved
   as /og.png (a real .png file name, so GitHub Pages serves it as an image). layout.tsx points the share tags here. */
export const dynamic = 'force-static';
const size = { width: 1200, height: 630 };

export function GET() {
  const flake = (
    <svg width="220" height="220" viewBox="-32 -32 64 64" style={{ position: 'absolute', right: 90, top: 205 }}>
      <g stroke="#2a6fb3" strokeLinecap="round" fill="none" strokeWidth="3.6">
        <path d="M0 0V-26M0 0L22.5 -13M0 0L22.5 13M0 0V26M0 0L-22.5 13M0 0L-22.5 -13" />
      </g>
    </svg>
  );
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 90px', position: 'relative',
        background: 'linear-gradient(160deg, #ffffff 0%, #eef5fb 45%, #cfe3f4 100%)', color: '#12294a' }}>
        {flake}
        <div style={{ fontSize: 30, letterSpacing: 8, textTransform: 'uppercase', opacity: 0.6 }}>Portfolio</div>
        <div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -4, marginTop: 10 }}>Aidan M.</div>
        <div style={{ fontSize: 38, marginTop: 18, maxWidth: 760, opacity: 0.8 }}>Full-stack developer · CS @ Monmouth · D1 tennis</div>
        <div style={{ fontSize: 26, marginTop: 34, letterSpacing: 5, textTransform: 'uppercase', color: '#2a6fb3' }}>Open to internships &amp; freelance</div>
      </div>
    ),
    size,
  );
}

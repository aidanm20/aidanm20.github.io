import Link from 'next/link';

export const metadata = { title: 'Melted · Aidan M.' };

export default function NotFound() {
  return (
    <main className="nf">
      <div className="nf-flake" aria-hidden="true">❄</div>
      <h1>This page melted.</h1>
      <p>Whatever was here isn&apos;t anymore (or never was).</p>
      <Link href="/" className="nf-btn">Back to the snow</Link>
    </main>
  );
}

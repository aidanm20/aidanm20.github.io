# Aidan M. — portfolio site

Next.js 16 + three.js. A single scroll-driven page:

**frost wipe → graffiti particle name → glass snowman ("Ice to meet you.") → snowman shatters into big glass shards (services) → six shards are dealt into a fanned hand of project cards → the cards turn back into shards and the snowman reforms (contact)**

The original prototype this was built from is saved untouched in `../prototype-2026-12-01/`.

## Run it

```powershell
npm install        # first time only
npm run dev -- -p 3210
```

Open <http://localhost:3210>. (Port 3000 is often taken by other projects, so 3210 is used here.)

Production check:

```powershell
npm run build
npx next start -p 3211
```

## Edit the words

Everything you'd want to change is in **`src/content.ts`**: projects (name, tech tags, description, live/code links, screenshots/covers), the intro, services, contact line and site title.

### Project covers

- `shot`: a landscape screenshot (~1.27:1) in `public/covers/`, shown at the top of the generated card.
- `cover`: a **finished cover design** (portrait **5:7**, e.g. 1120×1560 from Figma) in `public/covers/`. When set, it replaces the generated card entirely (the icy frame stays).

## Where things live

| Path | What |
|---|---|
| `src/content.ts` | All copy + project data |
| `src/components/Experience.tsx` | Page layout: sections, hints, starts the 3D scene |
| `src/components/Nav.tsx` | Navbar: liquid-ice AM logo + snowflake marker |
| `src/components/Contact.tsx` | Contact buttons + email (address is scrambled, never plain text) |
| `src/components/ProjectFan.tsx` | Projects as a fanned hand of glass cards (default); click one to bring it up close and flip it |
| `src/components/WorkHud.tsx` | Text + links under the project deck | (old deck, `?work=deck`) |
| `src/three/experience.js` | The scroll timeline: what the snowman, particles, shards and cards do at each point |
| `src/three/winter.js` | Snow, sky, frost overlay, particle name, card deck, section progress |
| `src/three/snow3.js` | Snowman model loading, surface sampling, glass shards |
| `src/three/liquid.js` | The liquid-ice shader for the logo + snowflake |
| `public/models/snowman_blender.opt.glb` | The snowman (meshopt-compressed, 358 KB). Source: `../prototype-2026-12-01/mockups/assets/snowman.blend` |
| `next.config.ts` | Static export settings (the build writes plain files to `out/`) |
| `src/app/layout.tsx` | Page metadata and the Content-Security-Policy `<meta>` tag |
| `.github/workflows/pages.yml` | Builds and publishes the site to GitHub Pages on every push to `master` |

Section heights (and so the pacing of each part) are in `Experience.tsx` (`const H`).

## Deploying

The site is live at **https://aidanm20.github.io**. Every push to `master` runs `.github/workflows/pages.yml`, which
builds the static export and publishes it to GitHub Pages (Settings → Pages → Source: GitHub Actions).

To check the production build locally: `npm run build`, then serve the `out/` folder (for example `npx serve out`).

## Built-in behaviour worth knowing

- **Phones / touch**: lighter 3D (fewer particles and shards, lower resolution), stacked layouts, short nav labels on small screens.
- **Reduced motion** (OS setting): no frost wipe, no particle swirl intro, calmer shards, instant nav jumps.
- **Fast scrolling** is never blocked; the 3D scene catches up at up to ~1.8 screens/sec so animations stay watchable.
- **Fonts** are self-hosted by `next/font` (no Google requests at runtime).

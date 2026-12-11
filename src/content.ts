/* All of the site's words live here, so you can edit copy without touching any 3D code. */

export type Project = {
  name: string;
  tag: string;        // short tech line (shown on the card + under the title)
  blurb: string;      // 1–2 sentences shown under the deck
  live?: string;      // live demo URL
  repo: string;       // GitHub URL
  credit?: string;    // collaborators
  shot?: string;      // screenshot shown on the generated cover (landscape ~1.27:1, in /public/covers)
  cover?: string;     // a finished cover design (portrait 5:7, e.g. from Figma) — replaces the generated cover entirely
};

export const PROJECTS: Project[] = [
  {
    name: 'Apato',
    tag: 'Next.js · Supabase · Mapbox · Claude API',
    blurb: 'Apartment comparison that weighs real monthly cost, commute, must-haves and lifestyle fit. An AI guide named Rae asks only the questions that could change your decision, then ranks your options.',
    live: 'https://apatotest.vercel.app/',
    repo: 'https://github.com/aidanm20/Apato',
    credit: 'with Yuchun Zhang',
    shot: '/covers/apato.jpg',
  },
  {
    name: 'Reimagining Belonging',
    tag: 'Mapbox · Node · Express · MongoDB',
    blurb: 'A scroll-driven web story about what "home" means for Gen Z: an interactive migration map, seven participant stories, and a tool to generate your own belonging icon.',
    live: 'https://aidanm20.github.io/Reimagining_Belonging/',
    repo: 'https://github.com/aidanm20/Reimagining_Belonging',
    credit: 'with Yuchun Zhang',
    shot: '/covers/belonging.jpg',
  },
  {
    name: 'PRJKTSPRSPD',
    tag: 'Three.js · Web Audio · IndexedDB',
    blurb: 'A free music app for sped-up and pitched songs: a 3D vaporwave visualizer, a mixer for speed, pitch and reverb, nightcore/lofi presets, a pomodoro timer, and songs saved right in your browser.',
    live: 'https://musicapp-lovat-five.vercel.app',
    repo: 'https://github.com/aidanm20/PRJKTSPRSPD',
    shot: '/covers/prjkt.jpg',
  },
  {
    name: 'Orebit',
    tag: 'JavaScript · HTML · CSS',
    blurb: 'A merge-and-idle mining game for the browser: mine ore, merge it into glowing gems, link stars into constellations, open relic crates, then go Supernova to start a new star system.',
    live: 'https://aidanm20.github.io/orebit/',
    repo: 'https://github.com/aidanm20/orebit',
    shot: '/covers/orebit.jpg',
  },
  {
    name: 'aidanNikki',
    tag: 'Astro · Svelte',
    blurb: 'Aidan 日記 (Nikki): my developer journal, where I write up what I build and what I learned along the way.',
    live: 'https://www.aidannikki.com',
    repo: 'https://github.com/aidanm20/aidanNikki',
    shot: '/covers/nikki.jpg',
  },
  {
    name: 'Polar Bear Fishing',
    tag: 'Three.js · Web Audio · JavaScript',
    blurb: 'A cozy cel-shaded 3D fishing game that runs from a single file. Each day has three mini games (leaping fish, a spinning reel, glowing rhythm lanes), 24 fish to catch, and Career and Chill modes.',
    live: 'https://aidanm20.github.io/286_fishingGame/',
    repo: 'https://github.com/aidanm20/286_fishingGame',
    shot: '/covers/fishing.jpg',
  },
];

export const ABOUT = {
  heading: 'Ice to meet you.',
  body: "I'm Aidan, a CS Sophomore & D1 tennis player at Monmouth University. I like building things and I'd love to work with you!",
};

export const SERVICES = [
  { title: 'Creative coding', body: '3D, shaders, particles and motion. The stuff that makes people stop scrolling, like this snowman.', tools: 'Three.js · WebGL · Blender' },
  { title: 'Frontend', body: 'Fast, responsive sites and web apps that feel good to use, from landing pages to full products.', tools: 'React · Next.js · Tailwind' },
  { title: 'Backend & data', body: "APIs, databases, auth and AI features. The part you don't see, but nothing stands without it.", tools: 'Node · SQL · Supabase · MongoDB · Claude API' },
];

export const CONTACT = {
  heading: "Let's build something.",
  availability: 'Open to internships & freelance',
  github: 'https://github.com/aidanm20',
  linkedin: 'https://www.linkedin.com/in/aidanm20/',
  // The email address is NOT stored here in plain text: see `EMAIL_CODES` in components/Contact.tsx.
};

export const SITE = {
  name: 'Aidan M.',
  title: 'Aidan M. · Full-Stack Developer',
  description: 'CS sophomore & D1 tennis player at Monmouth University. I build creative, interactive websites: 3D, motion, frontend and backend.',
};

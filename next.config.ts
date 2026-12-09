import type { NextConfig } from "next";

/* The site is a static export (`next build` writes plain files to out/) hosted on GitHub Pages at
   https://aidanm20.github.io. Pages can't send custom response headers, so the Content-Security-Policy is a
   <meta> tag in app/layout.tsx instead of a header here. */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

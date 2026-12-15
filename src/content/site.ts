/*
 * site.ts — all of the site's words live here.
 * Replace the placeholder text with your own; the pages read from this file.
 */

export const site = {
  name: "Cooper Lew",
  tagline: "portfolio — projects and things I've built",
  description: "Cooper Lew's portfolio — about me and my projects.",
  location: "irvine, california",
  email: "cooperwl@uci.edu",
  updated: "2026-12-14",
  github: "https://github.com/cooptr",
  links: [
    { label: "github", href: "https://github.com/cooptr" },
    { label: "email", href: "mailto:cooperwl@uci.edu" },
  ],
};

export const nav = [
  { label: "about", href: "/" },
  { label: "projects", href: "/projects" },
] as const;

export type Project = {
  name: string;
  year: string;
  summary: string;
  tags: string[];
  href?: string;
};

export const projects: Project[] = [
  {
    name: "LidarViewer",
    year: "2026",
    summary:
      "A lightweight 3D point cloud viewer for LiDAR scans (LAS 1.2–1.4) and ASCII PLY files. Orbit camera, live recoloring by height, intensity, confidence or classification, and an in-app file browser.",
    tags: ["c++17", "opengl", "imgui", "cmake"],
    href: "https://github.com/cooptr/LidarViewer",
  },
  {
    name: "ProductMatch",
    year: "2026",
    summary:
      "A Chrome/Edge side-panel extension with a small Node backend. It turns products you like into decision rules, audits product pages as you browse, and searches for matching alternatives.",
    tags: ["typescript", "chrome extension", "hono", "llm"],
    href: "https://github.com/cooptr/ProductMatch",
  },
  {
    name: "movie-night",
    year: "2025",
    summary:
      "Scrapes a Letterboxd watchlist, fetching every page concurrently, to help pick something to watch.",
    tags: ["python", "asyncio", "beautifulsoup"],
    href: "https://github.com/cooptr/movie-night",
  },
  {
    name: "personal-website",
    year: "2026",
    summary: "This site. Next.js and Tailwind, with every design value in a single tokens.css file.",
    tags: ["next.js", "tailwind"],
  },
];

export const about = {
  paragraphs: [
    "Hi — I'm Cooper Lew. Write a few sentences here about who you are, what you do, and what you're interested in.",
    "Add a second paragraph about how you got here, or what you're working toward. Keep it plain and personal.",
  ],
  facts: [
    { label: "based in", value: "irvine, california" },
    { label: "currently", value: "studying / working on ..." },
    { label: "interests", value: "web, design, books" },
    { label: "tools", value: "linux, vim, firefox" },
  ],
};

/*
 * site.ts — all of the site's words live here.
 * Replace the placeholder text with your own; the pages read from this file.
 */

export const site = {
  name: "Cooper Lew",
  tagline: "UCI 2028 Computer Science Student",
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
  /** AI-written description and tags, used on the projects page only. */
  detail?: { summary: string; tags: string[] };
};

/*
 * Projects come from GitHub automatically (see src/lib/github.ts).
 * For each public repo of `user`:
 *   year     → when the repo was created
 *   summary  → the repo's "About" text, else the README's first paragraph
 *   tags     → repo topics, main languages, and libraries/tools detected
 *              from its files (package.json, CMakeLists.txt, imports, ...)
 * On the projects page, Gemini (free tier) rewrites the description and tags
 * from the repo's files, via an hourly GitHub Action that commits
 * src/content/ai-descriptions.json (see README). The about
 * page keeps the GitHub text above. Overrides below win on both pages.
 * Results are cached for an hour. In dev, /dev/github forces a fresh check
 * and gives a ready-to-paste override for each project.
 */
export type ProjectOverride = {
  /** Replaces the description from GitHub. */
  summary?: string;
  /** Replaces the whole tag list. */
  tags?: string[];
  /** Tags to drop from the detected list (ignored if `tags` is set). */
  removeTags?: string[];
  /** Replaces the year (normally when the repo was created). */
  year?: string;
};

export const github = {
  user: "cooptr",
  /** Repos to leave off the site. */
  hide: ["learnreact"],
  /** Shown first, in this order. Everything else follows, newest first. */
  pinned: ["LidarViewer", "ProductMatch", "movie-night"],
  includeForks: false,
  /**
   * Hand edits, keyed by repo name. Anything set here wins over GitHub.
   * Delete an entry to go back to what GitHub says.
   */
  overrides: {
    // movie-night has no About text or README yet, so its description lives here.
    "movie-night": {
      summary:
        "Scrapes a Letterboxd watchlist, fetching every page concurrently, to help pick something to watch.",
    },
  } as Record<string, ProjectOverride>,
};

/** Projects that aren't public repos (or don't live on GitHub), listed after the rest. */
export const extraProjects: Project[] = [
  {
    name: "personal-website",
    year: "2026",
    summary: "This site. Next.js and Tailwind, with every design value in a single tokens.css file.",
    tags: ["next.js", "tailwind"],
  },
];

/** Shown only if GitHub can't be reached. */
export const fallbackProjects: Project[] = [
  {
    name: "LidarViewer",
    year: "2026",
    summary:
      "A lightweight 3D point cloud viewer for LiDAR scans (LAS 1.2–1.4) and ASCII PLY files. Orbit camera, live recoloring by height, intensity, confidence or classification, and an in-app file browser.",
    tags: ["c++", "opengl", "imgui", "cmake"],
    href: "https://github.com/cooptr/LidarViewer",
  },
  {
    name: "ProductMatch",
    year: "2026",
    summary:
      "A Chrome/Edge side-panel extension with a small Node backend. It turns products you like into decision rules, audits product pages as you browse, and searches for matching alternatives.",
    tags: ["typescript", "chrome extension", "hono"],
    href: "https://github.com/cooptr/ProductMatch",
  },
  {
    name: "movie-night",
    year: "2026",
    summary:
      "Scrapes a Letterboxd watchlist, fetching every page concurrently, to help pick something to watch.",
    tags: ["python", "asyncio", "beautifulsoup"],
    href: "https://github.com/cooptr/movie-night",
  },
];

export const about = {
  paragraphs: [
    "Hi — I'm Cooper Lew. Write a few sentences here about who you are, what you do, and what you're interested in.",
    "Add a second paragraph about how you got here, or what you're working toward. Keep it plain and personal.",
  ],
  /**
   * The project cards on the about page, in this order. Hand-picked: new
   * repos never show up here unless you add their name. The card text
   * (summary, year, tags) still comes from GitHub or your overrides.
   */
  featured: ["LidarViewer", "ProductMatch", "movie-night"],
};

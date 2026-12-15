/*
 * site.ts — all of the site's words live here.
 * Replace the placeholder text with your own; the pages read from this file.
 */

export const site = {
  name: "your name",
  tagline: "a small corner of the internet",
  description: "Personal website — about me and my projects.",
  location: "somewhere, earth",
  email: "you@example.com",
  updated: "2026-12-14",
  github: "https://github.com/cooptr",
  links: [
    { label: "github", href: "https://github.com/cooptr" },
    { label: "email", href: "mailto:you@example.com" },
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
    name: "personal-website",
    year: "2026",
    summary: "This site. Next.js, Tailwind and a single tokens.css file.",
    tags: ["next.js", "tailwind"],
    href: "https://github.com/cooptr",
  },
  {
    name: "project-two",
    year: "2026",
    summary: "One or two sentences about what it does and why you made it.",
    tags: ["python"],
  },
  {
    name: "project-three",
    year: "2025",
    summary: "One or two sentences about what it does and why you made it.",
    tags: ["typescript", "cli"],
  },
];

export const about = {
  paragraphs: [
    "Hi — I'm [your name]. Write a few sentences here about who you are, what you do, and what you're interested in.",
    "Add a second paragraph about how you got here, or what you're working toward. Keep it plain and personal.",
  ],
  facts: [
    { label: "based in", value: "somewhere, earth" },
    { label: "currently", value: "studying / working on ..." },
    { label: "interests", value: "web, design, books" },
    { label: "tools", value: "linux, vim, firefox" },
  ],
};

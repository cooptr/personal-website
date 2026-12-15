/*
 * posts.ts — writing. Each post's body is a list of blocks so it stays
 * plain data; add a post by adding an object to the array.
 */

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "quote"; text: string };

export type Post = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  body: Block[];
};

export const posts: Post[] = [
  {
    slug: "hello-world",
    title: "hello, world",
    date: "2026-12-10",
    summary: "Why I made this site and what I plan to put here.",
    body: [
      { type: "p", text: "This is the first post. Replace it with your own words." },
      { type: "h2", text: "why a personal site" },
      {
        type: "p",
        text: "A personal site is a place you own. It loads quickly, it doesn't change its rules on you, and it can look however you want.",
      },
      { type: "ul", items: ["notes on things I'm learning", "write-ups of projects", "lists of things I like"] },
      { type: "quote", text: "Small and plain is a feature." },
    ],
  },
];

export const sortedPosts = [...posts].sort((a, b) => b.date.localeCompare(a.date));
export const getPost = (slug: string) => posts.find((p) => p.slug === slug);

# personal-website

A small personal site built with Next.js (App Router) and Tailwind CSS v4.
The look is minimal "old web": olive and cream, monospace type, square boxes.

## Editing

| What | Where |
| --- | --- |
| Colors, fonts, sizes, spacing | `src/styles/tokens.css` (the single source of truth) |
| Name, intro, links, projects, about | `src/content/site.ts` |
| Blog posts | `src/content/posts.ts` |
| Page layout (header, sidebar, footer) | `src/app/layout.tsx`, `src/components/` |

`src/app/globals.css` maps the tokens into Tailwind, so `bg-olive`, `text-ink`,
`text-link`, `max-w-site` and similar utilities all read from `tokens.css`.
Token names are deliberately not Tailwind namespaces (`--olive`, not
`--color-olive`) to avoid self-referencing CSS variables.

## Commands

```bash
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

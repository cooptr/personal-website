# personal-website

A small personal site built with Next.js (App Router) and Tailwind CSS v4.
The look is minimal "old web": olive and cream, monospace type, square boxes.

## Editing

| What | Where |
| --- | --- |
| Colors, fonts, sizes, spacing | `src/styles/tokens.css` (the single source of truth) |
| Name, links, about text | `src/content/site.ts` |
| Which GitHub repos show, order, year overrides | `github` settings in `src/content/site.ts` |
| Page layout (header, sidebar, footer) | `src/app/layout.tsx`, `src/components/` |

`src/app/globals.css` maps the tokens into Tailwind, so `bg-olive`, `text-ink`,
`text-link`, `max-w-site` and similar utilities all read from `tokens.css`.
Token names are deliberately not Tailwind namespaces (`--olive`, not
`--color-olive`) to avoid self-referencing CSS variables.

## Projects from GitHub

The projects list is built from the public repos of `github.user`
(`src/lib/github.ts`) and cached for an hour:

- **year**: when the repo was created (`github.yearOverrides` to change one)
- **summary**: the repo's GitHub "About" text, else the README's first
  paragraph, else `github.fallbackSummaries`
- **tags**: repo topics, languages making up at least 10% of the code, and
  libraries/tools found in its files (package.json, manifest.json,
  CMakeLists.txt, Python imports, Dockerfile, ...). Up to 6 per project.

In development, open **/dev/github** (linked in the sidebar) to see where each
summary and tag came from and to **force a fresh check**. Without a token,
GitHub allows 60 API requests an hour (each check uses about 9). To raise that,
copy `.env.example` to `.env.local` and add a `GITHUB_TOKEN`.

## Commands

```bash
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

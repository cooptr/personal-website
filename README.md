# personal-website

A small personal site built with Next.js (App Router) and Tailwind CSS v4.
The look is minimal "old web": olive and cream, monospace type, square boxes.

## Editing

| What | Where |
| --- | --- |
| Colors, fonts, sizes, spacing | `src/styles/tokens.css` (the single source of truth) |
| Name, links, about text | `src/content/site.ts` |
| Project cards on the about page (hand-picked, never auto-updated) | `about.featured` in `src/content/site.ts` |
| Which GitHub repos show, their order, hand edits | `github` settings in `src/content/site.ts` |
| Page layout (header, sidebar, footer) | `src/app/layout.tsx`, `src/components/` |

`src/app/globals.css` maps the tokens into Tailwind, so `bg-olive`, `text-ink`,
`text-link`, `max-w-site` and similar utilities all read from `tokens.css`.
Token names are deliberately not Tailwind namespaces (`--olive`, not
`--color-olive`) to avoid self-referencing CSS variables.

## Projects from GitHub

The projects list is built from the public repos of `github.user`
(`src/lib/github.ts`) and cached for an hour:

- **year**: when the repo was created
- **summary**: the repo's GitHub "About" text, else the README's first paragraph
- **tags**: repo topics, languages making up at least 10% of the code, and
  libraries/tools found in its files (package.json, manifest.json,
  CMakeLists.txt, Python imports, Dockerfile, ...). Up to 6 per project.

### AI-written descriptions (projects page only)

The projects page uses a description and tags written by Gemini (free tier)
from each repo's README, language mix, file tree, manifest files and a sample
of its source files. The about page keeps the plain GitHub text.

- They're written by the **describe projects** GitHub Action
  (`.github/workflows/describe-projects.yml`), hourly. It runs
  `scripts/describe-projects.ts`, which only sends repos whose files changed,
  and commits `src/content/ai-descriptions.json`. That commit redeploys the site.
- Hourly trigger: GitHub's own `schedule` never fired for this repo, so a
  cron-job.org job ("personal-website: describe projects (hourly)") calls
  GitHub's workflow-dispatch API at :17 past every hour. It uses a fine-grained
  token limited to this repo with Actions read/write, stored only at
  cron-job.org; it expires after a year, so replace it in that job's headers
  when it does. The `schedule` in the workflow stays as a backup.
- The site never calls Gemini itself (a slow call would break builds and refreshes).
- Setup: add a repository secret `GEMINI_API_KEY` (Settings → Secrets and
  variables → Actions). A free key comes from Google AI Studio.
- Rewrite now: Actions tab → describe projects → Run workflow (tick "force"
  to redo unchanged repos). Locally: `GEMINI_API_KEY=... npx tsx scripts/describe-projects.ts [--force] [repo]`.
- The model defaults to `gemini-3.8-flash` (`GEMINI_MODEL` to change it); bump
  `PROMPT_VERSION` in `src/lib/describe.ts` after editing the prompt.
- Free-tier prompts may be used by Google to improve its products. The repos
  are public, so nothing private is sent.
- Overrides in `github.overrides` still win on both pages.

### Fixing something that looks off

1. **Best:** fix it on GitHub (the repo's About text, README or topics). The
   site picks it up at the next check.
2. **Or by hand:** add an entry to `github.overrides` in `src/content/site.ts`.
   Anything set there wins over GitHub:

   ```ts
   overrides: {
     "LidarViewer": {
       summary: "My own description.",   // replaces the description
       tags: ["c++", "opengl"],          // replaces all tags
       removeTags: ["glfw"],             // or: drop just these tags
       year: "2025",                     // replaces the year
     },
   },
   ```

   Delete the entry to go back to what GitHub says.

In development, open **/dev/github** (linked in the sidebar) to see where each
summary and tag came from, get a ready-to-paste override for any project, and
**force a fresh check**. Without a token,
GitHub allows 60 API requests an hour (each check uses about 9). To raise that,
copy `.env.example` to `.env.local` and add a `GITHUB_TOKEN`.

## Private /dev tools

`/dev/*` is guarded by `src/proxy.ts` and `src/lib/devAccess.ts`:

| `DEV_TOOLS_PASSWORD` | `npm run dev` | deployed site |
| --- | --- | --- |
| not set | open | 404 (doesn't exist) |
| set | password prompt | password prompt |

The prompt is the browser's built-in login (HTTP Basic auth). Username is
`cooptr` unless `DEV_TOOLS_USER` is set. Use a long random password
(`openssl rand -base64 24`), and only over HTTPS (Vercel provides it).
The force-check action checks the password itself as well, since server
actions can be called from any URL. On a host, set these as environment
variables in its dashboard; locally, put them in `.env.local`.

## Commands

```bash
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

## Checks

- **Every push and pull request** runs `.github/workflows/ci.yml`: typecheck,
  lint, production build, then `scripts/smoke-test.ts` against the built site
  (pages load, one card per project, summaries and tags present, about cards
  match `about.featured`, unknown pages 404, `/dev` closed, descriptions file valid).
- Run the checks yourself: `npx tsx scripts/smoke-test.ts` (dev server) or
  `npx tsx scripts/smoke-test.ts https://cooperlew.vercel.app` (live site).


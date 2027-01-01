<div align="center">

# khanos.frontend

**Full-stack developer portfolio, bilingual blog, and interactive engineering lab built with Astro SSR and React islands.**

[Live Site (epilef.app)](https://www.epilef.app) · [Vercel Mirror](https://khanos-frontend.vercel.app) · [Backend API Repo](https://github.com/Khanos/khanos.backend)

[![Astro](https://img.shields.io/badge/Astro-7.5-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-10.34.11-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)

</div>

---

Personal engineering portfolio showcasing work experience, bilingual technical writing (EN/ES), and interactive lab utilities backed by [`khanos.backend`](https://github.com/Khanos/khanos.backend). The site has been rebuilt across Angular, Vue, vanilla JavaScript, and Next.js before settling on Astro to test each framework's production trade-offs firsthand.

## Why This Project Stands Out

- **Astro SSR + selective React islands**: Server-rendered pages via `@astrojs/vercel` (`output: 'server'`) keep content routes lightweight while hydrating React 18 islands only for interactive tools (`/github`, `/url`, `/admin/blog`, `/svgToComponent`), paired with `sharp` image optimization, `/blog-sitemap.xml`, and `/rss.xml`.
- **Zero-secret-leak owner proxy**: Owner routes (`/url`, `/admin/blog`) authenticate via HTTP Basic in `src/server/ownerAuth.ts`, enforce exact-Origin CSRF checks and 16 KiB body caps, and forward `OWNER_API_TOKEN` exclusively server-side (`src/server/backend.ts`) so backend credentials never reach the browser.
- **Distributed rate-limit admission**: Production owner access and short-link resolution check four independent shared Redis buckets on `khanos.backend` (`POST /api/admission`) using a dedicated `RATE_LIMIT_SECRET`, failing closed with HTTP 503 if Redis or admission config is unavailable.
- **Sanitized runtime blog & Blob uploads**: Bilingual posts are fetched at runtime from MongoDB via `khanos.backend`, rendered with `markdown-it`, and scrubbed with `sanitize-html` (no database MDX or client script execution), with owner-authenticated image uploads to public Vercel Blob (`src/server/blogImageUpload.ts`).
- **Multi-layer automated test suite**: Combines Vitest unit tests (`pnpm test`), a production build runtime verifier (`pnpm test:runtime`), `oxlint`, and Playwright E2E tests across 1440px, 768px, and 375px viewports against isolated local HTTP fixtures.

## System Architecture

Paired full-stack showcase: **[khanos.frontend](https://github.com/Khanos/khanos.frontend)** (this repo) ↔ **[khanos.backend](https://github.com/Khanos/khanos.backend)** (Express 5 + MongoDB + Redis API).

```mermaid
flowchart LR
  Browser["Browser (EN/ES Client)"]
  FE["khanos.frontend\n(Astro 7 SSR + React Islands · Vercel)"]
  Blob["Vercel Blob\n(Public Blog Images)"]
  BE["khanos.backend\n(Express 5 API · Vercel Fluid Compute)"]
  Mongo[("MongoDB\n(URLs & Blog Posts)")]
  Redis[("Redis\n(Shared Rate Limits)")]
  GH["GitHub REST API\n(Public Commits)"]

  Browser -->|"HTTPS Pages & Islands"| FE
  Browser -->|"Public Read (No Credentials)"| BE
  FE -->|"Server Relay (OWNER_API_TOKEN)"| BE
  FE -->|"Admission Check (RATE_LIMIT_SECRET)"| BE
  FE -->|"Owner Upload (BLOB_READ_WRITE_TOKEN)"| Blob
  BE --> Mongo
  BE --> Redis
  BE --> GH
```

## Tech Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Framework & Runtime | Astro `^7.5.3`, Node.js `24.x`, pnpm `10.34.11` | `output: 'server'` deployed with `@astrojs/vercel` |
| Interactive UI | React `^18.3.1`, TypeScript `5.5.4` | Selective islands for Lab tools and admin editors |
| Styling & Typography | Tailwind CSS `3.4.19`, `@tailwindcss/typography`, `@fontsource-variable/onest` | Utility CSS with variable font bundling |
| Content & Media | `markdown-it`, `sanitize-html`, `sharp`, `@vercel/blob` | Runtime Markdown sanitization and image optimization |
| SEO & Analytics | `@astrojs/sitemap`, `/blog-sitemap.xml`, `/rss.xml`, `@vercel/analytics` | Bilingual canonical URLs and feed generation |
| Quality & Testing | Vitest `^5.0.3`, Playwright `^1.63.0`, `oxlint` `^1.98.0` | Unit, build-runtime, lint, and 3-viewport E2E checks |

## Key Routes & Features

| Route | Type | Description |
| --- | --- | --- |
| `/` | SSR Page | Bilingual (EN/ES) portfolio homepage, experience timeline, featured work, and latest writing |
| `/blog`, `/blog/[lang]/[slug]` | SSR Pages | Runtime MongoDB-backed bilingual blog with 60s shared cache and sanitized Markdown |
| `/[urlid]` | SSR Redirect | Public numeric short-link resolver via server-only relay (supports canonical and legacy 4-digit padded codes) |
| `/github` | React Island | Public GitHub commit search and repository commit explorer backed by `khanos.backend` |
| `/svgToComponent` | React Island | Interactive SVG-to-React component converter |
| `/url` & `/api/url-admin/*` | Protected Admin | HTTP Basic-protected URL shortener dashboard (25-item cursor pagination, create/copy/delete) |
| `/admin/blog` & `/api/blog-admin/*` | Protected Admin | Private blog editor (draft, publish, schedule, delete) with direct Vercel Blob image upload |

## Quick Start

Requires **Node.js 24.x** and pinned **pnpm 10.34.11**.

```sh
git clone https://github.com/Khanos/khanos.frontend.git
cd khanos.frontend
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev
```

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Astro development server |
| `pnpm build` | Run `astro check` typechecking and production build (`dist/`) |
| `pnpm preview` | Preview the production build locally |
| `pnpm lint` / `pnpm lint:fix` | Run `oxlint` static analysis (with optional autofix) |
| `pnpm test` / `pnpm test:watch` | Run Vitest unit tests (writing, API contracts, owner boundary) |
| `pnpm test:runtime` | Verify production build runtime compatibility (`tests/build-runtime.mjs`) |
| `pnpm test:e2e` | Run Playwright E2E suite in Chromium (`pnpm exec playwright install chromium` first) |

## Project Structure

```text
src/
├── components/   # Astro UI components and React islands (github/, url/, blog-admin/, configMenu/)
├── config/       # Shared backend URL validation (backend.mjs)
├── data/         # Typed portfolio experience, projects, and skill datasets
├── i18n/         # English and Spanish localization dictionaries
├── layouts/      # Base document layouts and metadata
├── pages/        # Astro routes, feeds (rss.xml.ts, blog-sitemap.xml.ts), and server APIs (pages/api/)
├── server/       # Server-only owner auth, backend relay, rate-limit admission, and Blob upload logic
├── services/     # Public API clients, blog contracts, and runtime response guards
└── types/        # TypeScript domain definitions (including blog.ts)
public/           # Static assets and robots.txt
tests/            # Vitest unit tests, Playwright E2E specs, build-runtime check, and local HTTP fixtures
docs/             # Security, blog admin, image upload, and SEO runbooks
```

---

## Reference & Operations

<details>
<summary><strong>Backend Integration, Environment Variables & Owner Security</strong></summary>

Public GitHub search and numeric short-link redirects use `PUBLIC_BACKEND_API_URL` (default `https://khanos-backend.vercel.app/api/`). Set this public, credential-free HTTPS base URL with a trailing slash in both build and runtime environments. Development allows HTTP only on loopback.

Public browser reads omit credentials, check HTTP/JSON contracts, and enforce an 8-second deadline. A provider failure renders as a retryable error; missing short links redirect home, a dependency outage returns HTTP 503, and upstream throttling remains uncached HTTP 429 with validated retry timing. Numeric resolution uses a server-only authenticated relay; the browser never receives its token. Short links and destinations are public, including legacy codes.

`/url` and `/admin/blog` are owner administration surfaces. The browser's standard HTTP Basic prompt accepts a separate owner username/password. Astro validates credentials before contacting the backend, then supplies the backend bearer token from server secrets.

| Variable | Scope | Requirements |
| --- | --- | --- |
| `PUBLIC_BACKEND_API_URL` | Build & Runtime (Public) | Credential-free HTTPS base URL ending in `/` (default `https://khanos-backend.vercel.app/api/`) |
| `URL_ADMIN_USERNAME` | Server-only Secret | 1-64 letters, digits, dots, underscores, or hyphens |
| `URL_ADMIN_PASSWORD` | Server-only Secret | 32-256 printable non-whitespace ASCII characters; distinct from `OWNER_API_TOKEN` |
| `OWNER_API_TOKEN` | Server-only Secret | Backend owner credential, 32-256 printable ASCII characters |
| `BACKEND_TIMEOUT_MS` | Server-only Config | Optional server request deadline in ms (default `8000`, range `1`-`30000`) |
| `RATE_LIMIT_SECRET` | Server-only Secret | Matches backend `/api/admission` credential; independent from owner credentials |
| `BLOB_READ_WRITE_TOKEN` | Server-only Secret | Token from a connected public Vercel Blob store for blog image uploads |

**Security & Rollout Rules**

- Production owner access and numeric resolution require `RATE_LIMIT_SECRET`, matching the backend's dedicated `/api/admission` credential. The backend shares four independent frontend buckets via Redis across every Vercel instance and region without requiring a Vercel plan change or Firewall rule. Missing admission controls or Redis outages fail closed with HTTP 503. See [Short URL security and rollout](docs/short-url-security.md).
- The backend token is never sent to the browser or accepted from client input. Missing, invalid, or reused secrets disable administration with HTTP 503. Never prefix secrets with `PUBLIC_`. Use an untracked `.env` locally or the deployment secret manager; `.env.example` leaves secrets blank.
- Browser Basic credentials are cached by the browser; use a private browser session for owner work and close it when finished. Secret rotation replaces deployment secrets and requires updating both repositories together.
- Mutation requests require the frontend's exact `Origin` to prevent CSRF. API bodies are limited to 16 KiB, and owner responses and short-link redirects are uncacheable. The owner page omits tag-manager tracking and enters via full navigation from Lab.
- URL lists load 25 records at a time using the backend cursor; create, copy, and delete remain available after login. Existing four-digit padded links and new safe numeric codes resolve without rewriting issued links or database records. No user accounts, cookies, or sessions are added.
- Backend database/index/configuration rollout is a separate operation (see `khanos.backend/docs/url-integrity-migration.md`). The frontend normalizes legacy padding and works with both canonical-only and compatibility backends.

</details>

<details>
<summary><strong>Blog API, Sanitization & Vercel Blob Images</strong></summary>

- **Private Editor (`/admin/blog`)**: Reuses the owner Basic login and server-only token proxy. Drafting, publishing, scheduling, and deleting content call the backend at runtime without content-file changes, Git commits, rebuilds, or redeployments. See [Blog admin setup and backend integration](docs/blog-admin.md) for routes, environment configuration, response-envelope assumptions, and V1 limits.
- **Image Uploads**: Cover and inline Markdown images upload directly to public Vercel Blob using server-only `BLOB_READ_WRITE_TOKEN`, gated by the owner login. Inline images insert at the captured cursor/selection with alt text and immediate preview. See [Blog image setup, security and validation](docs/blog-images.md).
- **Public Rendering**: `/blog`, `/blog/[lang]/[slug]`, and homepage Writing fetch posts from `khanos.backend` MongoDB over `PUBLIC_BACKEND_API_URL`. Existing bilingual article URLs and card/chart styling are retained. Article Markdown is rendered through `markdown-it` and sanitized with `sanitize-html`; no database MDX or JavaScript is executed.
- **Caching & Contracts**: Successful blog HTML can be cached by a shared cache for 60 seconds; failures return uncached HTTP 503. Types and runtime response guards live in `src/types/blog.ts` and `src/services/blog.ts`. Lists return summaries; full bodies are fetched only for individual articles. No local content fallback is used.
- **Deployment Order**: Original sources/assets and the reproducible importer live in `khanos.backend` (follow `khanos.backend/docs/blog.md`). Import and verify the database, release the backend, then release this frontend. Production builds do not contact the blog API or require database credentials.

</details>

<details>
<summary><strong>Testing Architecture & CI Pipeline</strong></summary>

Use pinned `pnpm@10.34.11` and Node.js 24. The same scripts can be run with `npm run` after installing with pnpm; always use `pnpm-lock.yaml` for installs.

- **Vitest (`pnpm test`)**: Covers publication dates, latest-post selection, excerpt cleanup, reading-time estimates, API contracts, and owner-boundary logic.
- **Playwright (`pnpm test:e2e`)**: Covers homepage hierarchy, article routes, English/Spanish content, navigation active states, responsive layout at `1440px`, `768px`, and `375px`, owner denial/login, CSRF, URL list/create/copy/delete, pagination, old/new redirects, safe provider text, and GitHub failures in both languages.
- **Local Test Isolation**: Browser tests start and stop an isolated Astro dev server on `127.0.0.1:4335` and a native HTTP fixture on `127.0.0.1:4337` (keep those ports free). Synthetic owner credentials replace local configuration, external requests (such as analytics) are blocked, and no production databases or providers are contacted. Browser tests verify development rendering; `pnpm build` and `pnpm test:runtime` verify production compilation, not live Vercel availability.
- **GitHub Actions (`.github/workflows/tests.yml`)**: Runs `pnpm test`, `pnpm build`, `pnpm test:runtime`, and `pnpm test:e2e` on pull requests and pushes to `master`. Failed browser tests upload traces and screenshots as artifacts (`playwright-report/`, `test-results/`); test output is ignored by Git.

</details>

## Contributing

Pull requests are welcome. For major changes, open an issue first to discuss what you would like to change.

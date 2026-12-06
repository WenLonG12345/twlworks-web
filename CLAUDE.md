# twlworks-web

Business site for twlworks (one-person software studio for Malaysian SMEs). The personal engineering portfolio is a separate repo, `teowenlong-portfolio` (`https://teowenlong.vercel.app`) — résumé-style content belongs there, not here. Astro 7 (fully static, no UI framework) + TypeScript, bilingual (en/zh), Tailwind v4, deployed on Vercel at `https://www.twlworks.com` through `@astrojs/vercel`.

## Commands

```bash
bun install
bun run dev         # astro dev — runs detached (Astro 7); prints the port, stop with `bunx astro dev stop`
bun run build       # astro build → dist/ and .vercel/output/
bun run check       # astro check (types, including .astro files); there is no test suite
bun run og          # re-render the share images in public/ (og_image*.png, og/work/*.png); needs local Chrome
bun run format      # biome check (lint + format, no writes)
bun run format:fix  # biome check --fix  <-- run this before finishing any change
```

Package manager is **bun** (`bun.lock` is committed) — don't run `npm`/`npx` here, they rewrite the lockfile.

Verify changes with `bun run build` (it fails on a missing message key or image path) and by reading `dist/` or hitting the dev server.

## Layout

```
astro.config.mjs               site, Vercel adapter, trailingSlash "never", /blog → /insights 301s, Shiki
src/layouts/Layout.astro       <html>, all <head> SEO (title template, canonical, hreflang, OG, business
                               JSON-LD), theme script, navbar/footer, back-to-top, WhatsApp button
src/pages/[...lang]/           every page; lang is undefined for en (no prefix) and "zh" for /zh/...
  index|services|work|about|contact.astro
  insights/index.astro         blog posts + Medium feed (fetched at build), tabs
  insights/[slug].astro        markdown post from the content collection
  work/[slug].astro            case study per CASE_LIST entry (client work with a slug), en + zh
src/pages/404.astro            single English 404 (Vercel serves one for all paths)
src/pages/robots.txt.ts, sitemap.xml.ts, llms.txt.ts   static endpoints
src/components/                .astro components (Button/Badge replace shadcn; variants.ts holds the cva classes)
src/scripts/tabs.ts            the only shared client script (Work + Insights tabs)
src/constants/index.ts         METADATA, ORIGIN, NAV_ITEM_LIST, SITE_CONFIG, PROJECT_LIST, CLIENT_LIST,
                               SERVICE_LIST, SKILL_LIST, CAREER_LIST — content lives here
src/i18n.ts                    locales, localizedPath, localeStaticPaths, useTranslations (t / t.raw)
src/utils/image.ts             asset("/images/x.webp") → optimisable image from src/assets/images
src/content.config.ts          blog collection, glob over content/blog/*.md
src/styles.css                 Tailwind entry + theme tokens + prose + Shiki dark-mode vars
messages/en.json, zh.json      all UI copy
content/blog/*.md              posts (front matter: title, date, description, tags, coverImage)
```

Import alias: `@/*` → `src/*`.

## Zero-JS rule

Pages ship HTML + CSS only. Interactivity is small vanilla `<script>` blocks inside the component that needs it (theme toggle + mobile menu in Navbar, hero screenshot deck, copy-link, back-to-top, tabs). Prefer native HTML/CSS first (`<details>`, `hidden`, `aria-*`/`data-*` Tailwind variants, scroll-driven `.reveal`). Don't add `@astrojs/react` or other UI-framework islands without a real need.

## i18n rules (get these wrong and pages 404 or SEO breaks)

- Locales `["en", "zh"]`, default `en`: **en has no URL prefix, zh is `/zh/...`**. Same URLs as the old Next site.
- Every page under `src/pages/[...lang]/` exports `getStaticPaths = localeStaticPaths` (or extends it, see `insights/[slug].astro`) and reads `Astro.props.locale`.
- Build internal links with `localizedPath(locale, "/path")`; pass the unprefixed `path` to `<Layout>` so canonical/hreflang/language switch are right.
- All user-facing strings go in `messages/en.json` **and** `messages/zh.json`; `useTranslations(locale)` throws at build on a missing key.
- Posts are English-only: `/zh/insights/<slug>` exists but canonicalises to the en URL with no hreflang.
- Endpoints outside `[...lang]` are locale-independent: if they emit URLs, they emit them for every locale (see `sitemap.xml.ts`).

## Conventions

- Content (projects, services, career) is data in `src/constants/index.ts`, not markup in components — add entries there.
- Images: put files in `src/assets/images/`, reference them as `"/images/x.webp"` in data/front matter, render with `<Image src={asset(path)} …>` from `astro:assets`. Remote images need their host in `image.domains`. `public/` is only for files that must keep a fixed URL (logos, icons, og_image.png, manifest).
- Icons: `astro-icon` with installed Iconify sets: `lucide:*`, `fa6-brands:*`, `simple-icons:*`.
- Styling: Tailwind v4 (CSS-first config in `src/styles.css`, no `tailwind.config`), `cn()` from `@/utils/cn`. Dark mode is a `.dark` class on `<html>` set by the inline script in `Layout.astro` (localStorage key `theme`).
- Biome, not ESLint/Prettier: **tabs**, double quotes. Biome only sees `.astro` frontmatter, so unused-import rules are off for `.astro` in `biome.json`; never run `--unsafe` fixes on them.

## SEO

`METADATA.url` / `ORIGIN` in `src/constants/index.ts` is the single source of truth for the site origin (also `site` in `astro.config.mjs`). `<Layout>` emits title (template `%s | twlworks`, or `absoluteTitle`), description, canonical, hreflang, OG/Twitter, and the ProfessionalService JSON-LD; pages add their own JSON-LD via `slot="head"`. When adding a route, add it to `STATIC_ROUTES` in `src/pages/sitemap.xml.ts`. When adding a post, its `/blog/<slug>` 301 is generated automatically from `content/blog`. Case pages (`/work/<slug>`) come from `CASE_LIST` and reach the sitemap and `llms.txt` on their own: give a `PROJECT_LIST` entry a `slug`, `headline`, `description` and `sector` (plus `_zh`) to add one, write `content/work/<slug>.yaml`, then run `bun run og` (add its screenshots to `SHOTS` in `scripts/og.ts`); the build fails without both.

## Known gotchas

- The Medium feed reads `MEDIUM_USERNAME` at build time and returns `[]` when it is unset; new Medium posts only appear after a redeploy.
- `@astrojs/vercel` forces `build.format: "directory"`; `/about` is served from `about/index.html` and `/about/` 308s to `/about`.

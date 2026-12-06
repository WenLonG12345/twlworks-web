---
title: "Translating a Live App in Phases: Flags, Backfill, Deleting the Flag"
date: "2026-11-26"
description: "How I added Chinese and Malay to TCGKL's live Next.js site: a per-page allowlist, per-field DB translations with English fallback, a backfill, and flag expiry."
tags: ["i18n", "Next.js", "Feature Flags", "PostgreSQL", "TypeScript"]
coverImage: "/images/notes/phased-i18n-feature-flags.png"
---

TCGKL runs trading card conventions in Kuala Lumpur, and its public site was English-only. The plan's goal was to rank in Chinese and Malay searches too. The timing was bad: the convention was about a week away and the same codebase was shipping gift-ticket fixes, an upsell and newsletters that week, so one big translation branch was off the table.

I split the work into phases, put it behind an `i18n_public` flag, deleted that flag before it reached production, and three weeks later retired 11 more stale flags and added a test that fails when a temporary flag outlives its date.

![Flowchart of a /zh or /ms request: paths not on LOCALIZED_PATHS get a 307 to English; listed paths render UI strings from messages/zh.json, load the cached English row, and swap in each translated field only while its source_hash still matches the English text](../../src/assets/images/notes/phased-i18n-feature-flags/request-flow.webp)

## Table of Contents

- [The shape of the rollout](#the-shape-of-the-rollout)
- [Phase 1: routing behind a flag](#phase-1-routing-behind-a-flag)
- [Phase 2: UI strings, page by page](#phase-2-ui-strings-page-by-page)
- [Phase 3: translating database content](#phase-3-translating-database-content)
- [The backfill](#the-backfill)
- [Deleting the flag early](#deleting-the-flag-early)
- [Making flags expire](#making-flags-expire)
- [Trade-offs and what I'd change](#trade-offs-and-what-id-change)

## The shape of the rollout

The app is Next.js with next-intl v4, in English, Simplified Chinese and Bahasa Malaysia. I kept an append-only decision log in `docs/i18n/implementation.md`. Three plan items were superseded within a day, and the log says why.

The phases were routing plus one pilot page, then UI strings for every public page, then database content, then launch (sitemap with hreflang, Search Console checks).

Two URL decisions shaped the rest. English stays unprefixed (`localePrefix: "as-needed"`), so no existing URL changed. And there is no locale detection or locale cookie: crawlers send no `Accept-Language`, detection redirects would loop with the redirect for untranslated pages, and a `Set-Cookie` on every response would stop Cloudflare caching them. People pick a language with the switcher.

## Phase 1: routing behind a flag

Every page moved under `app/[locale]/(main)/`. That commit touched 438 files, almost all renames. The real change was a proxy rule deciding whether a `/zh` or `/ms` prefix survives:

```ts
// apps/web/src/proxy.ts (phase 1, simplified)
const { locale, path } = splitLocale(request.nextUrl.pathname);

if (
  locale &&
  (locale === DEFAULT_LOCALE ||
    !isLocalizedPath(path) ||
    !(await isFeatureEnabled("i18n_public")))
) {
  const url = request.nextUrl.clone();
  url.pathname = path; // /zh/contact -> /contact
  return NextResponse.redirect(url);
}
```

The flag was on by default everywhere except production, so beta saw Chinese and Malay pages at once. I sent hreflang as an HTTP `Link` header from the proxy instead of `<link>` tags, because a static page would have baked the flag's value into its HTML at build time.

`LOCALIZED_PATHS` started as `["/contact"]`. Anything under `/zh` or `/ms` not on the list gets a 307 to English, so Google never indexes a half-translated page.

## Phase 2: UI strings, page by page

Between the routing commit on the evening of 29 October and launch the next afternoon there are about 40 `(i18n)` commits, roughly one per page or component group. By launch `en.json` held 2,252 strings across 44 namespaces.

Each page got the same recipe: move strings into a namespace, swap `next/link` for the locale-aware `Link`, translate metadata, format dates by locale, and add the path to `LOCALIZED_PATHS`. That last step was the per-page release switch. A page could be fully translated in code and still answer only in English.

A unit test fails if `zh.json` or `ms.json` is missing a key from `en.json` or drops an ICU argument. A missing key renders as its path (`Contact.title`) on the live page, and nobody reports that kind of bug. One gotcha from the log I liked: never select DOM nodes by `aria-label` text, since labels are translated now. Use a `data-*` attribute.

## Phase 3: translating database content

Event descriptions, FAQs and artist bios are written in English by admins, and they change. I didn't want admins writing three versions, so they get machine translation (Ollama Cloud, already used by the WhatsApp assistant) and can correct any field by hand.

Translations live in one `content_translations` table keyed by entity type, entity id, locale and field. Each row stores a `source_hash` of the English text it came from and a `source` of `machine` or `edited`. The overlay runs after the Redis cache:

```ts
// packages/core/src/server/translations/content.ts (simplified)
if (!locale || locale === "en" || rows.length === 0) return rows;
let stored;
try {
  stored = await loadStored(entityType, rows.map((r) => r.id), locale);
} catch (err) {
  Sentry.captureException(err, { tags: { op: "translations_read" } });
  return rows; // translation must never break a public page
}
return rows.map((row) => {
  const next = { ...row };
  for (const [field, kind] of fieldsOf(entityType)) {
    const source = sourceText(row[field]);
    const t = stored.get(row.id)?.[field];
    if (!source || !t || t.sourceHash !== sourceHash(source)) continue;
    next[field] = kind === "faq" || kind === "schedule" ? JSON.parse(t.value) : t.value;
  }
  return next;
});
```

The hash check is the whole fallback strategy. When an admin edits the English, the stored Chinese stops matching and that one field shows English until someone re-translates. A stale translation never shows. Keeping caches English-only meant no cache key changes, at the cost of one small read per zh/ms request.

On the write side, the model reply is checked strictly: a missing or empty key throws and nothing gets written. IDs, times and opening hours never go to the model, and the prompt lists what not to translate (brand, card and artist names, venues, prices, dates). Admins get a Translations panel per entity, and machine runs skip hand edits unless forced.

## The backfill

Existing content needed a script. It calls the same `generateTranslations` service as the admin button, dry-runs by default, never forces over a hand edit, and exits non-zero on any failure. Because freshness comes from `source_hash`, re-runs only touch missing or outdated fields. That mattered early: the first FAQ translations lost their inline links, and the fix meant re-running with `--only event --force`.

The beta run on 30 October translated 54 records with 0 failures. The production run waits for a beta spot-check and an explicit go-ahead.

## Deleting the flag early

The flag went in at 21:54 on 29 October and came out at 11:24 the next morning. The first promotion to `main` with phase 1 already contained the removal, so `i18n_public` never ran in production.

The reasons were practical. The language switcher read the flag client-side, so on static pages it popped in late. Every hreflang header cost a flag lookup. And the per-page allowlist already did a kill switch's job at a finer grain. Phase 3 shipped without its planned flag for the same reason: a translation only appears once an admin generates it.

The cost is written down too. Merging to `main` became the launch, so the native-speaker review had to gate the merge instead of a toggle.

## Making flags expire

Most flags here did not die young. By 24 November the admin page had 22 switches. `ticket_gifts` and `intl_upsell` had shipped default-on for a convention that ended on 8 November and were never overridden: permanent `if` branches nobody toggled.

I retired 11 flags in one commit and changed the type so a temporary flag can't exist without an end date:

```ts
type FlagLifetime =
  | { kind: "ops" } // permanent kill switch, kept on purpose
  | { kind: "release" | "campaign"; expiresAt: string }; // YYYY-MM-DD

// feature-flags.test.ts
it("has no temporary flag past its expiresAt", () => {
  expect(overdueFeatureFlags()).toEqual([]);
});
```

The test reads the real clock, so the suite goes red the day after a flag's date. Then you delete the flag and keep the winning branch, or push the date out with a reason. Marking a flag `ops` to dodge the check is not allowed. The admin page also shows the removal date under each flag.

## Trade-offs and what I'd change

Removing a page from the allowlist takes a deploy, so a real incident needs a code revert or a new `ops` switch. I accept that.

Pages can be mixed-language. Hreflang stays on for every translated page even when some DB fields fall back to English, because the page chrome is translated either way.

The hash fallback is correct and sometimes annoying. When the auction windows in the programme changed from 20 to 15 minutes, the handoff note had to warn that saving only the English would hide the zh/ms schedule until it was re-translated.

Expiry should have come first. The flag I thought hard about lived under 14 hours, and the ones nobody thought about lasted until a cleanup. Starting again, `kind` and `expiresAt` would be required on day one.

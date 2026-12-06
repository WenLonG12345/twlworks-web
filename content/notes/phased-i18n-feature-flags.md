---
title: "Translating a Live App in Phases: Flags, Backfill, Deleting the Flag"
date: "2026-12-06"
description: "How I added Chinese and Malay to TCGKL's live Next.js site: a rollout flag, per-field DB translations with English fallback, a backfill, and flag expiry."
tags: ["i18n", "Next.js", "Feature Flags", "PostgreSQL", "TypeScript"]
coverImage: "/images/notes/phased-i18n-feature-flags.png"
---

TCGKL runs trading card conventions in Kuala Lumpur, and its public site was English-only. The goal in the plan was blunt: rank in Chinese and Malay searches as well as English. The timing was bad. TCGKL Convention 2026 was about a week away, and the same codebase was shipping gift-ticket fixes, an upsell and newsletters on the same days. A branch that rewrote every page and landed in one go was off the table.

This article walks through how I split the work into phases, what sat behind the `i18n_public` feature flag, how database content gets translated and backfilled with a per-field English fallback, and why I deleted that flag before it ever reached production. It ends with the cleanup three weeks later, when I retired 11 stale flags and added a test that fails when a temporary flag outlives its date.

## Table of Contents

- [The shape of the rollout](#the-shape-of-the-rollout)
- [Phase 1: routing behind a flag](#phase-1-routing-behind-a-flag)
- [Phase 2: UI strings, page by page](#phase-2-ui-strings-page-by-page)
- [Phase 3: translating database content](#phase-3-translating-database-content)
- [The backfill](#the-backfill)
- [Deleting the flag early](#deleting-the-flag-early)
- [Making flags expire](#making-flags-expire)
- [Trade-offs and what I'd change](#trade-offs-and-what-id-change)
- [If you're doing this next week](#if-youre-doing-this-next-week)

## The shape of the rollout

The web app is Next.js with next-intl v4. Locales are English, Simplified Chinese and Bahasa Malaysia, defined once in a shared `locales.ts` that both routing and cache revalidation read. I kept a living checklist in `docs/i18n/implementation.md` whose rule is to append decisions and never rewrite them. That log turned out to be the most useful file in the project, because three plan items were superseded within a day and it records why.

The phases were:

1. **Routing plumbing plus one pilot page** (Contact), all behind a flag.
2. **Site shell and every public page**, UI strings moved into `messages/{en,zh,ms}.json`.
3. **Database content**: event descriptions, FAQs, artist bios, news, testimonials, the event programme. Machine-translated, stored per field, editable by staff.
4. **Launch**: sitemap with hreflang, Search Console checks.

Two URL decisions shaped everything after. English stays unprefixed (`localePrefix: "as-needed"`), so no existing URL changed. And there is no locale detection and no locale cookie. Crawlers send no `Accept-Language`, detection redirects would loop with the redirect for untranslated pages, and a `Set-Cookie` on every public response would stop Cloudflare caching them. People pick a language with the switcher.

## Phase 1: routing behind a flag

Every page moved under `app/[locale]/(main)/`. The commit touched 438 files, nearly all renames, and changed nothing users could see. The visible part was a proxy rule that decides whether a `/zh` or `/ms` prefix survives a request.

Notice that the flag check sits inside the same condition as the per-page allowlist, so turning the flag off collapses every translated URL back to English.

```ts
// apps/web/src/proxy.ts (phase 1, simplified)
export async function proxy(request: NextRequest) {
  // Every check below sees the path without its locale prefix.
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

  // ...existing auth, petition and host checks, unchanged...

  const response = isPagePath(path)
    ? handleI18nRouting(request) // next-intl rewrite: /x -> /en/x
    : NextResponse.next();

  if (isLocalizedPath(path) && (await isFeatureEnabled("i18n_public"))) {
    response.headers.set("Link", hreflangLinkHeader(path));
  }
  return response;
}
```

The flag itself was one entry in the `FEATURE_FLAGS` registry: label "Chinese & Malay pages", `defaultEnabled: (env) => env.APP_VARIANT !== "production"`, and confirm copy on the admin toggle telling whoever flips it to check the translations were reviewed. Values live in a `site_settings` row, each process caches them for 30 seconds, and a DB error falls back to the env default. So beta saw Chinese and Malay pages immediately and production saw nothing.

I put hreflang in an HTTP `Link` header instead of `<link>` tags in page metadata. The proxy evaluates the flag per request. A static page would have baked the flag's value into its HTML at build time, and flipping the switch would not have reached it until the next rebuild.

`LOCALIZED_PATHS` started as `["/contact"]`. Anything under `/zh` or `/ms` that is not on the list redirects (307) to English, so Google never indexes a half-translated copy of a page.

## Phase 2: UI strings, page by page

Phase 2 was the bulk of the typing. Between the routing commit on the evening of 29 October and the launch the next afternoon there are about 40 commits scoped `(i18n)`, roughly one per page or component group: site shell, home, about, collaborate, the grading calculator, artists, news, stamp rally, events, auctions, the booking panel. By launch `en.json` held 2,252 strings across 44 namespaces.

The recipe in the doc was the same for every page: move strings into a namespace, swap `next/link` for the locale-aware `Link`, translate metadata, format dates with the locale, add the path to `LOCALIZED_PATHS`. Adding a path was the per-page release switch. A page could be fully translated in code and still answer only in English until its path went on the list.

Two things kept this from drifting. A unit test fails if `zh.json` or `ms.json` is missing a key that `en.json` has, or drops an ICU argument or rich-text tag. A missing key renders as its path (`Contact.title`) on the live page, which is the kind of bug nobody reports. And helpers shared with checkout and emails, which stay English, take an optional translator as their last argument and return English without it, so existing English assertions kept passing.

The gotchas list in the doc grew fast. My favourite: never select DOM nodes by `aria-label` text, because labels are translated now. Use a `data-*` attribute.

## Phase 3: translating database content

UI strings are the easy half. Event descriptions, FAQ answers and artist bios are written by admins in English in the CMS, and they change. I did not want admins writing three versions of everything, so the plan was machine translation (Ollama Cloud, the vendor the WhatsApp assistant already used) with a human able to correct any field.

Translations live in one table, `content_translations`, keyed by entity type, entity id, locale and field, with a unique constraint on that tuple. Each row stores `source_hash` (the first 16 hex characters of a SHA-256 of the English text it was made from) and `source`, either `machine` or `edited`.

The read path is where the fallback lives. Notice that freshness is checked per field, and that the overlay runs after the Redis cache.

```ts
// publicEvents.getBySlug: cached English row first, then the overlay
const event = await getPublicReadCache(key(input.slug), () => loadEventBySlug(ctx.db, input.slug));
if (!event) throw new TRPCError({ code: "NOT_FOUND" });
return withTranslation("event", event, input.locale);

// packages/core/src/server/translations/content.ts (simplified)
export async function withTranslations<T extends { id: string }>(
  entityType: TranslatableEntity, rows: T[], locale: Locale | undefined,
): Promise<T[]> {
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
}
```

The hash comparison is the whole fallback strategy. When an admin edits the English description, the stored Chinese no longer matches and the page shows English for that one field until someone re-translates. A stale translation never shows. Keeping caches English-only meant no cache key changes and no cache invalidation work for three locales, at the cost of one small `content_translations` read per zh/ms request.

On the write side, plain fields for one entity go to the model as a single JSON object, and HTML goes in its own call and is run through the same sanitizer as admin-authored HTML. The reply check is strict, and that strictness is what makes it safe to automate.

```ts
// packages/core/src/server/translations/translate.ts
export function parsePlainReply(raw: string, keys: string[]): Record<string, string> {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error("Translation reply is not JSON");
  const parsed = JSON.parse(json) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = parsed[key];
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`Translation reply is missing "${key}"`);
    }
    out[key] = value;
  }
  return out;
}
```

A reply with a dropped or empty key throws, nothing is written, and the field keeps falling back to English. FAQ categories and the event programme are JSON structures, so they are flattened into keys like `faqCategories.0.1.a` for the call and rebuilt afterwards. IDs, icons, times and opening hours never go to the model. The prompt carries a small glossary (booth, signing session, preorder, slot, entry pass) and a list of things never to translate: brand, card and artist names, venues, prices, dates.

Admins see a Translations panel on the event, artist, news and testimonial editors. Each zh/ms field shows as not translated, outdated or up to date, with Translate, Re-translate all, and per-field Edit. A hand edit is saved with `source: "edited"` against the current English hash, and machine runs skip it unless forced.

## The backfill

New content gets translated from the editor. Existing content needed a script. I made it call the same `generateTranslations` service as the admin button, so there was one code path to trust.

Notice the dry run is the default, and that `--force` is quietly dropped for any record with a hand edit.

```ts
// apps/web/scripts/backfill-content-translations.ts (core loop)
for (const entityType of Object.keys(sources) as EntityType[]) {
  if (ONLY && ONLY !== entityType) continue;
  const rows = (await sources[entityType]()).slice(0, LIMIT);
  for (const row of rows) {
    const status = (await getTranslationStatus(entityType, row.id)) ?? [];
    const todo = status.filter((s) => (FORCE || s.status !== "fresh") && !s.edited);
    if (todo.length === 0) continue;
    pending++;
    if (!COMMIT) { console.log(`would translate ${entityType} ${row.name}`); continue; }
    try {
      // force only when nothing hand-edited, so --force never overwrites edits.
      const result = await generateTranslations(entityType, row.id, {
        force: FORCE && !status.some((s) => s.edited),
      });
      if (!result) continue;
      await db.insert(auditLogs).values({ /* one row per translated record */ });
      done++;
    } catch (err) {
      failed++;
      console.error(`FAILED ${entityType} ${row.name}:`, err);
    }
  }
}
process.exit(failed > 0 ? 1 : 0);
```

Because freshness comes from `source_hash`, re-running is cheap: it only touches missing or outdated fields. That mattered sooner than I expected. FAQ answers contain inline links on English phrases, and the first translations lost them. The fix wrapped known phrases in `[text](href)` markers before translation and only renders markers whose href is on a known list. Old FAQ translations had no markers, so the doc says to re-run with `--only event --force` after deploying. The script exits non-zero on any failure so a partial run is obvious.

The beta run on 30 October translated 54 records with 0 failures. The checklist keeps the production run as a separate item that waits for a beta spot-check and an explicit go-ahead.

## Deleting the flag early

I had not planned this part. The flag went in with the phase 1 commit at 21:54 on 29 October and came out at 11:24 the next morning. The first promotion to `main` that contained phase 1 already contained the removal, so `i18n_public` never ran in production.

The decision log records it as an owner call: no flag for i18n. The reasons were practical. The language switcher had been reading the flag client-side through a public tRPC query, so on static pages it popped in after a batched request resolved. Every hreflang header cost a flag lookup in the proxy. And the per-page allowlist was already doing the job a kill switch would do, at a finer grain. With the flag gone, the switcher renders in the server HTML, `featureFlags.publicFlags` was deleted, and pulling a page means removing it from `LOCALIZED_PATHS`.

Phase 3 followed the same logic and shipped without its planned `content_translation` flag. The Translate button is admin-only, and a translation only appears once someone generates it.

The cost is written down too: merging to `main` became the launch, so the native-speaker review had to gate the merge instead of a toggle. The launch promotion went out on the afternoon of 30 October.

## Making flags expire

The `i18n_public` flag died young. Most flags in this codebase did not. By 24 November the admin flag page had grown to 22 switches. `ticket_gifts` and `intl_upsell` had shipped default-on for the convention, which ended on 8 November, and had never been overridden in production. They were permanent `if` branches nobody toggled.

I retired 11 flags in one commit and changed the type so a temporary flag cannot exist without an end date.

```ts
// packages/core/src/server/feature-flags.ts
export type FlagKind = "release" | "campaign" | "ops";

type FlagLifetime =
  | { kind: "ops" } // permanent kill switch, kept on purpose
  | { kind: "release" | "campaign"; expiresAt: string }; // YYYY-MM-DD

/** Temporary flags past their `expiresAt` (end of that day, MYT). */
export function overdueFeatureFlags(now = new Date()): FeatureFlag[] {
  return FEATURE_FLAG_NAMES.filter((name) => {
    const def: FlagDefinition = FEATURE_FLAGS[name];
    return (
      def.kind !== "ops" &&
      now.getTime() > Date.parse(`${def.expiresAt}T23:59:59.999+08:00`)
    );
  });
}

// feature-flags.test.ts
it("has no temporary flag past its expiresAt", () => {
  expect(overdueFeatureFlags()).toEqual([]);
});
```

The test reads the real clock, so the suite goes red the day after a flag's date. The project instructions spell out what to do then: delete the flag, keep the winning branch, drop the losing one and its tests, or push the date out with a reason. They also say never to mark a flag `ops` just to dodge the check. The admin page shows an "Overdue for removal" badge and "Temporary release, remove by 2026-12-31" under each flag, so whoever toggles it sees the deadline.

## Trade-offs and what I'd change

**No kill switch for translations.** Removing a page from the allowlist takes a deploy. I accept that. The decision note that retired the gift flags names the same cost: a real incident now needs a code revert or a new `ops` switch.

**Mixed-language pages.** Hreflang stays on for every translated page, even when some DB fields still fall back to English. The plan originally said to advertise a page only once its DB content was complete and fresh. I dropped that because the page chrome is translated either way. A Chinese reader can still land on a Chinese page with an English event description.

**Editing English hides translations.** The hash fallback is correct and occasionally annoying. When the programme's auction windows needed correcting from 20 to 15 minutes, the handoff note had to warn that saving the English alone would make the zh/ms schedule stale and show English until the corrected translations were saved too.

**Expiry should have come first.** The flag that got a deliberate lifetime was the one I deleted in under 14 hours. The ones nobody thought about lasted until a cleanup. If I were starting the flag registry again, `kind` and `expiresAt` would be required fields on day one.

## If you're doing this next week

- Make the per-page allowlist your release unit. It gives you a gradual rollout and a way to pull one page without a global flag.
- Store a hash of the source text next to every machine translation and compare on read. Fallback and staleness detection come from the same check.
- Overlay translations after your caches so the cache keys stay as they were, and return the English row on any DB error.
- Write the backfill as a dry-run-by-default wrapper around the same service your admin UI calls, and make it exit non-zero on partial failure.
- Give every temporary flag an expiry date in the type system and a test that reads the real clock.

---
title: "Load-Testing Convention Day with k6: Viewers, Coins and Live Auctions"
date: "2026-11-11"
description: "How I modelled TCGKL 2026 event-day traffic in k6 as open phone tabs, raced coin payments, and what the runs changed before the KLCC convention."
tags: ["k6", "Load Testing", "Performance", "TypeScript", "PostgreSQL"]
coverImage: "/images/notes/k6-load-testing-convention-day.png"
---

TCGKL 2026 ran at KLCC from 6 to 8 November, and the planning figure was about 10,000 attendees a day, with up to 3,000 phones on the venue Wi-Fi at once and a live auction in the afternoon. On 30 September I had pointed k6 at a single API container and watched it hold about 100 requests per second before getting OOM-killed at its 1 GB cap near 200. The deploy freeze was 4 November. That left five weeks to find out what convention day would actually send us and whether the platform could take it.

This article covers how I turned attendee behaviour into a k6 viewer model, the separate test for the coin payment path, what the runs found, and what changed in code and infrastructure before the doors opened.

## Why requests per second was the wrong unit

The first script, `k6.js`, used a `ramping-arrival-rate` executor and a weighted mix of endpoints. It answered "how many req/s can one container serve", which was useful for sizing containers. Its own comment admits the weights were rough guesses.

The trouble with a req/s target is that nobody at a convention sends requests. They open the event page, put the phone in a pocket, and the page keeps polling. Load on convention day is open tabs times poll intervals, so I started from the client code.

The traffic model in the event-day plan looks like this:

| Input | Value |
|---|---|
| Phones on site at once | 3,000 |
| Gate entries at doors open | 3.5/s |
| Requests per open event tab | about 0.14/s (availability every 20 s, event every 60 s, badge every 120 s) |
| Requests per auction viewer | about 0.7/s (live lot and bid feed every 4 s, chat every 2.5 s) |
| Expected browsing load | about 420 req/s |

The auction line is the scary one. At 5,000 auction viewers, 0.7 req/s each comes to roughly 3,500 req/s, which is more than eight times the browsing load from the whole hall.

## The viewer model

`k6-con.js` treats each virtual user as one phone tab. Watch two things in the code below. The role assignment is deterministic per VU, and the loop mirrors the browser's real poll intervals.

```js
// One VU = one open phone tab. Role is fixed per VU so the mix holds as VUs ramp.
export function viewer(data) {
  const slot = ((__VU * 61) % 100) / 100; // 61 is coprime with 100
  if (slot < AUCTION_SHARE) auctionViewer(data);
  else if (slot < AUCTION_SHARE + EXTRA_SHARE) extraViewer();
  else eventViewer(data);
}

function eventViewer(data) {
  pageLoad(); // SSR /events/<slug>
  // One iteration is ~3 minutes of an open tab; k6 then restarts it with a fresh page load.
  for (let tick = 0; tick < 9; tick++) {
    sleep(20 + Math.random() * 2);
    get(trpc("reservations.getAvailabilityBatch", { timeSlotIds: data.timeSlotIds }),
      "trpc.availabilityBatch", "poll");
    const ett = data.entryTicketIds[tick % data.entryTicketIds.length];
    get(trpc("reservations.getEntryTicketAvailability", { entryTicketTypeId: ett }),
      "trpc.entryAvailability", "poll");
    if (tick % 3 === 2) {
      get(trpc("publicEvents.getBySlug", { slug: SLUG }), "trpc.getBySlug", "poll");
    }
  }
}
```

An earlier version made low VU counts all auction viewers, which skews a smoke run badly. Multiplying by a number coprime with 100 means VUs 1 to 100 land on 100 distinct slots, so a 30% auction share is roughly 30% at any VU count. The restart after nine ticks approximates people navigating back in, which keeps server-rendered page loads at a realistic rate.

Auction viewers follow the same idea at a faster cadence: chat twice per 4-second tick (slightly pessimistic against the client's 2.5 s), plus the live lot, the bid feed, and a bidder count every eighth tick. A configurable share of VUs also carry bearer tokens from a few staff sessions and add the per-user calls a signed-in phone makes: `get-session` on load, their bookings and tickets once, the unread badge and the live-auction summary on their timers. Those queries are per user and uncached, so a handful of distinct tokens costs the server the same as thousands.

Everything in this script is a GET. No holds, carts, bids, chats or OTPs, which is what made it safe to run against production.

## Scenarios and thresholds

The script ramps in steps rather than a smooth curve, because "capacity" in the plan was defined as the highest step that passes every threshold. Notice that thresholds are split by a `kind` tag, so a slow page load cannot hide behind thousands of fast polls.

```js
function stages() {
  const out = [];
  for (const target of STEPS) {           // e.g. STEPS=1000,2000,3000,5000
    out.push({ target, duration: "1m" }); // ramp to the step
    out.push({ target, duration: STEP }); // hold it (default 3m)
  }
  out.push({ target: 0, duration: "1m" });
  return out;
}

export const options = {
  scenarios: {
    viewers: { executor: "ramping-vus", startVUs: 0, stages: stages(), exec: "viewer" },
    // SPIKE=1: doors open or an Instagram post, fresh page loads on top of the tabs
    spike: {
      executor: "constant-arrival-rate", rate: 100, timeUnit: "1s", duration: "60s",
      startTime: "4m", preAllocatedVUs: 200, maxVUs: 2000, exec: "pageLoad",
    },
  },
  thresholds: {
    http_req_failed: [{ threshold: "rate<0.01", abortOnFail: true, delayAbortEval: "1m" }],
    "http_req_duration{kind:poll}": ["p(95)<800", "p(99)<2000"],
    "http_req_duration{kind:page}": ["p(95)<2500"],
    "http_req_duration{kind:auction}": ["p(95)<800"],
    "http_req_duration{kind:user}": ["p(95)<1000"],
  },
};
```

`ramping-vus` is a closed model: a fixed population of tabs, each waiting on its own responses. The spike uses `constant-arrival-rate`, an open model that sends 100 new page loads per second whether or not the server keeps up, the way a crowd does after an announcement. `abortOnFail` was there because this ran against production, and I wanted k6 to stop itself before a real attendee noticed.

The `get` helper also counts Cloudflare's `Cf-Cache-Status` into hit and miss counters, and an `ORIGIN_IP` override lets the same script measure the origin without the edge cache.

## Coins: testing correctness under contention

Kokoro Coins was a pilot at the convention: members pay vendors in coins by scanning a QR. The plan assumed about 30 payments a minute across 5 to 10 vendors, so latency was a minor worry. Losing or double-spending coins was the major one.

Before the test I added per-actor rate limits to the three coin mutations: 10 redeems a minute (voucher codes are the only guessable input), 20 pays, and 60 charges per booth. Then `k6-coins.js` ran against a disposable Neon child branch and a local API, never production. The scenario I cared most about is the race below. Notice that both pays go out in one `http.batch`, so they hit the server at the same instant.

```js
/** Two members scan the same QR at once: exactly one may pay. */
export function race() {
  const i = exec.scenario.iterationInTest;
  const vendor = vendorFor(i);
  const c = data(mutate(vendor, "coins.vendor.createCharge", { amount: 5 }, "createCharge"));
  const token = tokenOf(c.payUrl);
  const [a, b] = [member(RACE_MEMBERS, i * 2), member(RACE_MEMBERS, i * 2 + 1)];
  const res = http.batch([
    ["POST", `${base}/api/trpc/coins.member.pay`, JSON.stringify({ token }), params(a, "pay", [200, 400])],
    ["POST", `${base}/api/trpc/coins.member.pay`, JSON.stringify({ token }), params(b, "pay", [200, 400])],
  ]);
  const winners = res.filter((r) => r.status === 200).length;
  raceWinners.add(winners === 1 ? 1 : 0);
  check(winners, { "exactly one race winner": (n) => n === 1 });
}
```

Twenty of these run once each, and a threshold of `race_winners: ["count==20"]` fails the run if any race produced zero or two winners. Other thresholds enforce the business rules directly: every 25th QR charge costs more than the wallet holds and must be refused (`short_refused: count>0`), and every tenth booth payment is retried with the same `paymentId` and must return the same receipt. `dropped_iterations: count==0` catches the case where the load generator, not the API, was the bottleneck.

The guard those races exercise lives in the pay mutation. It is a single conditional `UPDATE`:

```ts
// The conditional flip IS the double-pay guard: only one caller can
// move a charge out of `pending`, and it's undone if the spend fails.
const [charge] = await tx
  .update(coinCharges)
  .set({ status: "paid", paidByUserId: ctx.user.id, paidAt: now, receiptCode: newReceiptCode() })
  .where(and(
    eq(coinCharges.tokenHash, tokenHash),
    eq(coinCharges.status, "pending"),
    gt(coinCharges.expiresAt, sql`now()`),
  ))
  .returning();
if (!charge) throw new TRPCError({ code: "BAD_REQUEST", message: "This QR has already been paid." });
```

Postgres row locking does the work. The second transaction waits on the first, re-checks `status = 'pending'`, matches nothing, and gets an empty `returning()`. There is no window between checking and claiming.

k6 can only see HTTP responses, so a read-only checker (`check-coins.ts`) runs afterwards in a REPEATABLE READ transaction and verifies ten ledger invariants. Two of them are that each transaction's entries sum to zero and that every cached balance equals the sum of its entries. It also matches every payment k6 saw confirmed to exactly one paid charge, and checks the reverse: a paid charge that k6 never saw confirmed means a pay committed after the client timed out.

## What the runs found

The production runs happened on 4 November between 06:00 and 07:28 MYT. Here is the summary from the k6 summary exports:

| Run | Poll p95 | Page p95 | Errors | Result |
|---|---|---|---|---|
| 250 viewers, origin | 148 ms | 392 ms | 0.06% | Pass |
| 500 viewers, origin | 139 ms | 558 ms | 0.00% | Pass |
| 1,000 viewers, 2 web containers | 116 ms | 979 ms | 2.27% | Fail: web CPU |
| 1,000 → 2,000 via Cloudflare | 37 ms | 52 ms | 0 of 254,441 | Pass |
| API only, 1,500 req/s | 28 ms | n/a | 0.00% | Pass, API at 320% of 800% CPU |

The biggest finding was the event page. It was server-rendered on every request, about 1 MB of HTML at roughly 10 renders per second per web container, and two web containers saturated at 1,000 viewers. The fix was four web containers plus a temporary Cloudflare cache rule: 60 seconds at the edge, with browsers still getting `no-store`. I chose a dashboard rule over ISR in code because ISR needed a database at Docker build time, which our build doesn't have, and a rule could be deleted after 9 November.

The model itself turned up problems before any run. Writing down each poll interval made it obvious which public queries ran the same SQL once per tab. On 28 October that led to a 3-second shared cache on the availability polls, a 15-second cache on the event payload, and the unread badge going from 30 to 120 seconds (about 100 to 25 req/s at 3,000 signed-in phones). The auction side already had a 2-second Redis cache with per-process in-flight dedupe from an earlier readiness pass.

The 4 November review added four more fixes in one commit. Two of them are below, next to the 28 October change to `get-session`.

```ts
// Shared 10 s cache: BottomTabBar polls this every 60 s on every tab,
// signed in or not, and the load is 3 queries.
liveSummary: publicProcedure.query(async () => {
  return getAuctionPublicCache("auc:pub:livesummary", () => loadLiveLotSummary(), 10);
}),

// Better Auth rate limits, per client IP. Venue Wi-Fi puts hundreds of phones behind one.
"/get-session": false,                                         // was 200/min
"/email-otp/send-verification-otp": { window: 60, max: 300 },  // was 20, then 60
"/sign-in/email-otp": { window: 60, max: 600 },                // was 30, then 120
```

Limits keyed on client IP assume one IP is one person. At KLCC, venue Wi-Fi and carrier NAT put hundreds of phones behind a single address. The old 200/min bucket on `get-session` would have made real attendees look signed out at the gate, with no ticket QR to show. At 60 sign-in codes a minute, the whole hall could sign in once per second while the gate peaked at about 3.5 entries per second. Reading your own session has no brute-force surface, so it became unlimited. Each code is still capped at 3 attempts.

The other two were slower polls on the stamp rally (5 to 15 seconds) and the lucky draw (10 to 30 seconds), and an index on `entry_ticket_booking_items.holder_user_id` after production stats showed 10,000 full scans from the ticket views.

Separately, I upgraded the API host and went from three API containers to six before the test had a result. The expected peak of about 420 req/s was above the last measured ceiling of about 300 req/s, Bun runs one process per container so extra replicas needed extra cores, and the freeze would remove the option. Hetzner bills hourly, so a week at the bigger size was cheap.

## Outcome

Across the platform in 2026, TCGKL's events booked over 10,000 entry places and scanned over 6,000 QR passes at the door. The "250k+ requests in convention week with zero errors" on the [TCGKL case study](/work/tcgkl) comes from the via-Cloudflare run on 4 November, two days before doors opened: 254,441 requests at up to 2,000 viewers, none failed, poll p95 at 37 ms.

The post-event teardown was written before the event, with the exact commits to revert. The cheap fixes (the index, the cached summary, the slower polls, the sign-in limits) stay for the next event.

## Trade-offs and what I would do differently

**Generate load from the cloud from the start.** The first 1,000-viewer runs came from a home connection in KL, and one failed at 2.55% errors with the web containers at 250% of 800% CPU. The servers were fine. The home router tops out at about 550 open connections, so I was measuring the router. The passing runs used a generator on the web host, which is better but still shares a machine with what it measures.

**Write-path latency was never measured.** The write suites ran a local API about 50 ms from a cold Neon branch, and requests took 30 seconds or more even at 5% load. Correctness held: one winning bid out of a 30-way race, no duplicate stamps or lucky draw entries. The event checker passed 11 of 14; the three failures were writes that committed after the client had timed out, with no corrupted data. But the p95 targets for holds, gate scans and bids have no result. The coin suite only had a dry run on local Postgres in Docker (`pay` p95 85 ms, 10/10 invariants), because beta had no booth package on the day. Those numbers prove the scripts, not Neon.

**The auction snapshot stayed on a branch.** I built a single edge-cacheable `GET /api/auction-live/<lotId>` with `s-maxage=2`, replacing four tRPC polls per viewer, with kill switches on both the API and the web build. It was the fix for the 3,500 req/s auction estimate. With auction polls at 34 ms p95 at 2,000 viewers, I deferred it to after the event. That leaves the 3,500 req/s estimate untested, and the 3,000 and 5,000-viewer steps, the spike and the soak were never run either.

**Freeze the deploy pipeline before load testing.** The first via-Cloudflare run at 07:12 was void because merging the hardening PR auto-deployed and restarted every API container mid-test, and 134 chat polls timed out. Better found in a test than at the gate, but auto-deploy should have been off already.

**Install `pg_stat_statements` early.** Production didn't have it, so the query review used table stats. Per-query timings would have found the missing index faster.

## Practical notes

- Derive the k6 loop from the client's `refetchInterval` values and model a VU as an open tab. Your thresholds then mean something to the people running the event.
- Tag requests by kind and set a threshold per tag, so one slow page type can't hide inside a fast aggregate.
- For money paths, assert the business rule in k6 (`race_winners: count==20`) and run a read-only invariant checker afterwards to catch commits the client never saw.
- Audit every per-IP rate limit against venue NAT. Hundreds of attendees can share one public IP.
- Write the teardown doc while you add the temporary capacity, with the exact commits to revert.

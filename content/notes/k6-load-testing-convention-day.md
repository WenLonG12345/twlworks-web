---
title: "Load-Testing Convention Day with k6: Viewers, Coins and Live Auctions"
date: "2026-11-11"
description: "How I modelled TCGKL 2026 event-day traffic in k6 as open phone tabs, raced coin payments, and what the runs changed before the KLCC convention."
tags: ["k6", "Load Testing", "Performance", "TypeScript", "PostgreSQL"]
coverImage: "/images/notes/k6-load-testing-convention-day.png"
---

TCGKL 2026 ran at KLCC from 6 to 8 November. The plan assumed about 10,000 attendees a day, up to 3,000 phones on the venue Wi-Fi at once, and a live auction in the afternoon. On 30 September a single API container held about 100 requests per second in k6, then got OOM-killed at its 1 GB cap near 200. The deploy freeze was 4 November, so I had five weeks to find out what convention day would send us.

I ended up with two rigs: a read-only viewer model run against production, and a coin payment test run against a throwaway database branch.

![Two k6 test rigs: read-only viewer load through Cloudflare to the production web and API containers, and coin payment races against a local API and a Neon branch, checked afterwards by a ledger script](../../src/assets/images/notes/k6-load-testing-convention-day/test-rigs.webp)

## Why requests per second was the wrong unit

My first script used a `ramping-arrival-rate` executor and an endpoint mix with guessed weights. It was fine for sizing containers, but nobody at a convention sends requests. They open the event page, put the phone in a pocket, and the page keeps polling. Load on the day is open tabs times poll intervals, so I started from the client code.

| Input | Value |
|---|---|
| Phones on site at once | 3,000 |
| Requests per open event tab | about 0.14/s |
| Requests per auction viewer | about 0.7/s |
| Expected browsing load | about 420 req/s |

Auction viewers were the heaviest traffic in the model. At 5,000 of them, 0.7 req/s each comes to roughly 3,500 req/s, more than eight times the browsing load from the whole hall.

## The viewer model

`k6-con.js` treats each virtual user as one phone tab and copies the browser's poll intervals: availability every 20 seconds, the event every 60, and the auction feeds every few seconds. Each VU gets a fixed role:

```js
export function viewer(data) {
  const slot = ((__VU * 61) % 100) / 100; // 61 is coprime with 100
  if (slot < AUCTION_SHARE) auctionViewer(data);
  else if (slot < AUCTION_SHARE + EXTRA_SHARE) extraViewer();
  else eventViewer(data);
}
```

With 61 coprime to 100, VUs 1 to 100 land on 100 distinct slots, so a 30% auction share stays roughly 30% at any VU count. Every request is a GET, which is what made the script safe to run against production.

## Scenarios and thresholds

Viewers ramp in steps, each held for three minutes, and capacity is the highest step that passes every threshold. Thresholds are split by a `kind` tag (polls at p95 under 800 ms, page loads under 2,500 ms) so a slow page can't hide behind thousands of fast polls. `abortOnFail` at a 1% error rate stops k6 before a real attendee notices, and an `ORIGIN_IP` override measures the origin without the Cloudflare cache.

## Coins: testing correctness under contention

[Kokoro Coins](/notes/cashless-event-coins) was a pilot at the convention: members pay vendors by scanning a QR. At about 30 payments a minute, latency was a minor worry. Losing or double-spending coins was the major one.

`k6-coins.js` ran against a local API and a disposable Neon child branch, never production. Its main scenario fires two pays for the same QR in one `http.batch`, twenty times, and `race_winners: ["count==20"]` fails the run if any race had zero or two winners. The guard is one conditional `UPDATE`:

```ts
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

Postgres row locking does the work. The second transaction waits, re-checks `status = 'pending'`, matches nothing and gets an empty `returning()`. Since k6 only sees HTTP responses, `check-coins.ts` then reads the ledger in a REPEATABLE READ transaction and verifies ten invariants, such as every transaction summing to zero.

## What the runs found

The production runs happened on 4 November between 06:00 and 07:28 MYT:

| Run | Poll p95 | Page p95 | Errors | Result |
|---|---|---|---|---|
| 250 viewers, origin | 148 ms | 392 ms | 0.06% | Pass |
| 500 viewers, origin | 139 ms | 558 ms | 0.00% | Pass |
| 1,000 viewers, 2 web containers | 116 ms | 979 ms | 2.27% | Fail: web CPU |
| 1,000 → 2,000 via Cloudflare | 37 ms | 52 ms | 0 of 254,441 | Pass |
| API only, 1,500 req/s | 28 ms | n/a | 0.00% | Pass, API at 320% of 800% CPU |

The event page was the bottleneck. It was server-rendered on every request, about 1 MB of HTML, so two web containers saturated at 1,000 viewers. I went to four and added a temporary Cloudflare rule that caches the page for 60 seconds at the edge. I picked a dashboard rule over ISR because ISR needed a database at Docker build time, and the rule could be deleted after 9 November.

Writing down every poll interval had already exposed public queries that ran the same SQL once per tab, so they got short shared caches. The 4 November review added an index on `entry_ticket_booking_items.holder_user_id`, slower stamp rally and lucky draw polls, and new auth limits:

```ts
// Better Auth rate limits, per client IP. Venue Wi-Fi puts hundreds of phones behind one.
"/get-session": false,                                         // was 200/min
"/email-otp/send-verification-otp": { window: 60, max: 300 },  // was 20, then 60
"/sign-in/email-otp": { window: 60, max: 600 },                // was 30, then 120
```

The old 200/min bucket on `get-session` would have made attendees look signed out at the gate, with no ticket QR to show. I also went from three API containers to six before the tests had a result, since the expected 420 req/s peak was above the last measured ceiling of about 300.

## Outcome

The "250k+ requests in convention week with zero errors" on the [TCGKL case study](/work/tcgkl) comes from the via-Cloudflare run on 4 November, two days before doors opened: 254,441 requests at up to 2,000 viewers, none failed, poll p95 at 37 ms. Across 2026, TCGKL's events booked over 10,000 entry places and scanned over 6,000 QR passes at the door.

## Trade-offs and what I would do differently

The first 1,000-viewer runs came from my home connection, and one failed at 2.55% errors. The servers were fine. My router tops out at about 550 open connections, so I was measuring the router. Next time I'd generate load from the cloud from day one.

Write-path latency was never measured. The write suites hit a local API about 50 ms from a cold Neon branch, and requests took 30 seconds or more. Correctness held, but holds, gate scans and bids have no p95 result.

The edge-cacheable auction snapshot I built for the 3,500 req/s estimate stayed on a branch, because auction polls sat at 34 ms p95 at 2,000 viewers. That estimate, the 3,000 and 5,000-viewer steps, the spike and the soak were never run.

One via-Cloudflare run was void because merging the hardening PR auto-deployed and restarted every API container mid-test. Auto-deploy should have been off already.

## Practical notes

- Derive the k6 loop from the client's `refetchInterval` values and model a VU as an open tab.
- Tag requests by kind and set a threshold per tag.
- For money paths, assert the business rule in k6 and check ledger invariants afterwards.
- Audit every per-IP rate limit against venue NAT.

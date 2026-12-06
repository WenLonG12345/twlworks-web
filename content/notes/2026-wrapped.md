---
title: "twlworks 2026 Wrapped: A Year in 2,667 Commits"
date: "2026-12-06"
description: "The studio's 2026 in commits: 321 pull requests into TCGKL's event platform and auction house, two grading labs, a property ERP, a garage, a gym and an AI sales agent."
tags: ["Year in Review", "Client Work", "Freelance"]
coverImage: "/images/notes/2026-wrapped.png"
pinned: true
---

Music apps send you a Wrapped every December. Git doesn't, so I made one for the studio out of the GitHub API. It counts commits in client repositories only.

## The numbers

| | 2026 (to 6 Dec) |
|---|---|
| Commits | 2,667 (2,042 without merge commits) |
| Client repositories | 17 |
| Days with at least one commit | 236 |
| Longest streak | 61 days, 28 Sep to 27 Nov |
| Busiest day | 16 Nov, 108 commits |

![The 2026 timeline, from the TCGKL rebuild in January to the convention and busiest day in November](../../src/assets/images/notes/2026-wrapped/timeline-2026.webp)

October (567 commits) and November (916) hold more than half the year. Most of that is the run-up to TCGKL Convention 2026.

## TCGKL: the platform behind seven card events

TCGKL runs trading-card events around Kuala Lumpur, and this year it rebuilt tcgkl.com from scratch. Amir at TCGKL started the repo on 12 January, and his team works in the same codebase. My first pull request, the admin sign-in, merged on 23 January. By December I had merged 321 pull requests (1,058 commits), my biggest repo by far. What follows is my part, not the whole platform.

Every TCGKL show in 2026 ran on it:

| Event | When |
|---|---|
| Kokoro Card Fest | 3 to 5 Apr |
| Card Mania 2026 | 22 to 24 May |
| KLAE 1.0 | 13 to 19 Jul |
| The Hobby Exchange | 7 to 9 Aug |
| Hexcon Card World | 29 to 30 Aug |
| Yokai Tales | 4 to 30 Sep |
| TCGKL Convention 2026 | 6 to 8 Nov |

### January to April: the base, then Kokoro Card Fest

The first three months went into the core: artist and event management, signing packages with time slots, Stripe checkout, pre-sales, refunds and an audit trail on admin actions. In March I added Kaylyn, the site's chat assistant.

Kokoro Card Fest at Sungei Wang Plaza was the first real test. The day before it opened I merged Google sign-in and split the single door scanner into stations for check-in, entry, exit, payment checking and slip printing, so each volunteer's phone did one job.

![The crowd at Kokoro Card Fest 2026, Sungei Wang Plaza](../../src/assets/images/notes/2026-wrapped/event-kokoro-card-fest.webp)

### Card Mania, May

Card Mania ran for three days at MPAJ Convention Centre with six guest illustrators. My May went into the counter: walk-in buyers could book a signing on the spot, and the payment checker could print a slip for each paid booking. Signing packages started to include the entry pass, and the stamp rally I built in April ran its first full show. I also added a grading add-on for AeroGrading's team, who ran CGC signature witnessing on the floor.

![Collectors at a card table during Card Mania 2026](../../src/assets/images/notes/2026-wrapped/event-card-mania.webp)

### July to September: the work nobody saw

The smaller shows (KLAE at Central Market, The Hobby Exchange at TRX, Hexcon at Empire City) left room for plumbing.

![Live painting at KLAE 1.0, Central Market](../../src/assets/images/notes/2026-wrapped/event-klae-live-painting.webp)

- Email moved twice in July, to Mailjet and then to Autosend.
- In September I built TCGKL's WhatsApp gateway and split the API out of the Next.js app: server code moved into a shared `packages/core` behind a Bun and Hono API, and the Expo app got a versioned REST API (`/v1`, with OpenAPI docs). Its 26 social tables moved from Supabase to the main Postgres database.
- On 30 September I merged a security pass, eight pull requests in one day: a Next.js CVE bump, a hard-coded JWT fallback secret removed, an open redirect closed, uploads checked by magic bytes, legal and news HTML sanitised, a rate limit on bids, a report-only Content Security Policy, and auth on the WhatsApp gateway's send routes.

![Players at The Hobby Exchange, The Exchange TRX](../../src/assets/images/notes/2026-wrapped/event-hobby-exchange.webp)

Yokai Tales filled September at KL Tower's Sky Garden with 47 yokai sculptures. Entry was free, so it needed a gallery and an artwork shop instead of tickets.

![The Yokai Tales exhibition at the Sky Garden, KL Tower](../../src/assets/images/notes/2026-wrapped/event-yokai-tales.webp)

### The live auction house

TCGKL Auction House opened at Card Mania. Amir built the first auction room in May. I added the 4% platform fee before it went live, and later made it configurable per auction.

My bigger auction job came in early October, before LahLahLand became the first outside organiser to run a room:

- Live polls hit the database on every request. The live lot is now cached for 2 seconds and bidder counts for 30, and a bid clears the cache for its own lot only.
- When a winner doesn't pay, the lot goes to the runner-up. That path now checks the reserve and skips cancelled bids.
- Admin roles are scoped per event, so an outside organiser only manages their own room. A bid is capped at ten times the next minimum (and RM1,000,000 overall), and admins can't bid.

Bidders scan the QR on the stage screen, save a card once and bid from their phones. The big screen shows the lot on camera, the current bid, the clock and the room's chat.

![Sidsoot's artwork up for bids on the convention stage screen](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

Kaylyn hosts that chat, but every line is a template filled from real auction data, so she can't invent a price or a bidder. A late bid adds a minute to the clock, and the winner's saved card is charged when the hammer falls.

![Yamuretsu's live-drawn skateboard decks at RM 15,000 after 34 bids](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

Convention night still found a bug. A once-a-minute cron closed the lots, so the stage could show a frozen clock for up to 60 seconds before "Confirming winner". In front of a hall of bidders, that looks like a crash. I fixed it during the event: when the cron sees a lot ending within 150 seconds, it sets an in-process timer for one second after the end. The timer runs the same close under the same per-lot lock, so a lot still closes exactly once.

| Room | Closed | Lots | Realised |
|---|---|---|---|
| Card Mania 2026 | 24 May | 2 | RM 3,999 |
| KLAE 1.0, Kurata So live drawing | 19 Jul | 1 | RM 5,555 |
| Yokai Tales | 6 Sep | 2 | RM 6,888 |
| LahLahLand | 11 Oct | 2 | RM 3,087 |
| TCGKL Convention 2026 | 8 Nov | 13 | RM 122,609 |

### The convention

TCGKL Convention 2026 ran from 6 to 8 November at KLCC, with 14 artists signing. Most of my October and November commits went here:

- Kokoro Coins, a cashless event currency, with a vendor portal at vendor.tcgkl.com where booths take payment.
- The site in English, Chinese and Malay, rolled out in phases behind a flag.
- Bid Wars by Collectr, a live price-guessing race with a player screen, a stage view and an operator console.
- An artist merch counter that prints queue slips, and seat upgrades to pricier signing packages.
- Error tracking with Bugsink, request tracing with OpenObserve, and 6 API and 4 web containers for the weekend instead of 2.

Over the year the platform booked 10,000+ entry places and scanned 6,000+ QR passes at the door.

![The TCGKL Convention 2026 event page](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

Three pieces got their own notes: [Cashless Event Coins](/notes/cashless-event-coins), [Phased i18n](/notes/phased-i18n-feature-flags), and [Load-Testing Convention Day with k6](/notes/k6-load-testing-convention-day), the rehearsal that pushed 254,441 requests through two days before doors opened.

The smallest feature was the stamp rally: scan a QR at each booth, collect the set, claim a prize. The counter reads 984 prizes claimed.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

### After the convention

The production database had sat at its compute ceiling around the clock, about half of TCGKL's Neon bill, for roughly 2.4 transactions a second. The email webhook looked up events by an unindexed column, so every lookup scanned `email_events`, 691 MB of the 941 MB database. After one partial index, the database can scale to zero again.

Payments moved behind per-surface flags so TCGKL can switch from Stripe to HitPay, which also covers DuitNow QR at the venue. The merch store, Kokoro Says YES, went live for the year-end sale with bundles, vouchers and EasyParcel shipping to 29 countries.

## Aerograding and MAG: two grading labs

Aerograding sends cards to PSA, CGC, Beckett, TAG or MAG. Its walk-in counter takes five payment methods, and no card leaves until payment is verified.

![Aerograding's walk-in intake screen](../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG grades cards itself. Graders score four subgrades, a second reviewer checks every grade before a certificate number exists, and anyone can scan a slab to see its certificate. MAG launched in August and took 150+ orders in two months.

![MAG's grading station with four subgrades](../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG's public certificate check](../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

More in [Card Grading Software](/notes/card-grading-station-verifiable-certificates) and [The Outbox Pattern for Small Teams](/notes/outbox-pattern-small-teams).

## Regal: leases in June, an ERP in November

Regal Global started in June with a leasing platform: tenants, landlords and agents share the same records, and every lease gets a signed agreement.

![A lease agreement generated in the Regal leasing platform](../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

In November it grew into Regal's ERP. The busiest day of my year, 108 commits on 16 November, was mostly its commission engine, which runs against 25 hand-worked examples before anything ships ([A Commission Engine Checked Against 25 Golden Examples](/notes/commission-engine-golden-examples)).

![The Regal ERP sales list](../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## A gym, a garage and a sales agent

Hercules, a Muay Thai gym, came on in April and runs invoices, packages and check-ins from a front-desk tablet.

![Hercules package pricing](../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

Cheng Yo Garage started in October, with dispatch, driver updates and bookings on one calendar.

![Cheng Yo Garage's dispatch calendar](../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

In November I started an AI sales agent for a car dealer's WhatsApp. It talks to no real buyer until it clears a 220-case gate ([A 220-Case Go-Live Gate for an AI Sales Agent](/notes/ai-sales-agent-eval-gate)).

## What the numbers don't show

Commits count changes, not hours, and plenty of those 61 days were one-line fixes in convention week. In a better year the load test would have run in September, not two days before doors opened.

## What's next

TCGKL's finance system is live and HR is next. The vendor portal should grow into booth staff logins and payout statements. And Mika, the car dealer's WhatsApp assistant, goes into a pilot once it clears the full gate.

## Open for work

twlworks is taking on projects for 2027: an internal tool to replace a spreadsheet, a booking or payment flow, or a fix to something you already have. If you have a job like that, [get in touch](/contact).

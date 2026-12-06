---
title: "twlworks 2026 Wrapped: Seven Card Events, Two Grading Labs and an ERP"
date: "2026-12-06"
description: "The studio's 2026 in client work: the platform behind TCGKL's seven card events and an RM 122,609 auction night, two grading labs, a property ERP and more."
tags: ["Year in Review", "Client Work", "Events"]
coverImage: "/images/notes/2026-wrapped.png"
pinned: true
---

On the last night of TCGKL Convention 2026 at KLCC, 13 lots sold for RM 122,609 in a live auction. Bidders sat in the hall and bid from their phones while the stage screen showed each lot on camera, the price and the clock. That night ran on software I spent most of my year building.

Music apps send you a Wrapped every December. This is the studio's, counted from GitHub across client projects only. A commit is one saved change to a client's code.

## The numbers

| | 2026 (to 6 Dec) |
|---|---|
| Commits | 2,667 (2,042 without merge commits) |
| Client projects | 17 |
| Days with at least one commit | 236 |
| Longest streak | 61 days, 28 Sep to 27 Nov |
| Busiest day | 16 Nov, 108 commits |

October (567 commits) and November (916) hold more than half the year. Most of that was the run-up to TCGKL Convention 2026.

## TCGKL: one platform behind seven card events

TCGKL runs trading-card events around Kuala Lumpur, and this year it rebuilt tcgkl.com from scratch. Amir at TCGKL started the project in January and his team builds on it too, so what follows is my part, not the whole platform. By December I had merged 321 batches of work into it, my biggest client by far.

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

### Kokoro Card Fest: one phone, one job

The first three months built the base: event pages, signing packages with time slots, Stripe checkout, pre-sales, refunds, and Kaylyn, the site's chat assistant.

Kokoro Card Fest at Sungei Wang Plaza was the first real test. Until then one door scanner did everything. The day before it opened I split it into stations for check-in, entry, exit, payment checking and slip printing, so each volunteer's phone did one job.

![The crowd at Kokoro Card Fest 2026, Sungei Wang Plaza](../../src/assets/images/notes/2026-wrapped/event-kokoro-card-fest.webp)

### Card Mania: selling at the counter

Card Mania ran for three days at MPAJ Convention Centre with six guest illustrators. My May went into the counter: walk-in buyers could book a signing on the spot, and every paid booking printed a slip. The stamp rally ran its first full show.

![Collectors at a card table during Card Mania 2026](../../src/assets/images/notes/2026-wrapped/event-card-mania.webp)

### July to September: smaller shows, work nobody saw

The smaller shows (KLAE at Central Market, The Hobby Exchange at TRX, Hexcon at Empire City) left room for work visitors never see: a WhatsApp gateway for TCGKL, a rebuild so the mobile app shares the website's back end, and eight security fixes merged on 30 September.

![Live painting at KLAE 1.0, Central Market](../../src/assets/images/notes/2026-wrapped/event-klae-live-painting.webp)

![Players at The Hobby Exchange, The Exchange TRX](../../src/assets/images/notes/2026-wrapped/event-hobby-exchange.webp)

Yokai Tales filled September at KL Tower's Sky Garden with 47 yokai sculptures. Entry was free, so the site needed a gallery and an artwork shop instead of tickets.

![The Yokai Tales exhibition at the Sky Garden, KL Tower](../../src/assets/images/notes/2026-wrapped/event-yokai-tales.webp)

### An auction house run from bidders' phones

TCGKL Auction House opened at Card Mania. Amir built the first auction room in May, and I added the 4% platform fee.

My bigger auction job came in early October, before LahLahLand became the first outside organiser to run a room:

- A hall full of phones refreshing the live page now costs far fewer database lookups.
- When a winner doesn't pay, the lot goes to the runner-up, but only above the reserve price.
- An outside organiser manages only their own room. A single bid is capped at ten times the next minimum (and RM 1,000,000 overall), and admins can't bid.

Bidders save a card once and join by scanning the QR on the stage screen. Kaylyn hosts the room's chat, but every line she says is a template filled with real auction data, so she can't make up a price or a bidder. A late bid adds a minute to the clock, and the winner's saved card is charged when the hammer falls.

![Sidsoot's artwork up for bids on the convention stage screen](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

![Yamuretsu's live-drawn skateboard decks at RM 15,000 after 34 bids](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

### The frozen clock on convention night

Convention night still found a bug. Lots were closed by a check that ran once a minute, so the stage clock could sit frozen for up to 60 seconds before "Confirming winner" appeared. In front of a hall of bidders, that looks like a crash.

I fixed it during the event. Now, when a lot is about to end, the system sets an alarm for one second after the end, and the lot still closes exactly once.

| Room | Closed | Lots | Realised |
|---|---|---|---|
| Card Mania 2026 | 24 May | 2 | RM 3,999 |
| KLAE 1.0, Kurata So live drawing | 19 Jul | 1 | RM 5,555 |
| Yokai Tales | 6 Sep | 2 | RM 6,888 |
| LahLahLand | 11 Oct | 2 | RM 3,087 |
| TCGKL Convention 2026 | 8 Nov | 13 | RM 122,609 |

### The convention

TCGKL Convention 2026 ran from 6 to 8 November at KLCC, with 14 artists signing. Most of my October and November went here:

- Kokoro Coins, a cashless event currency, with a vendor portal where booths take payment.
- The site in English, Chinese and Malay, switched on page by page.
- Bid Wars by Collectr, a live price-guessing game on stage.
- An artist merch counter that prints queue slips, and upgrades to pricier signing packages.

Over the year the platform booked 10,000+ entry places and scanned 6,000+ QR passes at the door.

![The TCGKL Convention 2026 event page](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

Three pieces got their own notes: [how the event coins land exactly once](/notes/cashless-event-coins), [how the site learned Chinese and Malay without a risky launch day](/notes/phased-i18n-feature-flags), and [the rehearsal for convention day](/notes/k6-load-testing-convention-day), which sent 254,441 requests two days before doors opened.

The smallest feature was the stamp rally: scan a QR at each booth, collect the set, claim a prize. The counter reads 984 prizes claimed.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

### After the convention: half the database bill came from one slow lookup

After the convention I found the database running flat out around the clock, about half of TCGKL's database bill, while doing only a couple of small jobs a second. The cause was the email system. Every email update searched the whole email history, 691 MB of a 941 MB database, like a ledger with no index read page by page for one receipt. After one index, the database can sleep when idle again.

Payments now sit behind a switch so TCGKL can move from Stripe to HitPay, which also takes DuitNow QR at the venue. The merch store, Kokoro Says YES, went live for the year-end sale with bundles, vouchers and EasyParcel shipping to 29 countries.

## Aerograding and MAG: two grading labs

Aerograding sends cards to PSA, CGC, Beckett, TAG or MAG. Its walk-in counter takes five payment methods, and no card leaves until payment is verified.

![Aerograding's walk-in intake screen](../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG grades cards itself. A grader scores four subgrades, then a second person checks every grade before a certificate number exists. Anyone can scan the slab later to see its certificate. MAG launched in August and took 150+ orders in two months.

![MAG's grading station with four subgrades](../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG's public certificate check](../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

More in [why a grading certificate must never go missing](/notes/card-grading-station-verifiable-certificates) and [how customer emails survive a provider outage](/notes/outbox-pattern-small-teams).

## Regal: leases in June, an ERP in November

Regal Global started in June with a leasing platform: tenants, landlords and agents share the same records, and every lease gets a signed agreement.

![A lease agreement generated in the Regal leasing platform](../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

In November it grew into Regal's ERP. The busiest day of my year, 108 commits on 16 November, was mostly its commission calculator, which is checked against 25 hand-worked examples before any change ships ([how commission stays right when rates change](/notes/commission-engine-golden-examples)).

![The Regal ERP sales list](../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## A gym, a garage and a sales agent

Hercules, a Muay Thai gym, came on in April and runs invoices, packages and check-ins from a front-desk tablet.

![Hercules package pricing](../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

Cheng Yo Garage started in October, with dispatch, driver updates and bookings on one calendar.

![Cheng Yo Garage's dispatch calendar](../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

In November I started an AI sales assistant for a car dealer's WhatsApp. It talks to no real buyer until it passes 220 test conversations ([how the assistant earns the right to go live](/notes/ai-sales-agent-eval-gate)).

## What the numbers don't show

Commits count changes, not hours, and plenty of those 61 days were one-line fixes in convention week. In a better-planned year the convention-day rehearsal would have run in September, not two days before doors opened.

## What's next

TCGKL's finance system is live and HR is next. Mika, the car dealer's WhatsApp assistant, goes into a pilot once it passes the full test.

## Open for work

twlworks is taking on projects for 2027: an internal tool to replace a spreadsheet, a booking or payment flow, or a fix to something you already have. If you have a job like that, [get in touch](/contact).

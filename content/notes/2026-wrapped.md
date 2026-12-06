---
title: "twlworks 2026 Wrapped: A Year in 2,667 Commits"
date: "2026-12-06"
description: "The studio's 2026, told through the commit log: 321 pull requests into TCGKL's event platform and live auction house, two grading labs, a property ERP, a transport garage, a Muay Thai gym and an AI sales agent."
tags: ["Year in Review", "Client Work", "Freelance"]
coverImage: "/images/notes/2026-wrapped.png"
pinned: true
---

Music apps send you a Wrapped every December. Git doesn't, so I made one for the studio out of the GitHub API and a few lines of awk.

This year twlworks shipped software for TCGKL's card events, two card-grading labs, a property firm, a transport garage, a Muay Thai gym and a car dealer's WhatsApp line. The numbers below only count commits in client repositories.

## The numbers

| | 2026 (to 6 Dec) |
|---|---|
| Commits | 2,667 (2,042 without merge commits) |
| Client repositories | 17 |
| Days with at least one commit | 236 |
| Longest streak | 61 days, 28 Sep to 27 Nov |
| Busiest day | 16 Nov, 108 commits |

Getting them took one request per repo, paginated, and flattened into a TSV of repo, date and subject line:

```bash
while read -r repo; do
  gh api --paginate "repos/$repo/commits?author=$GH_USER&since=2026-01-01T00:00:00Z" \
    --jq ".[] | [\"$repo\", .commit.author.date[:10], (.commit.message | split(\"\n\")[0])] | @tsv"
done < repos.txt > c2026.tsv
```

The streak is a few lines of awk over the sorted, distinct dates. Each date becomes a day number, and awk counts how long the consecutive days keep coming:

```bash
cut -f2 c2026.tsv | sort -u | while read -r d; do date -j -f %F "$d" +%s; done |
  awk '{ day = int($1 / 86400) }
       { run = (day == prev + 1) ? run + 1 : 1; prev = day }
       run > best { best = run }
       END { print best }'
```

And the shape of the year, one block per 25 commits:

```text
Jan   14  ▌
Feb   66  ██▋
Mar   43  █▋
Apr   99  ███▉
May  119  ████▊
Jun  140  █████▌
Jul  133  █████▎
Aug  175  ███████
Sep  156  ██████▏
Oct  567  ██████████████████████▋
Nov  916  ████████████████████████████████████▋
Dec  239  █████████▌  (so far)
```

Most of that October and November cliff is the run-up to TCGKL Convention 2026 at KLCC.

## TCGKL: the platform behind seven card events

TCGKL runs trading-card events around Kuala Lumpur, and this year it rebuilt tcgkl.com from scratch. Amir at TCGKL started the repo on 12 January. My first pull request, the admin sign-in, merged on 23 January. By December I had merged 321 pull requests (1,058 commits) into it, which made it my biggest repo of the year by a distance. Amir's team works in the same codebase, so what follows is the part I built, not the whole platform.

Every TCGKL show in 2026 ran on it:

| Event | When | Where |
|---|---|---|
| Kokoro Card Fest | 3 to 5 Apr | Sungei Wang Plaza |
| Card Mania 2026 | 22 to 24 May | MPAJ Convention Centre, Taman Melawati |
| KLAE 1.0 | 13 to 19 Jul | C-Space, Central Market |
| The Hobby Exchange | 7 to 9 Aug | MPH Bookstores, The Exchange TRX |
| Hexcon Card World | 29 to 30 Aug | Hextar World, Empire City |
| Yokai Tales | 4 to 30 Sep | Sky Garden, KL Tower |
| TCGKL Convention 2026 | 6 to 8 Nov | Kuala Lumpur Convention Centre |

### January to April: the base, then Kokoro Card Fest

The first three months were the core of the product. I built artist and event management, signing packages with time slots, the Stripe checkout, pre-sales, refunds for signing slots and an audit trail on admin actions. In March I added Kaylyn, the chat assistant on the site that answers questions about events and bookings.

Kokoro Card Fest at Sungei Wang in April was the first real test. The day before it opened I merged Google sign-in and split the single door scanner into separate stations for check-in, entry, exit, payment checking and slip printing, so each volunteer's phone only did one job. The show brought in more new sign-ups than any other week this year, and you can see it as the April bump in the graph above.

![The crowd at Kokoro Card Fest 2026, Sungei Wang Plaza](../../src/assets/images/notes/2026-wrapped/event-kokoro-card-fest.webp)

### Card Mania, May

Card Mania ran for three days at MPAJ Convention Centre in Melawati, with six guest illustrators including Haru Akasaka on his first appearance outside Japan. A day pass was RM19.90 and solo signings started at RM379.

Most of my May went into the counter. Walk-in buyers could now book a signing on the spot, and the payment checker could print a signing slip for each paid booking. Signing packages started to include the entry pass, entry-ticket vouchers got an allocation tool, and the stamp rally I built in April ran its first full show. I also added a grading add-on to bookings, with an admin view for AeroGrading's team, who ran CGC signature witnessing on the floor. Card Mania sold more entry places than any show before the convention.

![Collectors at a card table during Card Mania 2026](../../src/assets/images/notes/2026-wrapped/event-card-mania.webp)

### July to September: the work nobody saw

The middle of the year had smaller shows (KLAE's live painting at Central Market, The Hobby Exchange at TRX, Hexcon at Empire City), and that gave me room for the plumbing.

![Live painting at KLAE 1.0, C-Space, Central Market](../../src/assets/images/notes/2026-wrapped/event-klae-live-painting.webp)

- Email moved twice in July, from the old provider to Mailjet and then to Autosend.
- In September I built TCGKL's WhatsApp gateway and split the API out of the Next.js app. The server code moved into a shared `packages/core`, a Bun and Hono API serves it, and the Expo app got its own versioned REST API (`/v1`, with OpenAPI docs). The app's 26 social tables came across from Supabase to the main Postgres database in the same release.
- On 30 September I merged a security pass, eight pull requests in one day: a Next.js CVE bump, a hard-coded JWT fallback secret removed, an open redirect closed, uploads checked by magic bytes instead of file extension, legal and news HTML sanitised, a rate limit on auction bids, a Content Security Policy in report-only mode, and auth on the WhatsApp gateway's send routes.

![Players at The Hobby Exchange, MPH Bookstores, The Exchange TRX](../../src/assets/images/notes/2026-wrapped/event-hobby-exchange.webp)

Yokai Tales filled September at the Sky Garden in KL Tower: 47 yokai sculptures, one for every prefecture in Japan, with Kagemaru Himeno, Yuka Morii and Kouki Saitou signing for the first three days. Entry was free, so it needed a gallery and an artwork shop rather than tickets.

![The Yokai Tales exhibition at the Sky Garden, KL Tower](../../src/assets/images/notes/2026-wrapped/event-yokai-tales.webp)

### The live auction house

TCGKL Auction House opened at Card Mania with a room of two lots. Amir built the first auction room in May. I added the 4% platform fee before it went live, and later made the fee configurable per auction.

My bigger auction job came in early October. LahLahLand was about to run a room, the first organiser other than TCGKL to use the system, and the system needed a round of fixes first:

- Live auction polls were hitting the database on every request. The live lot is now cached for 2 seconds and the bidder counts for 30, and a bid clears the cache for its own lot only.
- If a winner doesn't pay, the lot goes to the runner-up. That path now checks the reserve price and skips cancelled bids, so a lot can't pass to a bid below reserve.
- Admin roles became scoped to each event, so an outside organiser can only manage their own room. A single bid is capped at ten times the next minimum (and RM1,000,000 overall), and admin accounts can't bid.

Bidding happens on your phone. You scan the QR on the stage screen, save a card once (Stripe checks it but charges nothing unless you win), and bid. The big screen shows the lot on camera, the current bid, the clock and the latest bids, with the room's chat beside them.

![Sidsoot's artwork up for bids on the convention stage screen, with the bid feed and live chat on the left](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

Kaylyn hosts the chat here too, but on the auction screen every line is a template filled from real auction data, so she can say "going once at RM 8,888" and has no way to invent a price or a bidder. A bid in the closing seconds adds a minute to the clock, which is why the chat in the photo below keeps saying a late bid pushed it higher. When the hammer falls, the winner's saved card is charged automatically.

![Yamuretsu's live-drawn skateboard decks at RM 15,000 after 34 bids, with 35 seconds left](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

Convention night still found a bug. Lots were closed by a cron job that runs once a minute, so after the countdown hit zero the stage could sit on a frozen clock for up to 60 seconds before it said "Confirming winner". On a screen in front of a hall full of bidders that looks like a crash. I fixed it during the event: when the cron sees a lot ending within the next 150 seconds, it now sets a timer in the same process for one second after the end time. The timer runs the same close, under the same per-lot lock, so a lot still closes exactly once.

The rooms TCGKL ran this year:

| Room | Closed | Lots sold | Realised |
|---|---|---|---|
| Card Mania 2026 | 24 May | 2 | RM 3,999 |
| KLAE 1.0, Kurata So live drawing | 19 Jul | 1 | RM 5,555 |
| Yokai Tales | 6 Sep | 2 | RM 6,888 |
| TCGKL Convention 2026 | 8 Nov | 13 | RM 122,609 |

LahLahLand's room closed on 11 October with two lots sold for RM 3,087.

### The convention

TCGKL Convention 2026 ran from 6 to 8 November at the Kuala Lumpur Convention Centre, with 14 artists signing on site. October and November were the busiest two months of my year, and most of the commits went here:

- Kokoro Coins, a cashless event currency, with a vendor portal at vendor.tcgkl.com where booths register, show a static QR and take payment.
- The site in English, Chinese and Malay, rolled out in phases behind a flag.
- Bid Wars by Collectr, a live price-guessing race on stage with its own player screen, 16:9 stage view and operator console.
- An artist merch counter that prints thermal queue slips, and seat upgrades for fans who wanted a pricier signing package after booking.
- Error tracking with Bugsink and request tracing with OpenObserve, so I could see which user hit which error.
- For the weekend, 6 API containers and 4 web containers instead of 2, cut back on the Monday after.

Over the year the platform booked 10,000+ entry places and scanned 6,000+ QR passes at the door.

![The TCGKL Convention 2026 event page](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

Three pieces of that got notes of their own. The coins had to survive five phones tapping **Pay** at once ([Cashless Event Coins](/notes/cashless-event-coins)). The translation went out in phases behind a URL allowlist ([Phased i18n](/notes/phased-i18n-feature-flags)). And two days before the doors opened, a k6 rehearsal pushed 254,441 requests through the stack with zero failures, with auction viewers as the heaviest traffic in the model ([Load-Testing Convention Day with k6](/notes/k6-load-testing-convention-day)).

The stamp rally was the smallest feature of the event. Scan the QR at each booth, collect the set, claim a prize. The counter now reads 984 prizes claimed.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

### After the convention

The production database had been running at its compute ceiling around the clock, about half of TCGKL's Neon compute bill, while handling roughly 2.4 transactions a second. The cause was one missing index. The email webhook looked up events by provider message id, that column had no index, and every lookup scanned the `email_events` table, which held 691 MB of the 941 MB database. After one partial index, plus removing a keep-warm ping and slowing down a background sync, the database can scale to zero again when the site is quiet.

Payments moved behind per-surface flags so TCGKL can switch from Stripe to HitPay, which also covers in-person cards and DuitNow QR at the venue. And the merch store, Kokoro Says YES, went live in time for the year-end sale, with bundles, minimum-spend vouchers and live EasyParcel shipping rates to 29 countries.

## Aerograding and MAG: two grading labs

Aerograding takes cards in, sends them to PSA, CGC, Beckett, TAG or MAG, and hands them back. The walk-in counter takes card, DuitNow QR, cash, bank transfer or store credit, and no card leaves the shop until its payment is verified.

![Aerograding's walk-in intake screen](../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG grades cards itself. Graders work at a bilingual station and score four subgrades from the keyboard, and a second reviewer checks every grade before a certificate number exists. Anyone holding a MAG slab can scan it and see the certificate. MAG launched in August and took 150+ orders in its first two months.

![MAG's grading station with four subgrades and the final grade](../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG's public certificate check](../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

The full path from intake to that public page is in [Card Grading Software](/notes/card-grading-station-verifiable-certificates). Both labs push status changes to customers through an outbox table, which got its own write-up: [The Outbox Pattern for Small Teams](/notes/outbox-pattern-small-teams).

## Regal: leases in June, an ERP in November

Regal Global started in June with a leasing platform. Tenants, landlords and agents work from the same records, and every lease comes with a signed agreement generated from the firm's own template.

![A lease agreement generated in the Regal leasing platform](../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

In November the same sign-in grew into Regal's ERP: sales, commission, claims and payouts. That gave the studio its busiest day, 108 commits on 16 November, 95 of them on the commission engine. A rounding choice in commission code changes what an agent gets paid, so the engine runs against 25 hand-worked examples before anything ships ([A Commission Engine Checked Against 25 Golden Examples](/notes/commission-engine-golden-examples)).

![The Regal ERP sales list](../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## Hercules Muay Thai

Hercules, a Muay Thai gym, came on in April. The owner runs invoices, packages and check-ins from a tablet at the front desk, and 567 paid invoices came across from the old invoicing tool when they switched.

![Hercules package pricing](../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

## Cheng Yo Garage

Cheng Yo Garage started in October. Dispatch, driver updates and website bookings all land on one calendar, and drivers report job status, payment slips and leave from their phones.

![Cheng Yo Garage's dispatch calendar](../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

## A sales agent on WhatsApp

The newest project started on 17 November: an AI sales agent that answers car buyers on WhatsApp. It doesn't talk to a real buyer until it clears a 220-case evaluation gate, which I wrote up in [A 220-Case Go-Live Gate for an AI Sales Agent](/notes/ai-sales-agent-eval-gate).

## What the graph doesn't show

Commits count changes, not hours. A week spent on a client call, a data migration plan or a finance spreadsheet shows up as one commit or none, and those weeks shaped the projects as much as the busy ones did.

The streak flatters me a bit, too. Sixty-one days in a row includes plenty of one-line fixes from convention week. In a better year the TCGKL load test would have run in September instead of two days before the doors opened, and finance would have signed off the commission examples before the engine merged.

## What's next

Three things are on the bench going into 2027.

TCGKL's internal systems come first. Finance is live at finance.tcgkl.com, and HR is built and next to roll out. It moves payroll, leave and spending approvals for the office behind the events off spreadsheets and WhatsApp.

Then the vendor portal. vendor.tcgkl.com went up for the convention so booths could take Kokoro Coins. Next it should be where vendors handle everything with TCGKL: staff logins for each booth, payout statements, and the paperwork that comes before an event.

And Mika. The car dealer's WhatsApp assistant has a name now. Mika goes into a pilot at one outlet next, and only after it clears the full 220-case gate.

I'd also like fewer repos and more depth next year, and a quieter one for the grading labs.

## Open for work

twlworks is taking on new projects for 2027, big or small: an internal tool to replace a spreadsheet, a booking or payment flow, a system for an event, or a fix to something you already have. If your business has a job like that, [get in touch](/contact).

---
title: "twlworks 2026 Wrapped: A Year in 2,667 Commits"
date: "2026-12-06"
description: "The studio's 2026, told through the commit log: TCGKL's card events and live auction house, two grading labs, a property ERP, a transport garage, a Muay Thai gym and an AI sales agent."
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

## TCGKL: from Sungei Wang to KLCC

TCGKL runs trading-card events around Kuala Lumpur. Its platform, tcgkl.com, was my biggest repo of the year at 1,058 commits, and every TCGKL show in 2026 ran on it:

| Event | When | Where |
|---|---|---|
| Kokoro Card Fest | 3 to 5 Apr | Sungei Wang Plaza |
| Card Mania 2026 | 22 to 24 May | MPAJ Convention Centre, Taman Melawati |
| KLAE 1.0 | 13 to 19 Jul | C-Space, Central Market |
| The Hobby Exchange | 7 to 9 Aug | MPH Bookstores, The Exchange TRX |
| Hexcon Card World | 29 to 30 Aug | Hextar World, Empire City |
| Yokai Tales | 4 to 30 Sep | Sky Garden, KL Tower |
| TCGKL Convention 2026 | 6 to 8 Nov | Kuala Lumpur Convention Centre |

Every show got its own event page, and most of them needed ticketing, signing slots and a stamp rally on top. The merch keeps selling after the doors close, in the Kokoro Says YES store. Kokoro Card Fest in April brought in more new sign-ups than any other week this year, which is where the April bump in the graph comes from.

### Card Mania

Card Mania filled MPAJ Convention Centre in Melawati for three days in May. A day pass was RM19.90 and all three days RM39.90, and there were six guest illustrators, Haru Akasaka (on his first appearance outside Japan), Daisuke Tatsuma and Ezoi among them. Fans booked solo signings from RM379 or a duo bundle with two artists. AeroGrading had a table on the floor for CGC witnessing, so a card could be signed, sealed and sent off for authentication without leaving the hall. Card Mania sold more entry places than any show before the convention, and it was also where the live auction house opened (more on that below).

### Yokai Tales

Yokai Tales was the odd one out. It ran for the whole of September at the Sky Garden in KL Tower: 47 yokai sculptures, one for every prefecture in Japan, with Kagemaru Himeno, Yuka Morii and Kouki Saitou signing for the first three days. Entry was free, so this one needed no tickets. What it needed was a gallery you can browse by folklore theme, prefecture or artist, and a page selling Kouki Saitou's original hanging scrolls, each a one-off with a certificate of authenticity, to buyers anywhere.

### The live auction house

TCGKL Auction House opened at Card Mania with a room of two lots. By the convention it was something people stood in the hall to watch.

Bidding happens on your phone. You scan the QR code on the stage screen, save a card once (Stripe checks it but charges nothing unless you win), and bid. The big screen shows the lot on camera, the current bid, the clock and the latest bids, with the room's live chat alongside.

![Sidsoot's artwork up for bids on the convention stage screen, with the bid feed and live chat on the left](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

The chat has a host, Kaylyn, and Kaylyn isn't an LLM. Every line is a template filled in from real auction data, so she can announce "going once at RM 8,888" but has no way to make up a price or a rival bidder. A bid in the closing seconds adds a minute to the clock, which is why the chat in the photo below keeps saying a late bid pushed it higher. When the hammer falls, the winner's saved card is charged automatically, so nobody spends the week after the show chasing payment links.

![Yamuretsu's live-drawn skateboard decks at RM 15,000 after 34 bids, with 35 seconds left](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

The rooms TCGKL ran this year:

| Room | Closed | Lots sold | Realised |
|---|---|---|---|
| Card Mania 2026 | 24 May | 2 | RM 3,999 |
| KLAE 1.0, Kurata So live drawing | 19 Jul | 1 | RM 5,555 |
| Yokai Tales | 6 Sep | 2 | RM 6,888 |
| TCGKL Convention 2026 | 8 Nov | 13 | RM 122,609 |

In October the same system also ran a room for LahLahLand, the first one for an organiser other than TCGKL.

### The convention

The year ended with TCGKL Convention 2026, 6 to 8 November at the Kuala Lumpur Convention Centre, with 14 artists signing on site. October and November went into the run-up and the event itself. Over the whole year the platform booked 10,000+ entry places and scanned 6,000+ QR passes at the door.

![The TCGKL Convention 2026 event page](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

Three things from that stretch turned into notes of their own. Booths took payment in event coins, which had to survive five phones tapping **Pay** at once ([Cashless Event Coins](/notes/cashless-event-coins)). The site went bilingual in phases behind a URL allowlist ([Phased i18n](/notes/phased-i18n-feature-flags)). And two days before the doors opened, a k6 rehearsal pushed 254,441 requests through the stack with zero failures, with auction viewers as the heaviest traffic in the model ([Load-Testing Convention Day with k6](/notes/k6-load-testing-convention-day)).

The stamp rally was the smallest feature of the event. Scan the QR at each booth, collect the set, claim a prize. The counter now reads 984 prizes claimed.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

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

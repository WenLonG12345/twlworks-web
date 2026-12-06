---
title: "twlworks 2026 Wrapped: 2,667 Commits and Seven Card Events"
date: "2026-12-06"
description: "A look back at the studio's 2026: seven TCGKL card events from Kokoro Card Fest to the KLCC convention, two grading labs, a property ERP, a garage, a Muay Thai gym and an AI sales agent, told through the commit log."
tags: ["Year in Review", "Client Work", "Freelance"]
coverImage: "/images/notes/2026-wrapped.png"
---

Music apps send you a Wrapped every December. Git doesn't, so I built one for the studio from the GitHub API and a few lines of awk.

This year twlworks shipped software for seven trading-card events, two card-grading labs, a property firm, a transport garage, a Muay Thai gym and a car dealer's WhatsApp line. The numbers below count commits in client repositories only.

## The numbers

| | 2026 (to 6 Dec) |
|---|---|
| Commits | 2,667 (2,042 without merge commits) |
| Client repositories | 17 |
| Days with at least one commit | 236 |
| Longest streak | 61 days, 28 Sep to 27 Nov |
| Busiest day | 16 Nov, 108 commits |

Here is how I pulled them. One request per repo, paginated, flattened to a TSV of repo, date and subject line:

```bash
while read -r repo; do
  gh api --paginate "repos/$repo/commits?author=$GH_USER&since=2026-01-01T00:00:00Z" \
    --jq ".[] | [\"$repo\", .commit.author.date[:10], (.commit.message | split(\"\n\")[0])] | @tsv"
done < repos.txt > c2026.tsv
```

The streak is a few lines of awk over the sorted, distinct dates. It converts each date to a day number and counts how long consecutive days keep coming:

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

That cliff in October is a convention, but it was the last of seven.

## TCGKL: seven card events, ending at KLCC

TCGKL runs trading-card events in Kuala Lumpur, and its site was the biggest repo of the year at 1,058 commits. The platform carried every TCGKL event of 2026:

| Event | When |
|---|---|
| Kokoro Card Fest | 3 to 5 Apr |
| Card Mania | May |
| KLAE 1.0 | 13 to 19 Jul |
| The Hobby Exchange | 7 to 9 Aug |
| Hexcon Card World | 29 Aug |
| Yokai Tales | from 3 Sep |
| TCGKL Convention 2026 | 6 to 8 Nov |

Each one needed its own event pages, bookings or signing slots, and a stamp rally, and the merch from all of them keeps selling after the show in the Kokoro Says YES store. Kokoro Card Fest in April brought more new sign-ups than any other week of the year, which is where the April bump in the graph starts. Card Mania in May sold more entry places than any show before the convention, and KLAE added an auction.

The year ended with TCGKL Convention 2026, 6 to 8 November at the Kuala Lumpur Convention Centre, with 14 artists signing on site. October and November were the run-up and the event itself. Across the platform this year that meant 10,000+ entry places booked and 6,000+ QR passes scanned at the door.

![The TCGKL Convention 2026 event page](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

Three things from that stretch became their own notes. Attendees paid booths with event coins, which had to survive five phones tapping **Pay** at once ([Cashless Event Coins](/notes/cashless-event-coins)). The site went bilingual in phases behind a URL allowlist ([Phased i18n](/notes/phased-i18n-feature-flags)). And two days before doors opened, a k6 rehearsal pushed 254,441 requests through the stack with zero failures ([Load-Testing Convention Day with k6](/notes/k6-load-testing-convention-day)).

The stamp rally was the smallest feature of the event: scan a QR at each booth, collect the set, claim a prize. The counter now reads 984 prizes claimed.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

## Aerograding and MAG: two grading labs

Aerograding takes cards in, sends them to PSA, CGC, Beckett, TAG or MAG, and hands them back. Its walk-in counter takes card, DuitNow QR, cash, bank transfer or store credit, and no card leaves the shop until its payment is verified.

![Aerograding's walk-in intake screen](../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG grades cards itself. Graders work a bilingual station, score four subgrades from the keyboard, and a second reviewer checks every grade before a certificate number exists. Anyone holding a MAG slab can scan it and see the certificate. MAG launched in August and took 150+ orders in its first two months.

![MAG's grading station with four subgrades and the final grade](../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG's public certificate check](../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

The full path from intake to that public page is in [Card Grading Software](/notes/card-grading-station-verifiable-certificates). Both labs push status changes to customers through an outbox table, which got its own note: [The Outbox Pattern for Small Teams](/notes/outbox-pattern-small-teams).

## Regal: leases in June, an ERP in November

Regal Global started in June with a leasing platform. Tenants, landlords and agents work from the same records, and every lease carries a signed agreement generated from the firm's own template.

![A lease agreement generated in the Regal leasing platform](../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

In November the same sign-in grew into Regal's ERP, with sales, commission, claims and payouts. That gave the studio its busiest day: 108 commits on 16 November, 95 of them on the commission engine. A rounding choice in commission code changes what an agent is paid, so the engine runs against 25 hand-worked examples before anything ships ([A Commission Engine Checked Against 25 Golden Examples](/notes/commission-engine-golden-examples)).

![The Regal ERP sales list](../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## A garage, a gym and a sales agent

Cheng Yo Garage started in October. Dispatch, driver updates and website bookings meet on one calendar, and drivers report job status, payment slips and leave from their phones.

![Cheng Yo Garage's dispatch calendar](../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

Hercules, a Muay Thai gym, came in April. The owner runs invoices, packages and check-ins from a tablet at the front desk, and 567 paid invoices moved across from the old invoicing tool on the way in.

![Hercules package pricing](../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

The newest project started on 17 November: an AI sales agent that answers car buyers on WhatsApp. It doesn't go live until it clears a 220-case evaluation gate, which I wrote about in [A 220-Case Go-Live Gate for an AI Sales Agent](/notes/ai-sales-agent-eval-gate).

## What the graph doesn't show

Commits count changes, not hours. A week spent on a client call, a data migration plan or a finance spreadsheet shows up as one commit or none, and those weeks shaped the projects as much as the busy ones.

The streak also flatters me. Sixty-one days in a row includes plenty of one-line fixes from convention week. A better year would have the TCGKL load test in September instead of two days before the doors opened, and finance's sign-off on the commission examples before the engine merged.

## What's next

Three things are on the bench going into 2027.

**TCGKL's internal systems.** Finance is live at finance.tcgkl.com. HR is built and next to roll out, which takes payroll, leave and spending approvals off spreadsheets and WhatsApp for the office behind the events.

**The vendor portal.** vendor.tcgkl.com went up for the convention so booths could take Kokoro Coins. The next step is to make it the place vendors run their whole relationship with TCGKL: staff logins for each booth, payout statements and the paperwork that comes before an event.

**Mika.** The car dealer's WhatsApp assistant has a name now. Mika runs a pilot at one outlet next, and only after it clears the full 220-case gate.

I'd also like fewer repos and more depth, and a quieter year for the grading labs than this one.

## Open for work

twlworks is taking on new projects for 2027, of any size and kind: an internal tool to replace a spreadsheet, a booking or payment flow, a system for an event, or a fix to something that already exists. If your business has a job like that, [get in touch](/contact).

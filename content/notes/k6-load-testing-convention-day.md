---
title: "Will the Site Survive Convention Day? Rehearsing 3,000 Phones Before KLCC"
date: "2026-11-11"
description: "How I rehearsed TCGKL's convention-day crowd before KLCC: counting open phones, finding the page that would break, and 254,441 test requests with none failed."
tags: ["Events", "Ticketing", "Performance", "Testing"]
coverImage: "/images/notes/k6-load-testing-convention-day.png"
---

TCGKL Convention 2026 ran at KLCC from 6 to 8 November. The plan assumed about 10,000 attendees a day, up to 3,000 phones on the venue Wi-Fi at once, and a live auction in the afternoon. Every one of those people needed the site to show their ticket QR at the gate.

On 30 September I tested one server and it fell over at about twice the load it handled comfortably. The code freeze was 4 November. I had five weeks to find out what convention day would throw at us, and to fix whatever broke first.

## Count open phones, not clicks

My first test guessed how often people click. It was good enough for sizing servers, but nobody at a convention clicks much. They open the event page, put the phone in a pocket, and the page keeps refreshing itself in the background. The load on the day is the number of open phones times how often each page refreshes.

![The live auction on the convention stage screen. Auction viewers' phones refresh most often](../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

So I worked from the site's own code. The event page checks for updates every minute and ticket availability every 20 seconds. The auction page checks every few seconds, about five times as often. That made auction viewers the heaviest crowd in the plan. At 5,000 auction viewers, they would send more than eight times the traffic of everyone else in the hall put together.

The test then pretended to be phones. Each pretend phone held one page open and refreshed it on the same timings as a real one. It only ever read pages, never bought or changed anything, which is what made it safe to run against the live site. It added phones in steps of three minutes each, and stopped itself if errors passed 1%, before a real visitor would notice.

## The event page was the weak spot

The live runs happened early on 4 November, between 6 and 7.30 in the morning. At 250 and 500 phones everything passed. At 1,000 phones the site started failing about 2 in every 100 requests.

![The convention event page, which every visitor opened](../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

The cause was the event page itself. It was built fresh for every visitor, about 1 MB each time, and the two servers doing that work ran out of breath. I doubled them to four and added a cache in front of the site that keeps a copy of the event page for 60 seconds, so most visitors got the saved copy. That rule was temporary and was deleted after the event.

The rerun went from 1,000 to 2,000 phones. Pages loaded in about a twentieth of a second, and not one of 254,441 requests failed.

Writing down every refresh timing turned up smaller waste too: some pages asked the database the same question once per open phone, and now share one answer. I also doubled the servers behind the app's data, from three to six, before the tests had finished, because the expected peak was above the most they had ever handled.

## A limit that would have locked people out at the gate

The sign-in system limited how many requests could come from one internet address per minute. That sounds sensible until you remember that venue Wi-Fi puts hundreds of phones behind a single address.

The worst one was the check that asks "is this person signed in?". It was capped at 200 a minute per address. On the day, attendees would have looked signed out at the gate, with no ticket QR to show. I removed that limit and raised the limits on sending and using sign-in codes many times over.

## Coins: one payment, one winner

[Kokoro Coins](/notes/cashless-event-coins), the event's cashless currency, was a pilot at the convention: members paid booths by scanning a QR. At around 30 payments a minute, speed wasn't the worry. Losing coins, or taking them twice, was.

That test ran against a throwaway copy of the database, never the live one. Its main check had two people pay the same QR at the same instant, twenty times over. The test failed if any of those twenty races ended with nobody paid or both paid. Afterwards a separate checker went through the coin records and confirmed ten rules held, such as every payment balancing to zero.

## What the rehearsal proved

The "250k+ requests in convention week with zero errors" on the [TCGKL case study](/work/tcgkl) comes from that 4 November run, two days before doors opened: 254,441 requests from up to 2,000 phones, none failed. Across 2026, TCGKL's events booked over 10,000 entry places and scanned over 6,000 QR passes at the door.

## What went wrong, and what I never tested

My first 1,000-phone runs came from my home connection, and one failed with 2.55% errors. The servers were fine. My home router can only hold about 550 connections open at once, so I was measuring my router. Next time the test runs from rented machines in the cloud from day one.

One run was thrown away because merging the fixes started an automatic update, which restarted every server halfway through the test. Automatic updates should have been switched off for test windows already.

Some things were never measured. I know ticket holds, gate scans and bids stayed correct under pressure, but not how fast they were with a crowd. I built a faster version of the auction page for the biggest estimate, then left it unused because the auction was already quick at 2,000 phones. The 3,000 and 5,000-phone steps, a sudden spike, and a long all-day run never happened.

## If you're expecting a crowd

- Ask your developer how many phones will have your site open at once, and how often each page refreshes. That is your real load, not the number of tickets sold.
- Ask which single page every visitor hits, and whether it can be served from a saved copy on the day.
- Check every "too many attempts" limit against venue Wi-Fi, where hundreds of people share one address. Ticket and sign-in pages matter most.
- Rehearse at least a few days before doors open, from proper test machines, with automatic updates switched off.

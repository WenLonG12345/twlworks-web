---
title: "A Certificate Number Is a Promise: Building Software for Card Grading"
date: "2026-12-01"
description: "What broke in two card grading shops' software, from WhatsApp messages about cards still overseas to a real certificate that looked fake, and how I fixed it."
tags: ["Card Grading", "Collectibles", "Operations", "Customer Trust"]
coverImage: "/images/notes/card-grading-station-verifiable-certificates.png"
---

A buyer at a card show scans the QR code on a graded Pokémon slab and decides whether to pay. That scan might happen three years after grading, long after anyone at the shop remembers the card. Whatever the page says has to be true, and the page has to exist. If it says "not found", the buyer walks away thinking the slab is fake.

I've built software on both sides of that slab. At MagGrading (MAG), a grading company in Malaysia, I worked on the staff app where certificates are issued. At AeroGrading, a walk-in counter that sends collectors' cards to PSA, CGC, Beckett and MAG, I worked on tracking each card and each parcel sent to a grader.

## One customer visit, many cards, many places

At AeroGrading a card is logged on an iPad at the counter, photographed, and packed into a parcel for one grader. It spends weeks or months overseas and comes back as a slab.

![The customer's view of one visit: each card has its own stage and certificate status (demo data)](../../src/assets/images/notes/card-grading-station-verifiable-certificates/customer-card-stages.webp)

The first system gave each visit one status. That broke as soon as a customer's cards split up, some going to PSA and others staying behind for restoration. The rewrite tracks every card on its own, and the visit is only as far along as its slowest card.

An early version also had no "graded" step. Marking a parcel as back jumped straight to "ready", and customers got a "ready to collect" WhatsApp message for cards that were still overseas.

## A double tap told customers their cards were ready

Staff said one press sometimes made cards "ready to collect". The card history showed why. On the iPad, each button is replaced in the same spot by the next step's button, so a quick double tap ran two steps. Two parcels went from "sent" to "ready" in four to five seconds.

![Every card keeps a history of who moved it, when and why (demo data)](../../src/assets/images/notes/card-grading-station-verifiable-certificates/card-history.webp)

An undo button was out, because a step can send a WhatsApp message or settle money, and you can't unsend either. Now every one-tap step asks first. It shows where the card is moving from and to, and whether the customer gets a message. The button stays disabled until the step is done. It costs staff one extra tap, and I'd keep it.

Cards also only move forward. If two staff press buttons on the same card at the same moment, it can't end up further back. Going back is a separate action for an admin, and it needs a written reason.

## Dozens of cards were marked back while PSA still had them

A records audit at the end of November found dozens of PSA cards marked as returned while PSA said it still had them. Now marking a card as arrived checks what the grader last reported for it, and refuses if the grader hasn't finished. Staff can override with a reason, which goes into the card's history. I kept the override because one grader's status updates were down at the time.

![A parcel of four cards at PSA, with a button to pull the grader's latest status (demo data)](../../src/assets/images/notes/card-grading-station-verifiable-certificates/batch-at-grader.webp)

## The certificate number is a public promise

A MAG certificate number is "MAG-" plus eight digits, issued in order and never reused. The slab carries the number and a QR code that opens the certificate page. Once it's laser-engraved, the number ends up in photos and eBay listings. The shop can't take it back.

![MAG's review queue: a second person approves the grade before a certificate number exists (demo card)](../../src/assets/images/notes/card-grading-station-verifiable-certificates/station-review.webp)

![MAG's public certificate check, which accepts the number with or without "MAG-"](../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

So a number is only issued after a second person has reviewed the grade, and every issue is logged. If a certificate has to be cancelled, say after a refund or a lost dispute, the record and number stay, and the public page says "CERTIFICATE VOIDED".

The bug was in what happened when a card went back for re-grading. The system quietly wiped its certificate number, and the public check only looked at current cards. A number still engraved on a real slab came back "not found". To a buyer, that reads as a fake.

The fix keeps a permanent list of every number that has been retired, with the reason. The public check falls back to that list and answers "voided", never "not found". Three numbers had already been lost this way, and I recovered all three from the log of issued numbers. Typing the number with or without "MAG-" finds the same card, and a re-graded card gets a fresh number when it's approved again.

## One typo spread to other orders

The grading station suggests card names, sets and numbers from earlier cards, to save typing. A typo on a card still being graded, or one later cancelled, got suggested on other orders and spread.

Now only finished, approved cards feed the suggestions. The order on the bench still sees its own drafts, marked "This order · not verified", so a ten-card order of the same printing isn't typed ten times.

## The app knew what staff clicked, not what actually happened

The same audit found orders past the grader's deadline, a pickup request nobody saw, slabs shipped back but never marked, and cards at a grader with no order number. The app recorded what staff pressed. Nothing compared that with what the grader, the bank or the shelf said.

A "Needs chasing" page now lists cards at a grader that need a person. Every night at 1am, ten checks run, and the shop gets an email only when a count is higher than the night before. The backlog was already known, and an alert that says the same thing every night gets ignored within a week.

## What I'd do differently

Wiping the number was the wrong default. Anything with an identifier that leaves the building should get a permanent record the day it's issued. The recovery only worked because issues and cancellations were logged from the start.

A re-graded card also nearly got a fresh number that the public page showed as VOIDED, because the old cancellation stuck to the card. Keeping one record per certificate, instead of per card, would have prevented both bugs.

## If you run a grading shop or anything with serial numbers

- Ask your developer what the public page shows for a number that was cancelled or reissued. The only acceptable answers are the card or "voided".
- For any step that messages a customer or moves money, make staff confirm it. Don't rely on undo.
- Compare your records against the outside world on a schedule: the grader's status, the bank, the shelf.
- Alert when a backlog grows, not every time it exists.

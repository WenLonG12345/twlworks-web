---
title: "Card Grading Software: From Intake to a Certificate Anyone Can Verify"
date: "2026-12-01"
description: "A card's trip through two grading systems as a forward-only state machine, and why a voided cert number must still resolve years later."
tags: ["PostgreSQL", "TypeScript", "State Machines", "System Design"]
coverImage: "/images/notes/card-grading-station-verifiable-certificates.png"
---

A buyer at a card show scans the QR code on a graded Pokémon slab and decides whether to pay. That scan might happen three years after grading, long after anyone remembers the card. Whatever the page says has to be true, and the page has to exist.

I've built software on both sides of that slab. At MagGrading (MAG), a grading company in Malaysia, I worked on the staff app where certificates are minted. At AeroGrading, a walk-in counter that sends collectors' cards to PSA, CGC, Beckett and MAG, I worked on per-card tracking and grader batches. Both use a forward-only state machine for the card, and MAG adds one hard rule: a cert number that has been minted never comes back as "not found".

![State machine of a MAG certificate: intake and grading, second-person review, cert assigned, encased slab; a voided or regressed card has its number copied to retired_certs by a trigger and can be reopened back to grading, and the public verify page answers OK for live certs and VOIDED for retired ones](../../src/assets/images/notes/card-grading-station-verifiable-certificates/cert-lifecycle.webp)

## Table of Contents

- [Two systems, one physical card](#two-systems-one-physical-card)
- [Stages only move forward](#stages-only-move-forward)
- [Confirming every move](#confirming-every-move)
- [A cert number is a public contract](#a-cert-number-is-a-public-contract)
- [Typeahead from verified cards only](#typeahead-from-verified-cards-only)
- [Nightly checks for stuck cards](#nightly-checks-for-stuck-cards)
- [Trade-offs and what I'd change](#trade-offs-and-what-id-change)

## Two systems, one physical card

At AeroGrading a card is logged on an iPad at the counter, photographed, and put in a batch, which is one parcel to one grader. It spends weeks or months overseas and comes back as a slab.

At MAG the card is the unit of work at the grading station: intake, grade entry, a second-person review, cert assignment, encasing, slab photos. A grader enters four whole-number subgrades (centering, corners, edges, surface) and the final grade is derived from them. A cert number only exists once the grade passes review. Where a site lets one operator approve their own grade, that approval is always audit-logged.

## Stages only move forward

AeroGrading's first system had one status per visit, which broke as soon as some cards went to PSA and others stayed for restoration. The rewrite gives every card its own stage, and the visit's status comes from the slowest card. An early version also had no `graded` step, so "mark back" jumped straight from `at_grader` to `ready` and sent a "ready to collect" WhatsApp message for cards still overseas.

The forward-only rule lives in the `WHERE` clause, and the history row is written from what actually moved:

```ts
const STAGE_ORDER: CardStage[] = [
  "received", "restoring", "pending_grade",
  "at_grader", "graded", "ready", "collected",
];

const moved = await db
  .update(submissionItems)
  .set({ stage: args.stage, stageChangedAt: new Date() })
  .where(and(
    inArray(submissionItems.id, args.itemIds),
    or(isNull(submissionItems.stage),
       inArray(submissionItems.stage, stagesBefore(args.stage))),
  ))
  .returning({ id: submissionItems.id, submissionId: submissionItems.submissionId });
// insert one history row per `moved` row, then recompute each submission's status
```

Two staff members can press buttons on the same card at once. With the condition in the `UPDATE`, Postgres decides, so a race can't move a card backward. Going backward is a separate, named action: an admin can undo a mistaken "Arrived" with a required reason.

## Confirming every move

Staff said one press sometimes made cards "ready to collect". The stage history showed why. Each move button on the iPad is replaced in place by the next stage's button, so a double tap ran two moves, and two batches went from sent to ready within four to five seconds.

An undo toast was out, because a move can send a WhatsApp message and settle money. So every one-tap move now goes through a `ConfirmMoveButton` that shows the from and to stages and whether the customer gets a message, and stays open with its button disabled until the move lands. It costs one extra tap, and I'd keep it.

A records audit at the end of November added one more guard. Dozens of PSA cards had been marked back while PSA said it still had them. "Arrived" now checks each card's last grader status and refuses if the grader hasn't finished, unless staff give a reason that goes into the stage history and audit log. I kept that override because one grader's sync was down at the time.

## A cert number is a public contract

A MAG cert number is `MAG-` plus eight digits, sequential and never reused. The slab carries the eight digits and a QR code that opens `/card/<cert>`. Once it's laser-engraved, the number ends up in photos and eBay listings.

The sequence call sits inside a guarded `UPDATE`, so a card that isn't approved or already has a number consumes no sequence value:

```sql
UPDATE cards
SET cert_number = next_cert_number(),  -- 'MAG-' || lpad(nextval(...), 8, '0')
    cert_status = 'issued', void_reason = NULL, voided_at = NULL
WHERE id = $1 AND status = 'approved'
  AND cert_number IS NULL AND removed_at IS NULL
RETURNING cert_number;
```

Every mint writes a `cert_assigned` audit row. Voiding, by an admin with a reason or automatically after a refund or lost dispute, keeps the row and the number, and the public page shows "CERTIFICATE VOIDED".

The bug was a trigger, `clear_cert_on_regression`, that nulls `cert_number` when a card moves back before `approved`. The verify lookup only searched `cards`, so an erased number came back "not found" while it was still on a slab. To a buyer that reads as a fake. The fix keeps the trigger and records what it erases:

```sql
IF OLD.cert_number IS NOT NULL
   AND NEW.cert_number IS NOT DISTINCT FROM OLD.cert_number
   AND NEW.status NOT IN ('approved', 'encased') THEN
  INSERT INTO retired_certs (cert_number, card_id, card_name, game_category, reason)
  VALUES (OLD.cert_number, OLD.id, OLD.card_name, OLD.game_category,
          CASE WHEN OLD.cert_status = 'voided' THEN OLD.void_reason
               ELSE 'regressed to ' || NEW.status END)
  ON CONFLICT (cert_number) DO NOTHING;
  NEW.cert_number := NULL;
END IF;
```

The same migration backfilled the three numbers already lost from the audit log. The lookup now falls back to `retired_certs` and returns `voided` for a retired number, never `not-found`. Input is normalized first, so `MAG-00098765` and the bare `00098765` find the same card. A reopen endpoint moves a voided card back to `pending_grade`, and it gets a fresh number at approval.

## Typeahead from verified cards only

The station suggests card names, sets and numbers from earlier cards, so a typo on an in-progress or later voided card spread to other orders. Now only verified cards feed the typeahead: status `approved` or `encased`, a cert number, not voided, not removed. That's one SQL fragment, and the population report uses the same four conditions. The order on the bench still sees its own drafts, tagged "This order · not verified", so a ten-card order of one printing isn't typed ten times.

## Nightly checks for stuck cards

The audit also found orders past the grader's deadline, a pickup request nobody saw, slabs shipped back but never marked, and cards at a grader with no order number. The app recorded what staff clicked, and nothing compared it with what the grader, the bank or the shelf said.

A Needs chasing page now lists cards at a grader that need a person. A GitHub Actions workflow runs ten checks at 01:00 Malaysia time and stores each run in `nightly_check_runs`. Any count higher than the previous run's goes to the shop by email and to Sentry. I alert on growth because the backlog was already counted, and the same alert every night gets ignored within a week.

## Trade-offs and what I'd change

Nulling the cert number was the wrong default. `retired_certs` patches it, but any identifier that leaves the building should get an append-only record the day it's minted. The backfill only worked because mints and voids were audited from the start.

One card row also holds several certificate lifetimes. Voiding leaves `cert_status = 'voided'` on the card, so without the reset in the mint `UPDATE` a re-graded card would get a fresh number that the verify page called VOIDED. A certificates table with one row per minted number would have prevented both bugs.

`next_cert_number()` and its sequence were applied straight to production for a while and never committed, so a rebuild from migrations would have broken cert assignment. A later migration re-declared them without resetting the sequence.

The chase rule is an estimate: send date plus turnaround in business days times 7/5, plus 14 days of shipping. A grader that's slow by its own standards shows as overdue, which is the point, but it's noisy.

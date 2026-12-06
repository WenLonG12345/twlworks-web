---
title: "Card Grading Software: From Intake to a Certificate Anyone Can Verify"
date: "2026-12-06"
description: "A card's trip through two grading systems as a forward-only state machine, and why a voided cert number must still resolve years later."
tags: ["PostgreSQL", "TypeScript", "State Machines", "System Design"]
coverImage: "/images/notes/card-grading-station-verifiable-certificates.png"
---

A buyer at a card show picks up a graded Pokémon card in a plastic slab, scans the QR code on the label, and decides whether to pay. That scan might happen three years after the card was graded, long after anyone at the grading company remembers it. Whatever the page says has to be true, and the page has to exist.

I've built software on both sides of that slab. At MagGrading (MAG), a grading company in Malaysia, I worked on the staff grading app where certificates are minted. At AeroGrading, a walk-in counter that sends collectors' cards to PSA, CGC, Beckett and MAG, I worked on per-card tracking and grader batches. This article covers the forward-only state machine both systems use for a card's journey, why every stage move is confirmed, why a voided MAG cert number still resolves, and how nightly checks find the cards nobody is watching.

## Table of Contents

- [Two systems, one physical card](#two-systems-one-physical-card)
- [Stages only move forward](#stages-only-move-forward)
- [Confirming every move](#confirming-every-move)
- [A cert number is a public contract](#a-cert-number-is-a-public-contract)
- [Typeahead from verified cards only](#typeahead-from-verified-cards-only)
- [Nightly checks for stuck cards](#nightly-checks-for-stuck-cards)
- [Trade-offs and what I'd change](#trade-offs-and-what-id-change)
- [If you're building something similar](#if-youre-building-something-similar)

## Two systems, one physical card

At AeroGrading a card walks in at the counter. Staff log it on an iPad, photograph the front, and it waits for a batch. A batch is one parcel to one grader. The card leaves the shop, spends weeks or months overseas, comes back as a slab, and goes home with the collector.

At MAG the same card is the unit of work at the grading station. The station flow is intake, grade entry, a second-person review, cert assignment, encasing, then slab photos. A grader enters four whole-number subgrades (centering, corners, edges, surface), and the final grade is derived from them. Nobody types the final grade by hand. A certificate number only exists once the grade passes that review, which is normally a second person and, where a site allows one operator to approve their own grade, always audit-logged.

Both systems track a physical object that can sit in one place for months while its owner asks where it is. The most useful thing the database can do is refuse to move that object somewhere it can't physically be.

## Stages only move forward

AeroGrading's first system tracked whole visits. A collector who brought ten cards had one status, which stopped working the moment some went to PSA and others stayed for restoration. The rewrite gives every card its own stage, and the visit's status is computed from the slowest card.

The stage list started without a `graded` step. "Mark back" jumped a card from `at_grader` to `ready` and sent the customer a "ready to collect" WhatsApp message. Staff had nowhere to record "PSA has finished, the slab is in the post", so pressing it early told people to collect a card that was still overseas. Adding `graded` between them fixed that.

Notice that the forward-only rule is enforced in the `WHERE` clause of the update, and that the history row is written from what actually moved:

```ts
// lib/card-stage.ts + services/card-stage.ts (simplified)
const STAGE_ORDER: CardStage[] = [
  "received", "restoring", "pending_grade",
  "at_grader", "graded", "ready", "collected",
];

// The stages a card may be moved to `to` from.
export function stagesBefore(to: CardStage): CardStage[] {
  if (to === "cancelled") return STAGE_ORDER.filter((s) => s !== "collected");
  return STAGE_ORDER.slice(0, Math.max(0, STAGE_ORDER.indexOf(to)));
}

export async function setCardStage(db: Db, args: MoveArgs) {
  const moved = await db
    .update(submissionItems)
    .set({ stage: args.stage, stageChangedAt: new Date() })
    .where(and(
      inArray(submissionItems.id, args.itemIds),
      or(isNull(submissionItems.stage),
         inArray(submissionItems.stage, stagesBefore(args.stage))),
    ))
    .returning({ id: submissionItems.id, submissionId: submissionItems.submissionId });

  await db.insert(submissionItemStageHistory).values(moved.map((m) => ({
    itemId: m.id, submissionId: m.submissionId, stage: args.stage,
    changedBy: args.by, note: args.note ?? null, source: args.source,
  })));
  // then recompute each submission's status from its slowest card
}
```

Two staff members can press buttons on the same card at the same moment. A check in application code reads, then writes, and someone else can move the card in between. With the condition in the `UPDATE`, Postgres decides, so a race can never move a card backward. Cards already at or past the target are left alone and get no history row.

Going backward takes a separate, named action. An admin can undo a mistaken "Arrived" (`ready` back to `at_grader`) with a required reason, only for a card that came back from a grader batch and hasn't been handed over.

## Confirming every move

Staff reported that one press sometimes made cards "ready to collect". The stage history explained it. On the iPad, each card's move button is replaced in place by the next stage's button once the move lands, so a double tap ran two moves. Two batches went from sent to ready four to five seconds after being marked sent. The server did exactly what it was asked.

The decision log lists the options I considered. An optimistic move with an undo toast was out, because a move can send a WhatsApp message and settle money, and an undo can't take either back. Ignoring taps for some milliseconds after a move depends on network timing and hides the problem. A server rule like "refuse Arrived seconds after Sent" would block a real counter hand-over that happens right after a parcel arrives.

So every one-tap move now goes through a `ConfirmMoveButton`. The dialog shows the from and to stages and whether the customer gets a WhatsApp message. It ignores taps outside it and stays open, button disabled, until the move succeeds, so the second tap of a double tap never reaches the page. Every move now costs one extra tap. I'd keep it. A move that messages a customer or settles money deserves one deliberate tap.

A related guard came out of a records audit at the end of November. Dozens of PSA cards had been marked back, and their owners messaged, while PSA's own status said it still had them. "Arrived" now reads each batched card's last grader status. If the grader hasn't finished, the server refuses and names the status, and staff can go ahead only by giving a reason, which lands in the stage history and the audit log. I kept an override because one grader's sync was down and many invoices from another weren't linked yet, so a hard block would have stopped real arrivals.

## A cert number is a public contract

At MAG a cert number is `MAG-` plus eight digits, sequential and never reused. The slab carries the bare eight digits and a QR code that opens `/card/<cert>` on the public site. Once that number is laser-engraved, it's out of my control. It ends up in photos and eBay listings.

Notice that the sequence call sits inside the guarded `UPDATE`, so it only fires for a card that passes every condition:

```sql
-- assignCertNumber, inside a transaction that has already locked
-- the submission and the card row (simplified)
UPDATE cards
SET cert_number = next_cert_number(),  -- 'MAG-' || lpad(nextval(...), 8, '0')
    cert_status = 'issued',
    void_reason = NULL,
    voided_at   = NULL
WHERE id = $1
  AND status = 'approved'
  AND cert_number IS NULL
  AND removed_at IS NULL
RETURNING cert_number;
```

Postgres evaluates `SET` per matched row, so a no-op (card not approved, or already certified) consumes no sequence value and leaves no gap. Before this runs, the transaction locks the submission and checks that payment isn't refunded or mid-refund, because grading happens days after payment. A card that already has a number gets it back unchanged. Every mint writes a `cert_assigned` row to the audit log.

Voiding a cert keeps the row and the number. `admin_void_cert` requires a reason, sets `cert_status = 'voided'`, and logs the old number. A refund or a lost payment dispute voids the certificate automatically. The public page then shows "CERTIFICATE VOIDED" with the card name, and the population report stops counting it.

The bug was elsewhere. A database trigger, `clear_cert_on_regression`, nulls `cert_number` whenever a card moves back before `approved`, so a stale number can't stay verifiable on a card that's being re-graded. The verify lookup only searched `cards`. Once the trigger erased a number, scanning it returned "not found", while the number might still be on a slab or a listing. To a buyer, "not found" on a real slab reads as a fake.

The fix keeps the trigger and adds a record of what it erased:

```sql
CREATE OR REPLACE FUNCTION clear_cert_on_regression() RETURNS trigger AS $$
BEGIN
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
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
```

The same migration backfilled the three numbers already lost, by reading every `cert_assigned` and `admin_void_cert` entry from the audit log and keeping those no card held any more. That only worked because cert assignment had been audited from the start.

The lookup falls back to the new table. Notice that a retired number returns the same `voided` result as a voided card, never `not-found`:

```ts
// lib/verify-certificate.ts (simplified)
const card = await db.query.cards.findFirst({
  where: and(eq(cards.certNumber, cert), inArray(cards.status, ["approved", "encased"])),
});

if (!card) {
  // A number erased by a regression may still be on a slab or listing.
  const retired = await db.query.retiredCerts.findFirst({
    where: eq(retiredCerts.certNumber, cert),
  });
  if (!retired) return { kind: "not-found" };
  return { kind: "voided", certificate: { voided: true, certNumber: retired.certNumber,
    cardName: retired.cardName ?? "Unknown Card" } };
}

if (card.certStatus === "voided" || card.removedAt !== null) {
  return { kind: "voided", certificate: { voided: true, certNumber: card.certNumber,
    cardName: card.cardName ?? "Unknown Card" } };
}
// ...otherwise load the approved grade and population and return { kind: "ok" }
```

The lookup returns a discriminated union, so the API route and the server-rendered cert page handle the same five outcomes. Input is normalized first, so `MAG-00098765` and the bare `00098765` from a slab find the same card.

Voiding also needed a way back for the card. A voided cert left its submission in a finished status the station refuses to open, so the card could never be re-graded. A reopen endpoint now moves the submission back to `in_grading` and regresses only the voided cards to `pending_grade`, keeping their scans. The trigger retires the dead number, and the re-graded card gets a fresh one at approval.

## Typeahead from verified cards only

At the station, staff type a card's name, set and number. A typeahead suggests matches from earlier cards. The problem was where those suggestions came from. A typo on an in-progress card, or on one later rejected or voided, spread to other orders through the typeahead.

The rule now lives in one SQL fragment. Notice that it's the same definition of "verified" the public side uses:

```ts
// lib/catalog/verified-cards.ts
export function verifiedCardSql(alias: string): SQL {
  const c = sql.raw(alias);
  return sql`(${c}.status IN ('approved', 'encased')
    AND ${c}.cert_number IS NOT NULL
    AND ${c}.cert_status IS DISTINCT FROM 'voided'
    AND ${c}.removed_at IS NULL)`;
}
```

Typed identity is a working draft until the card is graded and holds a live cert. Only verified rows feed the typeahead and the catalog's borrowed English names. The one exception is the order on the bench, which still sees its own unverified entries tagged "This order · not verified", so a ten-card order of the same printing isn't typed ten times. Those drafts never show on any other order. The population report's live-copy filter uses the same four conditions, so the station, the typeahead and the public counts agree on what counts as a real graded card.

## Nightly checks for stuck cards

The same records audit found the problems you'd expect in a shop that sends cards abroad for months: orders well past the grader's deadline, a pickup request nobody saw, slabs shipped back but never marked, and cards at a grader with no order number. The app recorded what staff clicked. Nothing compared that with what the grader, the bank or the shelf said.

Two pieces do that comparing now. A Needs chasing page lists cards at a grader that need a person, one row per grader order. The rule is a pure function, and the nightly job turns its output into counts:

```ts
// lib/chase.ts + services/nightly-checks.ts (simplified)
export function chaseReason(card: ChaseCard, now: Date): ChaseReason | null {
  if (card.stage !== "at_grader" && card.stage !== "graded") return null;
  if (card.rawStatus?.trim() && !graderStillWorking(card.provider, card.rawStatus))
    return "grader_done";            // grader finished, card not arrived
  if (card.stage !== "at_grader") return null;
  if (!card.externalOrderId?.trim()) return "no_order_number";
  const due = expectedBackBy(card);  // sent + turnaround × 7/5 + 14 days transit
  if (due && now > due) return "overdue";
  return null;
}

export function grownChecks(before: Partial<NightlyCounts> | null, after: NightlyCounts) {
  if (!before) return [];
  return (Object.keys(after) as NightlyCheckKey[])
    .filter((k) => before[k] !== undefined && after[k] > (before[k] ?? 0))
    .map((k) => ({ key: k, before: before[k] ?? 0, after: after[k] }));
}
```

A GitHub Actions workflow calls the check endpoint at 01:00 Malaysia time. It counts ten findings, from the three chase buckets to `collected` cards with no handover time. Each run is stored in a `nightly_check_runs` table, and any count higher than the previous run's goes to the shop by email and to Sentry as a warning. The page shows the last two runs side by side.

I chose to alert on growth. The audit had already counted the backlog, and an alert about the same backlog every night gets ignored within a week. A count that went up since yesterday is new information.

## Trade-offs and what I'd change

**Nulling the cert number was the wrong default.** The trigger stopped a stale number from staying verifiable by erasing the only link between the number and the card. `retired_certs` patches it, but I'd rather have built it with the first migration. Any identifier that leaves the building should get an append-only record the day it's minted.

**A reused card row carried old state.** Voiding leaves `cert_status = 'voided'` on the card, and a regression clears the number without touching that flag. Without the reset in the mint `UPDATE`, a re-graded card would be born holding a fresh number that the verify page reported as VOIDED. One card row now holds several certificate lifetimes. A separate certificates table, one row per minted number, would have made both bugs impossible.

**The sequence lived only in production for a while.** `next_cert_number()` and its sequence were applied directly to the production database and never committed, so a rebuild from migrations would have broken cert assignment. A later migration re-declared them without resetting the sequence.

**The chase rule is an estimate.** Expected return is send date plus the package's turnaround in business days times 7/5, plus 14 days of shipping, or 60 business days with no package. Only one grader sends a per-order deadline, and the sync doesn't store it yet. A grader that's slow by its own standards shows as overdue. That's the point of chasing, but it's noisy.

## If you're building something similar

- Put transition rules in the `UPDATE` (`WHERE stage IN (...)`), and write the history row from what the statement returned rather than from what you asked for.
- Make backward moves separate, named actions with their own permission and a required reason.
- Treat any identifier printed on a physical object as permanent: give it a lookup path that answers for every state it can be in, including revoked.
- Audit every mint and void from day one. The `retired_certs` backfill only worked because those audit rows existed.
- Store nightly counts and alert only when one grows, so each alert is about something new.

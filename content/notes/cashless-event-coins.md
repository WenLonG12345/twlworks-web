---
title: "Cashless Event Coins: Booth QRs, Rate Limits and First-Payment Locks"
date: "2026-11-14"
description: "How I built Kokoro Coins for TCGKL Convention 2026: a double-entry ledger, booth QR payments that post once, per-action rate limits and vendor locks."
tags: ["PostgreSQL", "TypeScript", "Payments", "System Design", "Load Testing"]
coverImage: "/images/notes/cashless-event-coins.png"
---

TCGKL Convention 2026 ran at KLCC from 6 to 8 November, and for those three days visitors could pay vendor booths with Kokoro Coins, an in-event currency. A member gets coins from a voucher code or a stamp rally, scans a booth QR and slides to pay. After the show, finance pays each vendor real money for the coins they collected, so every coin has to land exactly once, even when the hall Wi-Fi drops mid-payment or two people scan the same QR.

The member wallet on tcgkl.com, the vendor app on vendor.tcgkl.com and `/admin/coins` share one tRPC API and one Postgres database through Drizzle. A `coins` feature flag gated everything and doubled as the kill switch.

![Flowchart of a Kokoro Coins payment: a one-time charge QR and a static booth QR both lead into spend() inside one database transaction, while the loser of a QR race and a retried booth payment end up as harmless duplicates](../../src/assets/images/notes/cashless-event-coins/pay-flow.webp)

## A ledger, with the balance column as a cache

A single `balance` column can't explain itself when a vendor questions a payout. A pure ledger can, but every spend would have to sum a growing table and there is no single row to lock. I kept both. Every movement is one `coin_transactions` row plus ledger entries that sum to zero, and `coin_accounts.balance` caches the entry sum in the same database transaction. A `CHECK (balance >= 0)` on every account except the system `issuance` account backstops bugs, and entries are never updated or deleted.

Every write goes through one function that inserts the transaction first and treats a duplicate idempotency key as already done:

```ts
const [txn] = await tx
  .insert(coinTransactions)
  .values(values)
  .onConflictDoNothing({ target: coinTransactions.idempotencyKey })
  .returning();
if (!txn) {
  throw new TRPCError({ code: "CONFLICT", message: "This coin operation was already processed." });
}
```

Keys come from the thing being paid for, such as `spend:{chargeId}` or `voucher:{codeId}:{userId}`, so a retry of the same action produces the same key. Every spend starts with `SELECT ... FOR UPDATE` on the member's account row, which serialises a wallet, and takes the soonest-expiring coin lot first. A database test fires five concurrent 30-coin spends at a 90-coin wallet and asserts exactly three succeed. A daily reconcile cron checks that cached balances still match their entries and alerts Sentry if they don't.

## Two QR flows at a busy booth

For a one-time charge QR, the vendor keys an amount and the server creates a pending charge with a random token that lives two minutes. Only its SHA-256 hash is stored. The vendor's screen polls every 1.5 seconds and turns green only when the server says paid. The double-pay guard is the `WHERE` clause:

```ts
const [charge] = await tx
  .update(coinCharges)
  .set({ status: "paid", paidByUserId: ctx.user.id, receiptCode: newReceiptCode() })
  .where(and(
    eq(coinCharges.tokenHash, tokenHash),
    eq(coinCharges.status, "pending"),
    gt(coinCharges.expiresAt, sql`now()`),
  ))
  .returning();
if (!charge) throw new TRPCError({ code: "BAD_REQUEST", message: "Already paid, cancelled or expired." });
return spend(tx, { userId: ctx.user.id, vendorProfileId: charge.vendorProfileId,
                   amount: charge.amount, chargeId: charge.id, actorUserId: ctx.user.id });
```

Two members sliding on the same QR both run it, and only one gets a row back. If `spend()` then fails, say for lack of coins, the transaction rolls back and the charge returns to `pending`. Both screens show a 4-character receipt code with no `0/O` or `1/I/L`, because it gets read aloud across a table.

The static booth QR is an A4 poster with a fixed QR, and the member types the amount. There is no pending charge to flip, so the page mints a `paymentId` UUID, keeps it in sessionStorage until the outcome is known, and the server uses it as the charge's primary key. A double slide or a reload posts once and replays the receipt. A pre-event review found the first replay could return another vendor's receipt, so a replay must now match payer, booth and amount. The same review fixed the wording: the page says "nothing was taken" only on a 4xx, and "couldn't confirm" on a dropped connection or a 5xx, because on venue Wi-Fi the request may have committed.

## Rate limits sized to the input

Each coin mutation gets a per-actor fixed-window limit:

```ts
const COIN_LIMITS = {
  redeem:       { windowS: 60, max: 10 },
  pay:          { windowS: 60, max: 20 },
  createCharge: { windowS: 60, max: 60 }, // keyed per booth
} as const;
```

Charge and booth tokens are 18 random bytes, so the `pay` limit is there for runaway clients more than attackers. Voucher codes like `TCG-7QM2-9XK4` are short enough to type, which makes `redeem` the tight one. Limits are keyed by user or booth, never IP. The event-day load test a week later showed a per-IP limit of 60 sign-in codes a minute would cap a whole venue Wi-Fi at one sign-in a second. `checkRateLimit` uses Redis `INCR` and falls back to a Postgres counter, added after the 28 October review noted that a Redis outage would otherwise have taken coin payments down.

## Issuing coins without farming

Admins create voucher batches with coins per code, a redeem-by time and a per-member limit. Redeeming locks the code row, then the wallet, and `UNIQUE(code_id, user_id)` backs that up. Every issue also passes an event budget, one conditional `UPDATE ... WHERE issued + n <= cap`, so parallel redeems can't overshoot. Stamp rally codes issue coins only when the attendee finishes the rally. Rally booth QRs can leak as photos, and I accepted that because the payout can never exceed codes times coins per code.

## Locking a vendor after the first payment

On 4 November, two days out, the owner ruled that admins must not turn coins off for a vendor once a transaction may have happened. A server-side check joins roster rows to paid charges at that event, and `bulkSetCoins` refuses to switch off any vendor it finds, names them and changes nothing. Email changes and removals are refused for locked vendors too, since the roster email decides which login owns the booth.

An unpaid QR locks nothing, so setup mistakes stay fixable until someone pays. Admins can still stop a bad vendor by rejecting their registration, which kills charges and booth QRs at once, or flip the `coins` flag for everyone. Rejecting and paying both take a Postgres advisory lock on the vendor id first, so a payment that began before a rejection is refused.

## Load testing the pay path

The k6 script ran against a disposable database seeded with 1,600 members at 50 coins each and 10 vendors. It covered 20 races where two members pay the same QR at the same instant, one-time QR payments with 3× and 5× bursts, booth QR retries that must return the same receipt, and each vendor's Today screen polled from two devices. A read-only checker then ran ten invariants, including "no paid charge exists that k6 didn't see confirmed".

The recorded run on 28 October used Postgres 16 in Docker on my Mac: 623 payments plus 20 races, `pay` p95 of 85 ms, no 5xx, all ten invariants passing. That run checks correctness. It says little about latency on the production database.

## Running it on the day

The pilot was planned for 5 to 10 vendors. My commits during the show were admin tooling. The biggest was a Booth QRs tab on day 2, with a "Download all" that writes one A4 poster per PDF page for vendors who had never opened their booth QR. Coins expired at 11pm on the last day, the expiry sweep ran at 00:05 Malaysia time and the reconcile check at 00:30.

## Trade-offs and what I'd change

Every mint updates the same `issuance` row, so issues serialise. That's fine at event scale, but a giveaway to thousands at once would queue there, and sharding issuance per event is the fix.

The vendor lock has a gap. The roster check and the first payment don't share a lock, so a payment landing between them can slip past. The ledger stays correct and only the admin guard can be raced. Taking the vendor advisory lock in the roster mutations would close it.

The coin database tests aren't in CI, k6 has no redeem or refund scenarios, and the fraud flags I planned were never built. Two of the nine must-fix review items were the client claiming certainty it didn't have, so next time I'd write the "couldn't confirm" path before the happy path.

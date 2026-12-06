---
title: "Cashless Event Coins: Booth QRs, Rate Limits and First-Payment Locks"
date: "2026-12-06"
description: "How I built Kokoro Coins for TCGKL Convention 2026: a double-entry ledger, booth QR payments that post once, per-action rate limits and vendor locks."
tags: ["PostgreSQL", "TypeScript", "Payments", "System Design", "Load Testing"]
coverImage: "/images/notes/cashless-event-coins.png"
---

TCGKL Convention 2026 ran at KLCC from 6 to 8 November, and for those three days visitors could pay vendor booths with Kokoro Coins, an in-event currency. A member gets coins from a voucher code or by finishing a stamp rally, walks to a booth, scans a QR and slides to pay. After the show, finance pays each vendor real money for the coins they collected. So every coin has to land exactly once, even when the hall Wi-Fi drops mid-payment, two people scan the same QR, or someone sits at home guessing voucher codes.

This post walks through the ledger, the two QR payment flows, the rate limits, why a vendor's coin settings lock after their first payment, the k6 test of the pay path, and the days of the event.

All three surfaces share one tRPC API and one Postgres database through Drizzle: the member wallet on tcgkl.com, a separate vendor app on vendor.tcgkl.com, and `/admin/coins` for admins and finance. A `coins` feature flag gated everything and doubled as the event's kill switch.

## A ledger, with the balance column as a cache

A single `balance` column is easy to write and impossible to audit. When a vendor questions a payout, a number can't explain itself. A pure ledger explains everything, but every spend would have to sum a growing table, and there is no single row to lock.

I kept both. Every movement is one `coin_transactions` row plus ledger entries that sum to zero. `coin_accounts.balance` caches the entry sum and is updated in the same database transaction. Notice the two constraints doing most of the work, the `CHECK` on balance and the unique idempotency key.

```sql
CREATE TABLE coin_accounts (
  id      uuid PRIMARY KEY,
  kind    text NOT NULL,            -- member | vendor | issuance | expiry
  balance integer NOT NULL DEFAULT 0,
  CHECK (kind = 'issuance' OR balance >= 0)
);

CREATE TABLE coin_transactions (
  id              uuid PRIMARY KEY,
  kind            text NOT NULL,    -- issue | spend | refund | expire | adjust
  idempotency_key text NOT NULL UNIQUE,
  charge_id       uuid
);

CREATE TABLE coin_ledger_entries (
  transaction_id uuid NOT NULL REFERENCES coin_transactions(id),
  account_id     uuid NOT NULL REFERENCES coin_accounts(id),
  grant_id       uuid,              -- which expiry lot it touched
  amount         integer NOT NULL CHECK (amount <> 0)
);
```

Minting comes out of a system `issuance` account, the only account allowed below zero, so its balance is the negative of every coin minted and not taken back. Expired coins move to an `expiry` account. Entries are never updated or deleted; a correction is a new transaction.

Every write goes through one function, which inserts the transaction first and treats a duplicate key as already done.

```ts
async function post(tx: Tx, values: TxnValues, build: (txnId: string) => Promise<Entry[]>) {
  const [txn] = await tx
    .insert(coinTransactions)
    .values(values)
    .onConflictDoNothing({ target: coinTransactions.idempotencyKey })
    .returning();
  if (!txn) {
    throw new TRPCError({ code: "CONFLICT", message: "This coin operation was already processed." });
  }

  const entries = await build(txn.id);
  const total = entries.reduce((sum, e) => sum + e.amount, 0);
  if (total !== 0) throw new Error(`unbalanced coin transaction ${txn.id}`);

  await tx.insert(coinLedgerEntries).values(entries.map((e) => ({ ...e, transactionId: txn.id })));
  for (const e of entries) {
    await tx
      .update(coinAccounts)
      .set({ balance: sql`${coinAccounts.balance} + ${e.amount}` })
      .where(eq(coinAccounts.id, e.accountId));
  }
  return txn;
}
```

Keys come from the thing being paid for, such as `spend:{chargeId}` or `voucher:{codeId}:{userId}`, so a retry of the same action produces the same key and can't post twice.

Every spend starts with `SELECT ... FOR UPDATE` on the member's account row. That one lock serialises a wallet, and the `CHECK (balance >= 0)` backstops any bug. Coins sit in lots (`coin_grants`) with an expiry and an optional start time, since convention coins were only usable from 6 to 8 November, and a spend takes the soonest-expiring lot first. One lock order applies on every path (member, lots, vendor, budget, system accounts), so a spend and a refund on the same pair can't deadlock.

The database test fires five concurrent 30-coin spends at a 90-coin wallet and asserts exactly three succeed. A daily reconcile cron checks that transactions balance, that cached balances match their entries and lots, and that no expired lot was left unswept, and alerts Sentry otherwise.

## Two QR flows at a busy booth

**One-time charge QR.** The vendor keys an amount and the server creates a pending `coin_charges` row with a random token that lives two minutes; only its SHA-256 hash is stored. The member scans and slides to pay, while the vendor's screen polls every 1.5 seconds and turns green only when the server says paid. In the pay handler, look at the `WHERE` clause on the update.

```ts
pay: protectedProcedure.mutation(async ({ ctx, input }) => {
  await limitCoins(ctx.db, "pay", ctx.user.id);
  const tokenHash = hashChargeToken(input.token);
  return ctx.db.transaction(async (tx) => {
    // Only one caller can move a charge out of `pending`.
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

    // The QR may predate a rejection; throwing here undoes the flip above.
    if (!(await coinVendorEvent(tx, charge.vendorProfileId))) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "This vendor can't take Kokoro Coins right now." });
    }
    return spend(tx, { userId: ctx.user.id, vendorProfileId: charge.vendorProfileId,
                       amount: charge.amount, chargeId: charge.id, actorUserId: ctx.user.id });
  });
}),
```

The conditional update is the double-pay guard. Two members sliding on the same QR at once both run it, and only one gets a row back. If the spend then fails, say for lack of coins, the transaction rolls back and the charge returns to `pending`.

Both screens show a 4-character receipt code from an alphabet with no `0/O` or `1/I/L`, because it gets read aloud across a table. Only the payer sees it; anyone else holding the QR could show it to a busy vendor as fake proof.

**Static booth QR.** Each vendor can print an A4 poster with a fixed QR, and the member types the amount. With no pending charge to flip, idempotency has to come from the client.

```ts
// paymentId is a UUID the page keeps in sessionStorage until the outcome is known.
const prior = await tx.query.coinCharges.findFirst({ where: eq(coinCharges.id, input.paymentId) });
if (prior) return replayReceipt(prior); // must match payer, vendor and amount, else CONFLICT

const [charge] = await tx
  .insert(coinCharges)
  .values({ id: input.paymentId, vendorProfileId: vendor.id, amount: input.amount,
            status: "paid", paidByUserId: ctx.user.id, receiptCode: newReceiptCode() })
  .onConflictDoNothing({ target: coinCharges.id })
  .returning();
if (!charge) return replayReceipt(await tx.query.coinCharges.findFirst({ where: eq(coinCharges.id, input.paymentId) }));

return spend(tx, { userId: ctx.user.id, vendorProfileId: vendor.id,
                   amount: input.amount, chargeId: charge.id, actorUserId: ctx.user.id });
```

The client's `paymentId` becomes the charge's primary key, so a double slide or a reload posts once. A pre-event review found the first replay could return another vendor's receipt, so a replay must now match payer, booth and amount. The same review fixed the client wording. The page says "nothing was taken" only on a 4xx; a dropped connection or a 5xx says "couldn't confirm", because on venue Wi-Fi the request may have committed.

## Rate limits sized to the input

Each coin mutation gets a per-actor fixed-window limit, and the numbers differ on purpose.

```ts
// Generous for real use; `redeem` is the tight one because it is the only guessable input.
const COIN_LIMITS = {
  redeem:       { windowS: 60, max: 10 },
  pay:          { windowS: 60, max: 20 },
  createCharge: { windowS: 60, max: 60 }, // keyed per booth
} as const;

async function limitCoins(db: DB, action: keyof typeof COIN_LIMITS, actorId: string) {
  const { windowS, max } = COIN_LIMITS[action];
  const r = await checkRateLimit(db, `coins:${action}:${actorId}`, windowS, max);
  if (!r.allowed) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many tries. Wait a minute and try again." });
  }
}
```

Charge and booth tokens are 18 random bytes, so the `pay` limit guards against runaway clients more than attackers. Voucher codes look like `TCG-7QM2-9XK4`, short enough to type, which makes `redeem` the one worth guarding. Limits are keyed by user or booth, never IP. A week later the event-day load test showed a per-IP limit of 60 sign-in codes a minute would cap a whole venue Wi-Fi at one sign-in a second, and we raised it.

`checkRateLimit` uses Redis `INCR` and falls back to a Postgres counter. The fallback came from the 28 October review, which noted that a Redis outage would otherwise have taken coin payments down. The same review caught the database counter moving its window start on every hit, so a steady caller over the cap was never let back in.

## Issuing coins without farming

Coins enter wallets two ways, both through the voucher path. Admins create **voucher batches** with coins per code, a redeem-by time and a per-member limit. Redeeming locks the code row, then the wallet, then counts that member's redemptions, so one member can't redeem twice in parallel. `UNIQUE(code_id, user_id)` backs it up.

Every issue also passes an **event budget**, one conditional `UPDATE ... WHERE issued + n <= cap`, so parallel redeems can't overshoot. A new batch is refused if its codes plus other open batches' unredeemed codes exceed what's left.

**Stamp rally codes** were the farming risk. A partner hands out one unique code per attendee, who enters it on the rally page; coins are issued only when they finish the rally, and `/coins` refuses these codes. Rally booth QRs can leak as photos. We accepted that, because the payout can never exceed codes times coins per code, and the ledger key stops a double payout if completion fires twice.

## Locking a vendor after the first payment

Vendors are seeded onto an event roster by email, with a `coins_enabled` switch per row. On 4 November, two days out, the owner ruled that admins must not turn coins off once a transaction may have happened. The decision log records a confirmation dialog first, described as "a UI warning, not a lock", then a server-side check that superseded it the same day. The check joins roster rows to paid charges at that event.

```ts
/** Roster rows whose vendor has been paid in coins at that event. */
export function coinsLockedRows(db: DB | Tx, where: SQL) {
  return db
    .selectDistinct({ id: eventVendors.id, businessName: eventVendors.businessName })
    .from(eventVendors)
    .innerJoin(coinCharges, and(
      eq(coinCharges.vendorProfileId, eventVendors.vendorProfileId),
      eq(coinCharges.eventId, eventVendors.eventId),
      eq(coinCharges.status, "paid"),
    ))
    .where(where);
}

// In bulkSetCoins, after locking the roster rows:
const blocked = await coinsLockedRows(tx, where);
if (!input.coinsEnabled && blocked.length) {
  throw new TRPCError({ code: "CONFLICT",
    message: `Coins must stay on for ${blocked.map((r) => r.businessName).join(", ")}. Nothing was changed.` });
}
```

For a locked vendor, the router also refuses an email change or removal, since the roster email decides which login owns the booth and either change ends coins for them. An import that would turn off any locked vendor is refused whole.

An unpaid QR locks nothing, so setup mistakes stay fixable until someone pays. A full refund doesn't lift the lock. Admins can still stop a bad vendor mid-event by rejecting their registration, which kills charges and booth QRs at once, or flip the `coins` flag for everyone. The lock only removes the casual off-switch. A teammate's follow-up closed a related race. Rejecting and paying a vendor both take a Postgres advisory lock on the vendor id first, so a payment that began before a rejection is refused.

## Load testing the pay path

The k6 script runs against a local API and a disposable database branch seeded with 1,600 members at 50 coins each and 10 vendors. The scenarios follow what a booth does.

- 20 races, where two members pay the same QR at the same instant and exactly one may win
- one-time QR payments at 30 a minute, with a 3× burst for a queue after an announcement and a 5× stress burst, where every 25th charge costs more than the wallet holds
- booth QR payments, every 10th one retried with the same `paymentId`, which must return the same receipt
- each vendor's Today screen polled every 4 seconds from two devices, a phone and a tablet

Thresholds were p95 under 1 second on the pay path, under 1% 5xx, and exactly 20 race winners. A read-only checker then runs ten invariants, including "no paid charge exists that k6 didn't see confirmed", which catches a pay that timed out on the client but committed on the server.

The recorded run on 28 October used Postgres 16 in Docker on my Mac and pushed 623 payments plus 20 races, with `pay` p95 of 85 ms, no 5xx, all ten invariants passing. That run checks correctness; it says little about latency on the production database. The 4 November event-day suite lists coin payments as not run, because beta had no booth package.

## Running it on the day

The pilot was planned for 5 to 10 vendors.

The coin commits during the show were admin tooling. On day 1 I linked rally voucher batches to the rally's claims list, since finance had no route to who claimed what. On day 2 admins needed posters for vendors who had never opened their booth QR and so had no token. I added a Booth QRs tab with create-if-missing and a "Download all" that writes one A4 poster per PDF page. It never creates tokens in bulk, and only vendors can replace their own QR, so printed posters keep working. On day 3 the admin page shrank to four tabs, with an overview of where issued coins are now.

Coins expired at 11pm on the last day, after the hall closed. The expiry sweep runs at 00:05 Malaysia time and the reconcile check at 00:30.

## Trade-offs and what I'd change

**One issuance row.** Every mint updates the same `issuance` row, so issues serialise. The code comment calls that fine at event scale; a giveaway to thousands at once would queue there, and sharding issuance per event is the fix.

**The lock has a gap.** The roster check and the first payment don't share a lock, so a payment landing between them can slip past, as the decision log admits. The ledger stays correct; only the admin guard can be raced. Taking the vendor advisory lock in the roster mutations would close it.

**Booth tokens are stored raw** so vendors can re-download their poster. A leaked one only lets someone pay that vendor, so I accepted it.

**Test gaps.** The coin database tests run with one command on a throwaway Postgres but aren't in CI. Concurrent redeem through the router and a spend racing an expiry are still untested, and k6 has no redeem or refund scenarios. Fraud flags, like large spends from one member at one booth within minutes, were planned and never built.

**Unknown outcomes first.** Two of the nine must-fix review items were the client claiming certainty it didn't have. I'd now write the "couldn't confirm" path and its replay rules before the happy path.

## If you're building something similar

- Keep a cached balance for locking and speed, but make the ledger the source of truth, and run a nightly check that the two still agree.
- Derive idempotency keys from the business object (`spend:{chargeId}`), and for client-initiated payments let the client mint the id and use it as the primary key.
- Use a conditional `UPDATE ... WHERE status = 'pending'` as the double-spend guard, and keep the money movement in the same transaction so a failure rolls the flip back.
- Rate-limit per user or per booth, not per IP, at any venue with shared Wi-Fi. Set the tightest limit on whatever input is guessable.
- Once money has moved, enforce "don't change this" on the server and leave a deliberate stop button (reject the vendor, flip the flag) for real emergencies.

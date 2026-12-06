---
title: "A Commission Engine Checked Against 25 Golden Examples"
date: "2026-12-06"
description: "How I built an ERP commission engine as a pure function, with snapshotted runs that rate edits can't touch and 25 worked examples as the spec."
tags: ["TypeScript", "PostgreSQL", "Testing", "Architecture"]
coverImage: "/images/notes/commission-engine-golden-examples.png"
---

An agent closes a property sale and the agency fee comes in. That fee now pays the seller, at a rate set by their level, and several generations of uplines above them. Next year finance edits the rates. If the system recalculates last year's sale with this year's rates, a payout that already went out stops matching the record, and nobody can say which number is true.

I designed against that failure when I built the commission engine for Regal Global's ERP. This article covers the engine as a pure function, the snapshot each calculation saves, why a correction is always a new row, the 25 golden examples that serve as the spec, and the rule that two people handle every payout.

Every rate and amount below is illustrative, not Regal's.

## The engine is a pure function

The module plan I wrote before any engine code put one principle first: `calculate(input) -> lines`, with no database access inside, so it can be tested exhaustively. It also reads no clock and uses no floats.

Notice that the input carries the whole ladder and the upline chain, already resolved:

```ts
// Money is integer sen. Rates are thousandths of a percent: 12.5% is 12_500.
type CommissionInput = {
  dealType: "project" | "subsale" | "rental";
  grossSen: number;
  sstSen: number;
  externalsSen: number; // co-agency fees, taken off before the split
  ladder: Ladder; // the team's ladder version, copied in whole
  seller: { agentId: string; lifetimeSen: number; levelPct?: number };
  // Earning uplines, nearest first. The caller has already skipped
  // resigned, inactive and expired-licence uplines.
  uplines: { agentId: string; lifetimeSen: number; levelPct?: number }[];
};

type CommissionLine = {
  agentId: string;
  kind: "seller" | "tier" | "gap";
  tier: number | null; // 1 is the seller's direct upline
  basisSen: number;
  ratePct: number;
  amountSen: number;
};
```

The real type also handles partner deals and a recruiter fee. The shape exists so that every fact with a date in it is settled before the engine runs: the seller's team on the booking date, the ladder version in force that day, and which uplines were still active and licensed. A separate module, `server/commission.ts`, reads those from the database and hands the engine plain values, so the engine never needs to know what "today" is.

The percentage helper multiplies in `BigInt`, because sen times a rate can pass `Number.MAX_SAFE_INTEGER` even when both fit on their own.

In the core loop, watch where the gap flag is set:

```ts
export function calculate(input: CommissionInput): CommissionResult {
  const { ladder } = input;
  const distributable = input.grossSen - input.sstSen - input.externalsSen;
  if (distributable <= 0) throw new CommissionError("NO_COMMISSION");

  const s = input.seller;
  const sellerPct = levelTotal(ladder, payLevelIndex(ladder, s.lifetimeSen, s.levelPct));
  const senior = isSenior(ladder, sellerPct);
  const rates = senior ? ladder.generations.senior : ladder.generations.standard;
  const ceiling = senior ? ladder.gapCeiling.senior : ladder.gapCeiling.standard;

  const lines = [line(s.agentId, "seller", sellerPct)];
  let paidPct = sellerPct;
  let gapPaid = false;
  for (let t = 0; t < Math.min(rates.length, input.uplines.length); t++) {
    const u = input.uplines[t];
    lines.push(line(u.agentId, "tier", rates[t], t + 1));
    paidPct += rates[t];
    if (gapPaid) continue;
    const uplinePct = levelTotal(ladder, payLevelIndex(ladder, u.lifetimeSen, u.levelPct));
    if (uplinePct > sellerPct) {
      gapPaid = true; // only the first higher upline earns a gap
      const gap = Math.min(uplinePct, ceiling) - sellerPct;
      if (gap > 0) lines.push(line(u.agentId, "gap", gap, t + 1));
      paidPct += Math.max(gap, 0);
    }
  }
  if (paidPct > ladder.capPct) throw new CommissionError("CAP_EXCEEDED");
  return finish(distributable, lines); // the company keeps the remainder
}
```

Each upline earns a generational override at a rate that depends on the seller's level. The first upline ranked above the seller can also earn the gap between the two levels, up to a ceiling. The client picked that rule from three options I wrote out. The cap is also checked in the ladder editor, which works out the worst case a ladder could pay and refuses to save one that could break its own cap.

The `line` helper rounds each amount down to the sen, and the company keeps the fractions. My first version rounded half-up. An independent review of the money path found that half-up could push a deal a sen or two over the cap, so I switched to rounding down, and a test now runs every deal from 1 to 500 sen to check it.

## Saving the run, inputs included

A calculation is stored as a run. Notice that it keeps the input next to the result:

```sql
CREATE TABLE erp_commission_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id           uuid NOT NULL REFERENCES erp_sales(id) ON DELETE RESTRICT,
  version           integer NOT NULL,
  status            varchar(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'superseded', 'reversed')),
  input             jsonb NOT NULL,       -- the full engine input
  input_hash        varchar(64) NOT NULL, -- sha256 of that input
  ladder_version_id uuid REFERENCES erp_ladder_versions(id),
  distributable     numeric(14, 2) NOT NULL,
  company_amount    numeric(14, 2) NOT NULL,
  ended_at          timestamp,
  end_reason        text,
  UNIQUE (sale_id, version)
);

-- At most one active run per sale.
CREATE UNIQUE INDEX erp_commission_runs_one_active
  ON erp_commission_runs (sale_id) WHERE status = 'active';
```

The `input` column is the snapshot. It holds the rates, the ladder and the upline chain exactly as they were when finance pressed Confirm. Because the engine is pure, `calculate(run.input)` must give back the same lines forever, and a property test runs 200 random inputs twice each to check that the output doesn't drift.

Ladder versions carry an `effective_from` date. Saving refuses past dates and refuses to overwrite a version a confirmed run already used, which would leave `ladder_version_id` pointing at rules the run never saw.

Finance sees a preview first, and the preview returns the hash of its input. Confirm has to match it:

```ts
confirm: manage
  .input(z.object({ saleId: z.uuid(), hash: z.string().length(64) }))
  .handler(({ input, context }) =>
    db.transaction(async (tx) => {
      const sale = await lockSale(tx, input.saleId, context);
      const p = await prepare(tx, sale); // rebuild the input, run calculate()
      if (p.hash !== input.hash)
        refuse("CHANGED", "The sale or its ladder changed since the preview. Preview again.");
      if (await claimedOnSale(tx, sale.id))
        refuse("CLAIMED", "Commission on this sale has been requested. ...");
      const current = await activeRun(tx, sale.id);
      if (current)
        await tx.update(erpCommissionRuns)
          .set({ status: "superseded", endedAt: new Date(), endReason: "Recalculated" })
          .where(eq(erpCommissionRuns.id, current.id));
      const [run] = await tx.insert(erpCommissionRuns).values({
        saleId: sale.id,
        version: await nextRunVersion(tx, sale.id),
        input: p.input,
        inputHash: p.hash,
        ladderVersionId: p.ladder.versionId,
        // distributable, companyAmount, calculatedBy ...
      }).returning({ id: erpCommissionRuns.id });
      await tx.insert(erpCommissionLines).values(
        p.result.lines.map((l) => ({ runId: run.id, saleId: sale.id, ...l /* as numeric */ })),
      );
    }),
  ),
```

Confirm rebuilds the input under the sale's row lock. If the sale or the ladder changed after the preview, the hashes differ and the user previews again, so the lines saved are the lines they looked at. Once an agent has requested payment on the sale, recalculation is refused.

## Corrections are new rows

One of the ERP's architecture decisions says commission lines are never edited or deleted, and a correction is a reversal plus a new entry.

Recalculating marks the old run `superseded` and inserts the next version. Voiding a converted sale marks its run `reversed` with a reason. Its lines stay put, and since lifetime totals and payout balances only count `active` runs, they stop counting. I skipped negative mirror lines because the client confirmed commission is paid only after a deal is confirmed, with no clawback. A sale with money claimed against it can't be voided until those requests are returned.

Manual corrections go in a separate table of signed adjustments. A deduction is a negative amount, a database check forbids zero, and every row needs a reason. Adjusting takes its own `payouts.adjust` permission. Nobody can adjust their own commission, and a deduction can't take an agent below what they've already requested. An agent is owed their lines on the active run plus their adjustments.

## Golden examples as the spec

The engine had a spec before it had code. I wrote the rules up from the client's marketing plan deck, sent 42 numbered questions over two rounds, and recorded each answer under its question. One asked whether a deal that crosses a level step pays at the old level or the new one. The client didn't follow my first wording, so I rewrote it as a worked example in ringgit and got a one-line answer.

Those answers became 25 golden examples in `fixtures/golden.ts`. Each one has a title, the rule or question it comes from, an input, and the exact lines and company share expected. Here is the shape, with an illustrative ladder:

```ts
// Illustrative ladder and amounts, not Regal's.
{
  id: "G01",
  title: "Seller on the bottom step, two uplines",
  source: "Worked example from the client",
  input: deal({ grossSen: rm(10_000), uplines: up(0, 0) }),
  expected: {
    lines: [["S", "seller", null, 4500], ["U1", "tier", 1, 400], ["U2", "tier", 2, 200]],
    companyRm: 4900,
  },
},

// engine.test.ts
for (const g of GOLDEN)
  test(`${g.id} ${g.title}`, () => {
    const r = calculate(g.input);
    expect(r.lines.map((l) => [l.agentId, l.kind, l.tier, l.amountSen])).toEqual(
      g.expected.lines.map(([a, k, t, amount]) => [a, k, t, sen(amount)]),
    );
    expect(r.companySen).toBe(sen(g.expected.companyRm));
    // Every sen is accounted for.
    const paid = r.lines.reduce((s, l) => s + l.amountSen, 0);
    expect(paid + r.companySen).toBe(r.distributableSen);
  });
```

Expected amounts are in ringgit, the way finance writes them. Each `source` points back to a rule or a numbered answer, so finance can read the sentence an example came from. Examples that should fail carry an error code instead, like a ladder that would pay over the cap expecting `CAP_EXCEEDED`.

Others cover a resigned upline, a deal exactly on a level step, rounding on an awkward amount and a team's own ladder. A property test adds 2,000 random deals and checks that none pays over the cap and every sen is accounted for. The engine test file runs 37 tests and about 9,900 assertions in roughly 120 ms.

Only two of the 25 carry amounts the client gave me. I worked the other 23 by hand from the agreed rules, and the file header says so in capitals. Finance sign-off on all 25 is still an open item on the project checklist and a release blocker.

## Two people per payout

Commission requests open only after Regal has been paid in full for the sale. Finance checks each request and puts it on a payment voucher. Then a different person completes the voucher. The database enforces that with a check constraint, `completed_by IS NULL OR completed_by <> created_by`, and the endpoint refuses earlier with a clearer message:

```ts
const [v] = await tx.select().from(erpPaymentVouchers)
  .where(eq(erpPaymentVouchers.id, input.id)).for("update");
if (found(v).status !== "pending")
  refuse("NOT_PENDING", "Only a pending voucher can be completed.");
if (v.createdBy === context.user.id)
  refuse("MAKER_CHECKER", "Someone other than its creator must complete a voucher.");
// Nor the payee: nobody marks their own payment as made.
const me = await callerAgent(tx, context.user.id);
if (me && me.id === v.agentId)
  refuse("OWN_PAYMENT", "You can't complete a voucher that pays you.");
```

The constraint is the backstop for code paths I haven't written yet. The payee check came from the same review that caught the rounding bug: a finance user who is also an agent could otherwise complete a voucher paying themselves.

## What I'd do differently

The golden examples only tested what I thought to put in them. Later on the day the engine merged, I found it read an agent's level only from lifetime commission, so an agent whose level was set at activation or by a promotion got paid at the bottom step. Every golden example derived the level from lifetime commission, so all 25 passed. The fix (commit `6238df5`) pays the higher of the lifetime step and the level recorded on the booking date. I would now write one golden example for every field the engine reads, including the optional ones.

Drafting 23 of the 25 expected amounts myself is a weakness. They are only as right as my reading of the rules, and finance hasn't checked them yet. Next time I'd ask the client to work a few hard cases independently first, so we compare two answers instead of one person approving the other's.

The first `resolveLadder` read the seller's current team. On 2026-11-19 I changed it to read the team on the deal's booking date from a dated membership history, and backfilled existing memberships with an early start date. Any rule that asks which group a person is in needs a date from day one.

Reversal is unfinished at the payout end. Commission runs reverse cleanly, but there is still no way to reverse a completed voucher, because finance hasn't agreed the rules for it.

## If you're building something similar

- Resolve every date-dependent fact (team, rate version, active uplines) before calling the engine, and pass them in as plain values.
- Store the full input on each run with a hash, and make confirm compare the hash it previewed against the one it's about to save.
- Use integer minor units and round each line down. Give the remainder to one named party and assert that the lines plus the remainder equal the total.
- Put a source reference on every golden example, and get the client to work some of the hard cases themselves.
- Enforce the two-person rule in a database constraint as well as in the endpoint.

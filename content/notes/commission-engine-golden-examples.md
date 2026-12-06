---
title: "A Commission Engine Checked Against 25 Golden Examples"
date: "2026-11-20"
description: "How I built an ERP commission engine as a pure function, with snapshotted runs that rate edits can't touch and 25 worked examples as the spec."
tags: ["TypeScript", "PostgreSQL", "Testing", "Architecture"]
coverImage: "/images/notes/commission-engine-golden-examples.png"
---

An agent closes a property sale and the agency fee comes in. That fee pays the seller, at a rate set by their level, and several generations of uplines above them. Next year finance edits the rates. If the system recalculates last year's sale with this year's rates, a payout that already went out stops matching the record, and nobody can say which number is true.

I designed against that failure when I built the commission engine for Regal Global's ERP. Every rate and amount below is illustrative, not Regal's.

![Flow from a booked sale to the pure calculate function, checked against 25 golden examples, then a hash-checked confirm that saves a commission run, and a voucher a second person completes](../../src/assets/images/notes/commission-engine-golden-examples/commission-flow.webp)

## The engine is a pure function

The module plan put one principle first: `calculate(input) -> lines`, with no database access, no clock and no floats, so it can be tested exhaustively. Money is integer sen, and rates are thousandths of a percent, so 12.5% is `12_500`.

Every fact with a date in it is settled before the engine runs: the seller's team on the booking date, the ladder version in force that day, and which uplines were still active and licensed. `server/commission.ts` reads those from the database and hands the engine plain values.

The core loop:

```ts
const distributable = input.grossSen - input.sstSen - input.externalsSen;
// ... seller line at sellerPct, rates and gap ceiling picked by seller level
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
```

Each upline earns a generational override at a rate that depends on the seller's level. The first upline ranked above the seller can also earn the gap between the two levels, up to a ceiling. The ladder editor refuses to save a ladder whose worst case could break its own cap.

The `line` helper rounds each amount down to the sen, and the company keeps the fractions. My first version rounded half-up, until an independent review found it could push a deal a sen or two over the cap.

## Saving the run, inputs included

A calculation is stored as a run, and the run keeps its input next to the result:

```sql
CREATE TABLE erp_commission_runs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id     uuid NOT NULL REFERENCES erp_sales(id) ON DELETE RESTRICT,
  version     integer NOT NULL,
  status      varchar(20) NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'superseded', 'reversed')),
  input       jsonb NOT NULL,       -- the full engine input
  input_hash  varchar(64) NOT NULL, -- sha256 of that input
  -- ladder_version_id, distributable, company_amount, ended_at ...
  UNIQUE (sale_id, version)
);

-- At most one active run per sale.
CREATE UNIQUE INDEX erp_commission_runs_one_active
  ON erp_commission_runs (sale_id) WHERE status = 'active';
```

The `input` column is the snapshot: the rates, the ladder and the upline chain exactly as they were when finance pressed Confirm. Because the engine is pure, `calculate(run.input)` gives back the same lines forever.

Finance sees a preview first, and the preview returns the hash of its input. Confirm rebuilds the input under the sale's row lock and refuses if the hash differs, so the lines saved are the lines finance looked at.

## Corrections are new rows

Commission lines are never edited or deleted. Recalculating marks the old run `superseded` and inserts the next version. Voiding a sale marks its run `reversed` with a reason. Lifetime totals and payout balances only count `active` runs, so the old lines stay put and stop counting. There is no clawback, so I skipped negative mirror lines.

Manual corrections go in a separate table of signed adjustments, each with a reason, and nobody can adjust their own commission.

## Golden examples as the spec

The engine had a spec before it had code. I wrote the rules up from the client's marketing plan deck and sent 42 numbered questions over two rounds. When the client didn't follow a question, I rewrote it as a worked example in ringgit and got a one-line answer.

Those answers became 25 golden examples in `fixtures/golden.ts`. Each has a title, the rule or question it comes from, an input, and the exact lines and company share expected:

```ts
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
// engine.test.ts also checks that every sen is accounted for
expect(paid + r.companySen).toBe(r.distributableSen);
```

Amounts are in ringgit, the way finance writes them. Examples that should fail carry an error code such as `CAP_EXCEEDED`. A property test adds 2,000 random deals, and the engine test file runs 37 tests in roughly 120 ms.

Only two of the 25 carry amounts the client gave me. I worked the other 23 by hand from the agreed rules, and finance sign-off on all 25 is still a release blocker.

## Two people per payout

Commission requests open only after Regal has been paid in full for the sale. Finance puts each request on a payment voucher, and a different person completes it. A check constraint, `completed_by IS NULL OR completed_by <> created_by`, backs up the endpoint. The endpoint also refuses when the person completing the voucher is the agent it pays.

## What I'd do differently

The golden examples only tested what I thought to put in them. On the day the engine merged, I found it read an agent's level only from lifetime commission, so an agent whose level was set at activation or by a promotion got paid at the bottom step. All 25 examples derived the level from lifetime commission, so all 25 passed. The fix (commit `6238df5`) pays the higher of the two. Now I'd write one golden example for every field the engine reads, optional ones included.

Next time I'd also ask the client to work a few hard cases on their own first, so we compare two answers instead of one person approving the other's.

The first `resolveLadder` read the seller's current team. I changed it to read the team on the booking date. Any rule that asks which group a person is in needs a date from day one.

There is still no way to reverse a completed voucher, because finance hasn't agreed the rules for it.

## If you're building something similar

- Resolve every date-dependent fact before calling the engine, and pass it in as a plain value.
- Use integer minor units, round each line down, and assert that the lines plus the remainder equal the total.
- Enforce the two-person rule in a database constraint as well as in the endpoint.

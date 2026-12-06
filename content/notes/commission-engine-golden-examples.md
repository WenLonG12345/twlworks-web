---
title: "Commission That Never Rewrites a Past Payout"
date: "2026-11-20"
description: "How I built the commission calculator in a property agency's ERP so last year's payouts stay true when rates change, checked against 25 worked examples."
tags: ["ERP", "Commission", "Property", "Finance"]
coverImage: "/images/notes/commission-engine-golden-examples.png"
---

An agent closes a property sale and the agency fee comes in. Part of it goes to the agent, at a rate set by their level, and part goes to several generations of uplines above them. Next year finance changes the rates. If the system works out last year's sale again with this year's rates, a payout that already went out no longer matches the record, and nobody can say which number is right.

I built the commission calculator in Regal Global's ERP to stop that happening. Every rate and amount below is illustrative, not Regal's.

## Every payout keeps a copy of the rules it was paid under

The calculator works like a sealed box. It takes a sale and the rules, and gives back who gets what. It never looks anything up on its own, so the same sale and the same rules always give the same answer. Money is counted in whole sen, so decimals can't cause rounding surprises.

![The sales list in Regal's ERP](../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

Anything that changes over time is settled before the box runs: which team the agent was in on the booking date, which rate table was in force that day, and which uplines were still active and licensed.

When finance presses Confirm, the system saves the result together with a full copy of those inputs. A rate change next year edits the rate table, not the saved copy, so last year's payout can be worked out again at any time and comes to the same ringgit. The rate editor also refuses to save a table that could ever pay out more than the cap.

## Finance approves exactly what gets saved

Finance sees a preview before confirming. If anything changed between the preview and the click, say someone edited a rate in another tab, the system sees that the inputs no longer match and refuses. The amounts saved are the amounts finance looked at.

## Mistakes are fixed by adding, never by editing

Commission lines are never edited or deleted. Recalculating a sale keeps the old result, marks it replaced, and saves a new version. Voiding a sale marks its result reversed, with a reason. Totals count only the current version, so the history stays visible and simply stops counting.

Manual corrections go into a separate list of adjustments, each with a reason, and nobody can adjust their own commission.

## 25 worked examples were the contract

The calculator had a spec before it had code. I wrote the rules up from the client's marketing plan deck and sent 42 numbered questions over two rounds. When a question didn't land, I rewrote it as a worked example in ringgit, and the client could answer it in one line.

Those answers became 25 golden examples. Each is a sale with the exact amount every person should get. The first one, on an RM 10,000 fee:

| | Gets |
|---|---|
| Seller, bottom level | RM 4,500 |
| First upline | RM 400 |
| Second upline | RM 200 |
| Company keeps | RM 4,900 |

Every change is checked against all 25 before it ships, along with 2,000 random sales that must each add up to the last sen. The whole check takes about a tenth of a second.

The rounding rule came out of this too. My first version rounded half-up, and an independent review found that could push a sale a sen or two over the cap. Now each amount rounds down and the company keeps the fractions.

Only two of the 25 carry amounts the client gave me. I worked the other 23 by hand from the agreed rules, and the feature doesn't go live until finance signs off all 25.

## The bug all 25 examples missed

On the day the calculator merged, I found it read an agent's level only from their lifetime commission. An agent whose level was set when they joined, or raised by a promotion, got paid at the bottom rate. All 25 examples worked the level out from lifetime commission, so all 25 passed.

The fix pays the higher of the two. The lesson is about the examples: there should be one for every piece of information the calculator reads, including the optional ones. Next time I'd also ask the client to work a few hard cases on their own first, so we compare two independent answers instead of one person approving the other's.

A smaller one from the same week: the first version looked up the agent's current team, not their team on the booking date. Any rule that asks "which group is this person in?" needs a date from day one.

## Two people for every payout

Commission can be requested only after Regal has been paid in full for the sale. Finance puts each request on a payment voucher, and a different person completes it. The database itself refuses a voucher completed by the person who created it, and the system refuses when the person completing it is the agent being paid.

![The Payouts screen: commission is requested once Regal has been paid, finance checks it, and someone else completes the voucher](../../src/assets/images/notes/commission-engine-golden-examples/payouts.webp)

There is still no way to reverse a completed voucher, because finance hasn't agreed the rules for it yet.

## If commission runs your business

- Ask your developer whether last year's payouts would come out the same after you change this year's rates. If the answer is "we recalculate", they won't.
- Before anyone builds, write down 20 or so real sales with the exact amount each person should get. That list is the spec, and it settles arguments later.
- Put the awkward cases in that list: a promotion, an agent who left, a sale that hits the cap.
- Make paying commission a two-person job that the system enforces, not one that relies on habit.

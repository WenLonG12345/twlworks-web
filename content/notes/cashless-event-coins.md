---
title: "Cashless Coins at a Card Convention: Every Payment Counted Once"
date: "2026-11-14"
description: "How Kokoro Coins let visitors pay booths at TCGKL Convention 2026 without a coin lost or counted twice, even when the hall Wi-Fi dropped mid-payment."
tags: ["Events", "Payments", "Cashless", "Vendors"]
coverImage: "/images/notes/cashless-event-coins.png"
---

TCGKL Convention 2026 ran at KLCC from 6 to 8 November, and visitors could pay vendor booths with Kokoro Coins, a currency that only works at the event. A member gets coins from a voucher code or the stamp rally, scans a booth's QR code and slides to pay.

After the show, finance pays each vendor real money for the coins they collected, so every coin has to land exactly once. A coin counted twice is money paid out for nothing. A coin lost is a vendor who says they were short-changed, and nobody can prove otherwise. Both get likelier when the hall Wi-Fi drops mid-payment or two people scan the same QR at once.

## Every coin movement is written down and never erased

Each payment and top-up is recorded like a line in a receipt book: never edited, never torn out, and no wallet can go below zero. A check every night confirms the balances still match the lines, and alerts me if they don't.

A wallet handles one payment at a time. In testing, five people tried to spend 30 coins each from the same 90-coin wallet at the same moment, and exactly three went through. One switch controlled the whole feature, so the organiser could turn coins off for everyone at once.

## Two people, one QR, one payment

At a busy booth, the vendor keys in an amount and shows a QR that lasts two minutes. Their screen turns green only when the system confirms the payment, not when the member's phone says so.

![A test booth's vendor screen: coins collected today and each payment with its receipt code (payer names blurred)](../../src/assets/images/notes/cashless-event-coins/vendor-today.webp)

Sometimes two members slide on the same QR. Only one can claim it, and the other is told it's already paid. If the winner doesn't have enough coins, nothing moves and the QR is free again.

Both phones then show a 4-character receipt code. It leaves out 0 and O, and 1, I and L, because the code gets read aloud across a table in a noisy hall.

## A paper poster that can't charge twice

Each booth also had an A4 poster with a fixed QR code, where the member types the amount on their own phone. Here a double slide or a page reload could easily send the same payment twice. So the phone gives each payment its own reference number and holds on to it until it knows the outcome. If the payment arrives again, the system shows the original receipt instead of charging again.

A review before the event found a hole: a repeated payment could show another vendor's receipt. Now a repeat must match the same payer, booth and amount.

The same review fixed the wording. The page says "nothing was taken" only when the system clearly refused the payment. When the connection drops or the server fails, it says "couldn't confirm", because on venue Wi-Fi the payment may well have gone through.

## Free coins can't be farmed

Admins create batches of voucher codes, each worth a set number of coins, with a redeem-by time and a limit per member. Every coin issued also counts against a budget for the event, and the system won't go over it even when hundreds of people redeem at once.

![The stamp rally page with 984 prizes claimed](../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

Stamp rally codes give coins only when an attendee finishes the rally. Photos of the rally QRs could get passed around, and I accepted that, because the payout can never exceed the number of codes times the coins per code.

Limits on how often someone can try codes or payments count per person, not per internet connection. A whole hall shares one venue Wi-Fi, and a per-connection limit would have let only one person in the hall sign in each second.

## Once a vendor has been paid, they can't be switched off

On 4 November, two days before doors opened, the owner made a rule: once a vendor may have taken a coin payment, admins must not turn coins off for them. The system now refuses, names those vendors and changes nothing. Their login email is locked too, since it decides who owns the booth.

A QR nobody has paid locks nothing, so setup mistakes stay fixable until the first real payment. A bad vendor can still be stopped by rejecting their registration, which kills their QR codes at once.

## A rehearsal with 1,600 fake members

Before the event I rehearsed on a throwaway copy of the system: 1,600 fake members with 50 coins each and 10 vendors. It staged 20 races where two members pay the same QR at the same instant, sudden bursts of payments, and repeated poster payments that must return the same receipt.

Afterwards a separate check confirmed ten rules in the records, such as "no booth has a paid charge the test never saw confirmed". The run on 28 October handled 623 payments and the 20 races with no errors and all ten rules holding. It ran on my laptop, so it proves the money adds up, not how fast the live system is.

## On the day

The pilot was planned for 5 to 10 vendors, and my changes during the show were tools for the organiser's staff. The biggest came on day 2: a "Download all" button that prints one A4 booth poster per page, for vendors who had never opened their booth QR. Coins expired at 11pm on the last day.

## What I'd still fix

The vendor rule has a gap. The "has this vendor been paid?" check and the first payment don't wait for each other, so a payment landing in between can slip past. The coins stay correct, and only the admin guard can be beaten.

The money tests don't run automatically on every change yet, the rehearsal never covered vouchers or refunds, and the fraud warnings I planned were never built. Two of the nine must-fix items from the review were the app sounding more certain than it was, so next time I'd write the "couldn't confirm" screen before the happy path.

## If you're running cashless payments at an event

- Ask what the customer's phone says when the Wi-Fi drops mid-payment. "Couldn't confirm" is honest. "Nothing was taken" may not be true.
- Rehearse two people paying the same QR at the same instant, and check only one pays.
- Set a total budget for free coins before you hand out any codes.
- Decide early who may switch a vendor off, and block it once money has moved.

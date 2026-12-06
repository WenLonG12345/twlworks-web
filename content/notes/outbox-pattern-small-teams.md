---
title: "The Customer Paid. Where's the Confirmation Email?"
date: "2026-10-16"
description: "How I made sure paid customers always get their email or WhatsApp message, and why a duplicate is fine for a receipt but not for your sales report."
tags: ["Payments", "Email", "WhatsApp", "Reliability"]
coverImage: "/images/notes/outbox-pattern-small-teams.png"
---

A customer pays online. Your system marks the order paid, then asks the email service to send the confirmation. The email service is slow that minute and gives up. The customer has paid and hears nothing, and nothing in your system remembers that an email was owed. Do it in the other order and it gets worse: the email goes out, the order fails to save, and the customer holds a confirmation for an order that doesn't exist.

I hit this twice this year. Once at MagGrading, a Malaysian card grading service, for customer emails and the purchase figures sent to Google Analytics. Once on an AI WhatsApp sales assistant for a car dealership, where the message lands on a buyer's phone. Both ended up with the same fix. Where they differ is what happens when a send goes wrong.

## Write the promise down in the same place as the payment

Saving an order and sending an email can't happen as one step, and whichever comes second can fail after the first has happened. So when the order is saved, the system also writes a note in the same database, in the same save: "this customer is owed a confirmation email". Engineers call this an outbox. It works like a to-do list kept in the same book as the sales. A separate sender works through the list later.

If the order fails to save, the note disappears with it, so no email goes out for an order that doesn't exist. If the email service is down, the note is still there on the next round. A comment in MagGrading's payment code puts it well: the reminder is written "in the same transaction as the confirmation so a reminder obligation is exactly as durable as the payment record it belongs to."

Stripe sometimes reports the same payment twice, so each order can owe each kind of message only once. The second report adds nothing to the list.

Analytics gets one exception: if the Google Analytics record can't be built, that is logged and skipped. A paid order must never be undone because of a report.

## A receipt sent twice is fine. Revenue counted twice isn't

The sender runs every 30 minutes and sends up to 25 emails each round, which clears our busiest hour so far in one go. Between rounds the database can switch off, which keeps the hosting bill down. A failed email is retried with growing gaps, and after 10 failures it is marked failed.

Email can occasionally go out twice: if the sender crashes right after a send, before ticking it off, the customer gets two copies. For a receipt, that's acceptable.

For Google Analytics it wasn't. Google has no way to spot a purchase reported twice. My first version retried unclear sends the way email did, and Google Analytics ended up counting 24 purchases for 22 sales, overstating revenue by 4.4%. Now, when the sender can't tell whether a purchase was recorded, it marks it for a person to check and doesn't send it again. I'd rather lose a rare data point than inflate the revenue report.

## WhatsApp is stricter again

A duplicate message on a buyer's phone looks far worse than a duplicate email, and WhatsApp has its own rules. A buyer who replies STOP gets one confirmation and nothing else. Free text is only allowed within 24 hours of the buyer's last message. Template messages the assistant starts on its own are capped at 40 per outlet per day.

So every message the assistant sends goes through one gate that checks those rules and adds it to the list once. However many times the buyer messages, or the system retries, the buyer gets one greeting. The STOP check runs again right before sending, because a buyer can reply STOP after a message is queued.

When WhatsApp's response is unclear, for example the request timed out and may have arrived, the message is never sent again. WhatsApp reports later whether it was delivered, read or failed, and that settles it.

## What went wrong along the way

- Old shipment reminders were being marked with a status the database didn't accept. Every attempt failed, so the same reminder retried every round, forever.
- When app notifications were added, the database wasn't told about the new message type. Because the "message owed" note is saved together with the work itself, the receive, ship and collect screens all failed until that was fixed.
- When scheduled sends were added, every existing message had no send time. A careless check would have treated those as "not yet due" and quietly stopped all customer email.

The tests on fake data passed through all of these, because fake data has none of the real database's rules. A run against a throwaway copy of the real database caught them.

One trade-off remains: with a 30-minute round, a MagGrading email can wait up to half an hour. That's fine for receipts.

## If your system sends emails or WhatsApp messages

- Ask your developer what happens when a customer pays and the email service is down for ten minutes. "It's lost" is the wrong answer.
- Ask whether a payment reported twice can send two confirmations, or count two sales.
- Decide per channel what to do when you can't tell whether a message went out: resending a receipt is fine, resending a sales figure or a WhatsApp message on a guess isn't.
- Make sure it has been tested against a copy of the real database, not only fake data.

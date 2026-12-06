---
title: "The Outbox Pattern for Small Teams: Emails, GA4 and WhatsApp"
date: "2026-10-16"
description: "How I queue emails, GA4 purchase events and WhatsApp sends as outbox rows in the same Postgres transaction, then drain them with SKIP LOCKED workers."
tags: ["Postgres", "TypeScript", "Outbox Pattern", "Reliability", "WhatsApp"]
coverImage: "/images/notes/outbox-pattern-small-teams.png"
---

A Stripe webhook marks an order paid, commits, and then calls the email provider. The provider times out. The customer has paid and never hears from you, and nothing in your database remembers that an email was owed. Do it the other way round and it gets worse: the email goes out, the transaction rolls back, and the customer has a confirmation for an order that doesn't exist.

I hit this twice this year. Once on MagGrading, a Malaysian card grading service, for customer emails and server-side GA4 purchase events. Once on an AI WhatsApp sales assistant for a car dealership, where the side effect is a message on a buyer's phone. Both ended up with an outbox table in Postgres. Where they differ is what happens when a send goes wrong.

![Outbox architecture: the business write and the outbox row commit in one Postgres transaction, then a MagGrading dispatcher and a dealership jobs worker drain the rows to AutoSend, GA4 and Meta, each with its own retry rule](../../src/assets/images/notes/outbox-pattern-small-teams/outbox-architecture.webp)

## Table of Contents

- [Why the side effect goes in a row](#why-the-side-effect-goes-in-a-row)
- [Enqueue inside the business transaction](#enqueue-inside-the-business-transaction)
- [The dispatcher](#the-dispatcher)
- [When a duplicate is worse than a miss](#when-a-duplicate-is-worse-than-a-miss)
- [What bit me](#what-bit-me)
- [If you are adding an outbox this week](#if-you-are-adding-an-outbox-this-week)

## Why the side effect goes in a row

A database transaction and an HTTP call to AutoSend or Meta can't commit together. Whichever runs second can fail after the first has already happened. The outbox pattern stops trying to make them atomic. Inside the business transaction you write a row that says "this email is owed", and a separate worker turns owed rows into API calls later.

If the transaction rolls back, the row rolls back with it, so there's no phantom email. If the provider is down, the row is still there on the next run. A comment in MagGrading's Stripe webhook says it well: the reminder is written "in the same transaction as the confirmation so a reminder obligation is exactly as durable as the payment record it belongs to."

## Enqueue inside the business transaction

This is the intake desk receiving a customer's cards. The email is the last write before the transaction closes.

```ts
await db.transaction(async (tx) => {
  await tx.update(submissions)
    .set({ status: "received", receivedBy: staffId })
    .where(and(eq(submissions.id, id), eq(submissions.status, fromStatus)));
  await tx.insert(auditLog).values({ entityType: "submission", entityId: id, action: "intake_received" });

  // inserts a message_outbox row with ON CONFLICT DO NOTHING
  await queueSubmissionReceivedNotification(tx, id);
});
```

The helper takes `tx`, never the global `db`, so you can't queue a customer email outside a transaction without going out of your way. The outbox table has a unique key on `(related_submission_id, message_type)`. Stripe redelivers webhooks, and the second delivery hits the conflict and queues nothing. That's idempotency for the queue, which is a weaker promise than exactly-once delivery.

GA4 is the one place the rule bends. Its payload builder can throw (say, when a price change makes the item total disagree with the charged total), and analytics must never roll back a paid order, so the error is caught and logged. That only works because it throws before any SQL runs. Once a statement fails inside a Postgres transaction, the whole transaction is aborted, and catching the JavaScript error doesn't bring it back.

## The dispatcher

A scheduled task hits an internal route every 30 minutes. Each iteration claims one row in its own short transaction:

```sql
SELECT id, recipient, subject, body, metadata, attempt_count
FROM message_outbox
WHERE channel = 'email'
  AND ((status = 'pending'
        AND (attempt_count = 0
             OR updated_at < now() - (interval '1 minute' * least(attempt_count, 30))))
    OR (status = 'sending' AND updated_at < now() - interval '10 minutes'))
  AND approval_status IN ('auto', 'approved')
  AND (scheduled_for IS NULL OR scheduled_for <= now())
ORDER BY created_at
LIMIT 1
FOR UPDATE SKIP LOCKED;
```

`SKIP LOCKED` stops two overlapping ticks from grabbing the same row. The dispatcher marks the row `sending`, bumps `attempt_count` and commits. Only then does it call the provider, so no lock is held during a slow HTTP request. `sending` plus `updated_at` works as a 10-minute lease: if the process dies mid-send, the row comes back.

The same query does the backoff: one minute after the first failure, two after the second, capped at 30. A row is dead-lettered as `failed` after 10 attempts or on a 4xx from AutoSend (except 408 and 429, which keep retrying). Each tick sends at most 25 emails inside a 50-second budget. The 30-minute schedule lets the Neon database scale to zero between runs, and 25 per tick clears our busiest hour so far in one go.

## When a duplicate is worse than a miss

Email is at-least-once. If AutoSend accepted a message and the process crashed before writing `sent`, the lease expires and the customer may get two copies. That's acceptable for a receipt.

It isn't acceptable for GA4. The Measurement Protocol has no idempotency key and doesn't dedupe on `transaction_id`. The GA4 loop first re-sent stale `sending` rows like email did, and production ended up with 24 purchase events for 22 transactions, overstating revenue by 4.4%. Now a stale GA4 row is marked `failed` with `delivery_status_unknown` and left for a human. I'd rather lose a rare event than inflate the revenue report.

The WhatsApp assistant is stricter again. A buyer who replies STOP gets one confirmation and nothing else. Free text is only allowed within 24 hours of the buyer's last message, templates are capped at 40 per outlet per day, and a duplicate message on someone's phone looks far worse than a duplicate email. So every outgoing message goes through one `send()` function, which never calls Meta. It locks the thread row, checks those rules, and writes an outbox row with a unique key, like `greet:${threadId}` for the greeting. However many times the buyer messages or the job retries, there is one greeting.

A generic `jobs` table drains the outbox with the same `SKIP LOCKED` claim and a 60-second lease. The worker runs the STOP check again right before the HTTP call, then sorts Meta's response three ways:

```ts
if (code === "ECONNREFUSED") return { retry: true };            // never left the machine
if (timedOut) return { uncertain: true };                        // may have reached Meta
if (res.ok && json?.messages?.[0]?.id) return { ok: true };
if (res.status === 429 || res.status >= 500) return { retry: true };
return { retry: false };                                         // refused for good
```

Uncertain rows are never retried. Each send carries its outbox id in `biz_opaque_callback_data`, so Meta's status webhook settles them later (sent, delivered, read or failed). One more guard: only the outbox module may import the Cloud API client, and a small import-check script enforces it.

## What bit me

- Stale shipment reminders were marked `status = 'skipped'`, which the table's CHECK constraint doesn't allow. The UPDATE threw, the claim rolled back, and the reminder retried every tick forever. When mobile push shipped, `push` was missing from the channel constraint, and because the outbox insert rides inside the business transaction, receive, ship and collect all returned 500 until the constraint was fixed.
- When `scheduled_for` was added, every existing row had NULL there. A bare `scheduled_for <= now()` would have matched nothing and quietly stopped all customer email.
- Unit tests passed on both of those because a mocked database has no CHECK constraints and no NULL semantics. A run against a throwaway Neon branch caught them.
- MagGrading has near-identical loops for email, GA4 and push. The dealership project is cleaner: the jobs table owns claiming, leases and backoff, and each sink only decides what success, retry and uncertain mean. I'd build MagGrading that way next time.

A 30-minute tick means a MagGrading email can wait up to half an hour. That's fine for receipts. If it stops being fine, LISTEN/NOTIFY is the next step.

## If you are adding an outbox this week

- Make the enqueue helper take the transaction handle, so the types push callers into the right shape.
- Give every row a natural idempotency key with a unique constraint, and insert with `ON CONFLICT DO NOTHING`.
- Commit `sending` before the HTTP call, and decide per sink what a stale `sending` row means: resend it for email, quarantine it for GA4 or WhatsApp.
- Sort provider errors into retry, permanent and unknown, and only let retries back into the queue.
- Run the dispatcher against a real Postgres before you ship.

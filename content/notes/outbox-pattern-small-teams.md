---
title: "The Outbox Pattern for Small Teams: Emails, GA4 and WhatsApp"
date: "2026-12-06"
description: "How I queue emails, GA4 purchase events and WhatsApp sends as outbox rows in the same Postgres transaction, then drain them with SKIP LOCKED workers."
tags: ["Postgres", "TypeScript", "Outbox Pattern", "Reliability", "WhatsApp"]
coverImage: "/images/notes/outbox-pattern-small-teams.png"
---

A Stripe webhook marks an order paid, commits, and then calls the email provider. The provider times out. The customer has paid and never hears from you, and nothing in your database remembers that an email was owed. Flip the order and it gets worse: the email goes out, then the transaction rolls back, and the customer has a confirmation for an order that does not exist.

I have hit this shape twice this year, once on MagGrading, a Malaysian card grading service, for customer emails and server-side GA4 purchase events, and once on an AI WhatsApp sales assistant for a car dealership, where the side effect is a message landing on a buyer's phone. Both ended up with the same answer, an outbox table in Postgres, with different rules about what happens when a send goes wrong. This post walks through the schema, the enqueue, the claim query, retries and dead letters, and where the two systems had to differ.

## Table of Contents

- [Why the side effect goes in a row](#why-the-side-effect-goes-in-a-row)
- [The MagGrading outbox tables](#the-maggrading-outbox-tables)
- [Enqueue inside the business transaction](#enqueue-inside-the-business-transaction)
- [The dispatcher tick](#the-dispatcher-tick)
- [Retries, backoff and dead letters](#retries-backoff-and-dead-letters)
- [GA4 needs at-most-once](#ga4-needs-at-most-once)
- [The same pattern behind a WhatsApp send gate](#the-same-pattern-behind-a-whatsapp-send-gate)
- [Trade-offs and what I would change](#trade-offs-and-what-i-would-change)
- [If you are adding an outbox this week](#if-you-are-adding-an-outbox-this-week)

## Why the side effect goes in a row

A database transaction and an HTTP call to AutoSend or Meta cannot commit together. Whichever you do second can fail after the first has already happened. The outbox pattern stops trying to make them atomic. Inside the business transaction you write a row that says "this email is owed", and a separate worker turns owed rows into API calls later.

That changes what a failure means. If the transaction rolls back, the row rolls back with it, so no phantom email. If the provider is down, the row is still there on the next run. A comment in MagGrading's Stripe webhook puts it better than I can: the reminder is written "in the same transaction as the confirmation so a reminder obligation is exactly as durable as the payment record it belongs to."

## The MagGrading outbox tables

MagGrading has two outbox tables because it has two kinds of sink. Watch the unique constraint on `message_outbox` and the separate status set on `ga4_purchase_events`.

```ts
export const messageOutbox = pgTable("message_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  messageType: text("message_type"),
  channel: text("channel").notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  approvalStatus: text("approval_status").notNull().default("manual_review"),
  attemptCount: integer("attempt_count").notNull().default(0),
  lastError: text("last_error"),
  relatedSubmissionId: uuid("related_submission_id"),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  metadata: jsonb("metadata"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("message_outbox_submission_type_key").on(t.relatedSubmissionId, t.messageType),
  check("message_outbox_channel_check",
    sql`${t.channel} IN ('email', 'whatsapp', 'sms', 'instagram', 'content_draft', 'push')`),
]);

export const ga4PurchaseEvents = pgTable("ga4_purchase_events", {
  submissionId: uuid("submission_id").notNull(),
  transactionId: text("transaction_id").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("pending"), // pending | sending | sent | failed
  attemptCount: integer("attempt_count").notNull().default(0),
  // ...unique on submission_id and on transaction_id
});
```

The `(related_submission_id, message_type)` key is the dedupe. Stripe redelivers webhooks, and an `ON CONFLICT DO NOTHING` against that key means a second delivery cannot queue a second receipt. The ops doc is careful to call this queue idempotency, which is a weaker promise than exactly-once delivery. `approval_status` defaults to `manual_review`, so staff-written emails sit in a review queue until approved, while lifecycle emails from code are inserted as `auto`. `scheduled_for` lets a row be queued now and sent later, which the shipment reminders depend on.

## Enqueue inside the business transaction

Here is the intake desk receiving a customer's cards. The email is the last write before the transaction closes.

```ts
const result = await db.transaction(async (tx) => {
  const updated = await tx
    .update(submissions)
    .set({ status: "received", receivedBy: staffId, updatedAt: now })
    .where(and(eq(submissions.id, id), eq(submissions.status, fromStatus)))
    .returning({ id: submissions.id });
  if (updated.length !== 1) throw new Error("Submission state changed during receive");

  await tx.insert(auditLog).values({
    entityType: "submission", entityId: id,
    action: "intake_received", actorId: staffId,
  });

  // Inserts a message_outbox row (and a push twin) with ON CONFLICT DO NOTHING.
  await queueSubmissionReceivedNotification(tx, id);
  return { kind: "received", id };
});
```

The helper takes `tx`, never the global `db`. That signature is the whole rule: a caller cannot queue a customer email outside a transaction without going out of their way.

GA4 is the one place the rule bends. The purchase event is queued from the same Stripe fulfillment transaction, but the payload builder can throw (for example when a price change makes the item total disagree with the charged total). That code catches the error and logs it, because analytics must never roll back a paid order. The comment notes the throw happens before any SQL runs. That detail matters in Postgres: once a statement fails inside a transaction, the transaction is aborted, and catching the JavaScript error does not bring it back.

## The dispatcher tick

A scheduled task POSTs to an internal route with a bearer secret. Each iteration claims one row in its own short transaction.

```sql
SELECT id, recipient, subject, body, metadata, attempt_count
FROM message_outbox
WHERE channel = 'email'
  AND (
    (status = 'pending'
      AND (attempt_count = 0
           OR updated_at < now() - (interval '1 minute' * least(attempt_count, 30))))
    OR (status = 'sending' AND updated_at < now() - interval '10 minutes')
  )
  AND approval_status IN ('auto', 'approved')
  AND (scheduled_for IS NULL OR scheduled_for <= now())
ORDER BY created_at ASC
LIMIT 1
FOR UPDATE SKIP LOCKED;
```

`FOR UPDATE SKIP LOCKED` is what stops two overlapping ticks from claiming the same row: the second one skips past it instead of waiting. In the same transaction the dispatcher sets `status = 'sending'`, bumps `attempt_count` and commits. Only then does it call the provider, outside any transaction, so no row lock is held across a slow HTTP request. The `sending` status plus `updated_at` acts as a 10-minute lease. If the process dies mid-send, the row becomes claimable again once the lease runs out.

The `scheduled_for IS NULL` branch is load-bearing. When the due-time filter was added, every existing row had a null there, and the commit message notes that a bare `scheduled_for <= now()` "would match nothing and silently stop all customer email."

The loop around it is bounded twice.

```ts
const DISPATCH_TICK_BUDGET_MS = 50_000;
const MAX_SENDS_PER_TICK = 25;
const MAX_EMAIL_ATTEMPTS = 10;

const tickDeadline = Date.now() + DISPATCH_TICK_BUDGET_MS;
for (let i = 0; i < MAX_SENDS_PER_TICK && Date.now() < tickDeadline; i++) {
  const row = await claimOne(attemptedIds);     // stand-in for the claim tx: query above + mark 'sending'
  if (!row) break;
  attemptedIds.add(row.id);                      // a released row is not retried this tick

  await sendEmail({ to: row.recipient, subject: row.subject, html: row.metadata.html });
  // past this point a retry could send a duplicate

  const done = await db.execute(sql`
    UPDATE message_outbox SET status = 'sent', sent_at = now(), last_error = NULL
    WHERE id = ${row.id} AND status = 'sending'`);
  if (done.rowCount !== 1) finalizeFailed++;     // logged, left 'sending' for review
}
```

The cap went from 5 to 25 in PR #212. The scheduled task moved from every minute to every 30 minutes so the Neon compute could scale to zero between runs. At 5 per tick, the busiest hour seen so far (17 emails) would have taken about an hour and a half to clear. At 25 it clears in one run. The 50-second wall-clock budget did not change, so a slow provider still cannot hold a tick open, and the GA4 loop shares that budget so an email backlog cannot starve it forever.

## Retries, backoff and dead letters

When a send fails before the provider accepts it, the row goes back to `pending` with `last_error` set. The claim query's `interval '1 minute' * least(attempt_count, 30)` is the backoff: one minute after the first failure, two after the second, capped at 30. The email loop first shipped without backoff, and a review caught that a provider outage would burn all the attempts in minutes.

A row becomes `failed`, which is the dead letter, in two cases. Either it has reached 10 attempts, or AutoSend answered with a 4xx, which means a bad or suppressed recipient or a malformed payload. 408 and 429 are carved out of that and keep retrying. `last_error` keeps the first 1,000 characters of the reason, which is usually enough to fix the row by hand.

There is a third terminal state. Shipment reminders are queued at payment time and become due days later, so the dispatcher re-checks the submission right before sending and marks stale ones `rejected` with a `skippedReason` in metadata. The first version wrote `status = 'skipped'`. The table's CHECK constraint only allows pending, approved, sending, sent, failed and rejected, so the UPDATE threw, the claim rolled back, and the reminder was retried every tick forever. Unit tests passed because the mocked database had no CHECK constraint. It only showed up on a real Postgres run against a throwaway Neon branch.

## GA4 needs at-most-once

Email is at-least-once. If the provider accepted a message and the process crashed before writing `sent`, the 10-minute lease lets the row be claimed again, and the customer might get two copies. The ops doc accepts that.

GA4 Measurement Protocol has no idempotency key and does not dedupe on `transaction_id`. The GA4 loop originally re-claimed stale `sending` rows the same way email did, and production showed 24 purchase events for 22 transactions, overstating reported revenue by 4.4%. The fix makes GA4 at-most-once. A stale `sending` row is never re-sent. The dispatcher marks it `failed` with `last_error = 'delivery_status_unknown'` for a human to look at. Losing a rare event is a better outcome than inflated revenue in the reports.

The subtle part was the quarantine itself failing. It runs inside the claim transaction, so a rollback puts the row back to `sending`, where the normal error path would have released it to `pending` and re-sent it. A `claimedStaleSending` flag, set inside the callback, survives the rollback and tells the catch block to leave the row alone for the next tick.

## The same pattern behind a WhatsApp send gate

The dealership assistant has stricter rules. A buyer who replies STOP must get nothing more except one confirmation. Free-form text is only allowed inside WhatsApp's 24-hour window after the buyer's last message. Business-started template messages are capped at 40 per outlet per day. And a duplicate message lands on someone's phone, which reads much worse than a duplicate email.

So every outgoing message goes through one function, `send()`, which never calls Meta. Notice the idempotency key and the `for update` on the thread.

```ts
export async function send(tx: Tx, intent: SendIntent): Promise<SendDecision> {
  const [existing] = await tx`select id from outbox where key = ${intent.key}`;
  if (existing) return { queued: true, outboxId: existing.id };

  const [thread] = await tx`select t.stopped_at, t.free_form_until, t.outlet_id, o.tz
                              from threads t join outlets o on o.id = t.outlet_id
                             where t.id = ${intent.threadId} for update of t`;
  const reason = thread
    ? refusal(thread, intent.kind, intent.now, intent.stopConfirmation ?? false) ??
      (intent.kind === "template" ? await coldBudgetSpent(tx, thread.outlet_id, thread.tz, intent.now) : null)
    : "no_thread";
  if (reason) {
    await record(tx, "send.refused", { reason, key: intent.key }, { type: "thread", id: intent.threadId });
    return { queued: false, reason };
  }

  const payload = graphBody(intent); // the Graph text or template body, built inline in the real code
  const [row] = await tx`insert into outbox (tenant_id, thread_id, key, kind, payload, created_at)
                         values (current_setting('app.tenant_id')::uuid, ${intent.threadId},
                                 ${intent.key}, ${intent.kind}, ${payload}::jsonb, ${intent.now})
                         returning id`;
  await enqueue(tx, "outbox_send", { outboxId: row.id }, { key: `outbox:${row.id}` });
  return { queued: true, outboxId: row.id };
}
```

The greeting uses the key `greet:${threadId}`, and the table has `unique (tenant_id, key)`. However many messages the buyer sends or however many times the job retries, there is one greeting row. Locking the thread row serialises the check against a STOP arriving at the same moment.

Draining is done by a generic `jobs` table. A `claim_jobs` function picks up to 10 due jobs with `FOR UPDATE SKIP LOCKED`, gives each a 60-second lease, and a failed job retries after attempts² × 5 seconds (5 s, 20 s, 45 s) up to 5 attempts before going `dead`. The outbox worker then does something MagGrading's email loop does not. It runs `refusal()` again just before the HTTP call, so a STOP that arrived after queueing cancels the message.

The bigger difference is how the worker reads Meta's response.

```ts
try {
  res = await cfg.fetch(req);
} catch (e) {
  const code = (e as { code?: string }).code;
  if (code === "ConnectionRefused" || code === "ECONNREFUSED")
    return { ok: false, retry: true, error: String(e) };      // never left the machine
  return { ok: false, uncertain: true, error: String(e) };    // may have left: never retried
}
const json = await res.json().catch(() => null);
if (res.ok && json?.messages?.[0]?.id) return { ok: true, wamid: json.messages[0].id };
if (res.status === 429 || res.status >= 500) return { ok: false, retry: true, error };
if (res.ok) return { ok: false, uncertain: true, error: "200 without a message id" };
return { ok: false, retry: false, error };                    // refused for good
```

A refused connection is safe to retry. A timeout is not, because the request may have reached Meta. Those rows go to `uncertain`, and so does any row a worker finds still in `sending` (its predecessor died mid-send). Nothing retries them. Every send carries the outbox id in `biz_opaque_callback_data`, so when Meta's status webhook arrives it moves the row forward (sent, delivered, read or failed) and settles the uncertainty. The status update only moves forward by rank, so a late `delivered` never undoes `read`.

One more guard sits outside the database. Only the outbox module may import the Cloud API adapter, and a `tools/check-imports.ts` script enforces that, so no future feature can send around the gate.

## Trade-offs and what I would change

**Polling latency.** With a 30-minute tick, a MagGrading email can wait up to half an hour. That is fine for a receipt and was a deliberate cost trade with Neon's scale-to-zero. The dealership worker polls every second when idle, and a comment in the loop names LISTEN/NOTIFY as the upgrade if latency starts to matter.

**Two hand-written loops.** The MagGrading route has an email loop and a GA4 loop that are almost the same code with different finalisation rules, and the push channel added a third pass later. The dealership project split it more cleanly: a generic jobs table owns claiming, leases and backoff, and each sink only decides what success, retry and uncertain mean. If I started MagGrading again I would build it that way.

**CHECK constraints cut both ways.** The channel constraint is there so a new channel is a schema change. When mobile push shipped, the live constraint did not include `push`, the insert failed, and because the row rides inside the status transition, receive, ship and collect all returned 500 until the constraint was replaced. Enqueueing in the same transaction means a bad outbox insert blocks the business action too. I still think that is the right default, but it raises the bar for testing.

**Mocks hide the database.** Two of the bugs above (the `skipped` status and the null `scheduled_for`) were about Postgres semantics that a mocked client cannot reproduce. Running the dispatcher against a throwaway Neon branch caught what the unit tests missed.

**No jitter.** The jobs backoff has none yet, which the code admits in a comment. If several workers ever retry against the same Meta outage, they will retry in lockstep.

## If you are adding an outbox this week

- Make the enqueue helper take the transaction handle as an argument, so the type system pushes callers into the right shape.
- Give every row a natural idempotency key with a unique constraint, and insert with `ON CONFLICT DO NOTHING`. Webhooks will be redelivered.
- Commit `sending` before the HTTP call, and decide per sink what a stale `sending` row means. Re-send it for email. Quarantine it for anything non-idempotent like GA4 or a WhatsApp message.
- Classify provider errors into retry, permanent and unknown, and only let the first one back into the queue.
- Run the dispatcher against a real Postgres at least once before shipping. CHECK constraints and NULL comparisons do not exist in your mocks.

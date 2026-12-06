---
title: "小团队的 Outbox 模式：电邮、GA4 和 WhatsApp"
description: "我如何把电邮、GA4 purchase 事件和 WhatsApp 发送写成 outbox 记录，跟业务数据放在同一个 Postgres 事务里，再用 SKIP LOCKED worker 逐一发出去。"
tags: ["Postgres", "TypeScript", "Outbox Pattern", "Reliability", "WhatsApp"]
---

Stripe webhook 把订单标记为已付款，commit，然后才去调用电邮服务商。结果服务商超时了。客户付了钱，却一直没收到你的消息，而数据库里也没有任何地方记得还欠客户一封电邮。反过来做更糟：电邮先发出去，事务却 rollback 了，客户手上拿着一封确认信，确认的却是一张根本不存在的订单。

今年我遇到这个问题两次。一次是在 MagGrading（一家马来西亚的卡牌评级服务），涉及客户电邮和服务端的 GA4 purchase 事件。另一次是给一家车行做的 AI WhatsApp 销售助理，那里的副作用是一条发到买家手机上的消息。两个项目最后都在 Postgres 里放了一张 outbox 表，不同的地方在于发送出错之后怎么处理。

![Outbox 架构：业务写入和 outbox 记录在同一个 Postgres 事务里 commit，然后由 MagGrading 的分发器和车行项目的 jobs worker 把记录发送到 AutoSend、GA4 和 Meta，每个都有自己的重试规则](../../../src/assets/images/notes/outbox-pattern-small-teams/outbox-architecture.zh.webp)

## 目录

- [为什么要把副作用写成一行记录](#为什么要把副作用写成一行记录)
- [在业务事务里入队](#在业务事务里入队)
- [Dispatcher 怎么跑](#dispatcher-怎么跑)
- [重复发送比漏发更糟的时候](#重复发送比漏发更糟的时候)
- [我踩过的坑](#我踩过的坑)
- [如果你这周就要加 outbox](#如果你这周就要加-outbox)

## 为什么要把副作用写成一行记录

数据库事务和对 AutoSend 或 Meta 的 HTTP 调用，没办法一起 commit。哪个后执行，哪个就可能在前一个已经生效之后失败。Outbox 模式的思路是干脆不去追求两者的原子性：在业务事务里写一行记录，表示“这里欠了一封电邮”，再由另一个 worker 稍后把这些欠着的记录变成 API 调用。

如果事务 rollback，这行记录也跟着 rollback，就不会凭空多出一封电邮。如果服务商挂了，下一轮执行时记录还在。MagGrading 的 Stripe webhook 里有一句注释说得很好：提醒是 "in the same transaction as the confirmation so a reminder obligation is exactly as durable as the payment record it belongs to."，意思是提醒和确认写在同一个事务里，所以“要发提醒”这件事和它所属的付款记录一样持久。

## 在业务事务里入队

下面是收件柜台收到客户卡牌时的代码。电邮是事务关闭前的最后一次写入。

```ts
await db.transaction(async (tx) => {
  await tx.update(submissions)
    .set({ status: "received", receivedBy: staffId })
    .where(and(eq(submissions.id, id), eq(submissions.status, fromStatus)));
  await tx.insert(auditLog).values({ entityType: "submission", entityId: id, action: "intake_received" });

  // 用 ON CONFLICT DO NOTHING 插入一行 message_outbox
  await queueSubmissionReceivedNotification(tx, id);
});
```

这个 helper 接收的是 `tx`，而不是全局的 `db`，所以除非刻意绕路，否则你没办法在事务之外把客户电邮排进队列。Outbox 表在 `(related_submission_id, message_type)` 上有唯一键。Stripe 会重复投递 webhook，第二次投递撞上冲突，就什么都不会入队。这是队列层面的幂等（idempotency），它的承诺比 exactly-once delivery（恰好送达一次）要弱。

GA4 是唯一一个可以通融这条规则的地方。它的 payload builder 可能会抛错（比如价格变动导致商品总额和实际扣款总额对不上），而 analytics 绝对不能让一笔已付款的订单 rollback，所以这个错误会被 catch 下来并记录。这之所以行得通，是因为它在任何 SQL 执行之前就抛错了。在 Postgres 事务里，只要有一条语句失败，整个事务就会被 abort，就算 catch 住 JavaScript 错误也救不回来。

## Dispatcher 怎么跑

一个定时任务每 30 分钟调用一次内部路由。每次迭代都在自己的短事务里认领一行：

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

`SKIP LOCKED` 可以防止两次重叠的 tick 抢到同一行。Dispatcher 先把这行标记为 `sending`，把 `attempt_count` 加一，然后 commit，之后才去调用服务商，所以在慢吞吞的 HTTP 请求期间不会一直持有锁。`sending` 加上 `updated_at` 就相当于一个 10 分钟的租约（lease）：如果进程在发送途中挂掉，这行会重新回到队列。

同一条查询也负责退避（backoff）：第一次失败后等一分钟，第二次失败后等两分钟，最多等 30 分钟。尝试 10 次之后，或者 AutoSend 返回 4xx（408 和 429 除外，这两个会继续重试），这行就会被标记为 `failed`，当作死信处理。每个 tick 在 50 秒的时间预算内最多发送 25 封电邮。30 分钟的间隔让 Neon 数据库在两次执行之间可以 scale to zero，而每次 25 封，已经足够一次清完我们到目前为止最忙的那个小时。

## 重复发送比漏发更糟的时候

电邮是 at-least-once（至少一次）。如果 AutoSend 已经接收了消息，进程却在写入 `sent` 之前崩溃，租约过期后客户可能会收到两封。对收据来说，这可以接受。

对 GA4 就不行了。Measurement Protocol 没有幂等键，也不会根据 `transaction_id` 去重。GA4 的循环一开始也像电邮那样重发过期的 `sending` 记录，结果正式环境里 22 笔交易出现了 24 个 purchase 事件，营收多算了 4.4%。现在过期的 GA4 记录会被标记为 `failed`，附上 `delivery_status_unknown`，留给人来处理。我宁可偶尔丢一个事件，也不要让营收报表虚高。

WhatsApp 助理的要求又更严格。回复 STOP 的买家只会收到一条确认，之后什么都不会再收到。自由文本只能在买家最后一条消息之后的 24 小时内发送，模板消息每个门店每天最多 40 条，而且同一条消息在别人手机上出现两次，比重复的电邮难看得多。所以每条外发消息都要经过同一个 `send()` 函数，而这个函数从不直接调用 Meta。它会锁住对话（thread）那一行，检查上面这些规则，然后写入一行带唯一键的 outbox 记录，例如问候语的键是 `greet:${threadId}`。不管买家发了多少条消息、job 重试了多少次，问候语都只有一条。

一张通用的 `jobs` 表负责消化 outbox，用的是同样的 `SKIP LOCKED` 认领方式，加上 60 秒的租约。Worker 在发出 HTTP 调用之前会再检查一次 STOP，然后把 Meta 的响应分成三类：

```ts
if (code === "ECONNREFUSED") return { retry: true };            // 根本没离开本机
if (timedOut) return { uncertain: true };                        // 可能已经到了 Meta
if (res.ok && json?.messages?.[0]?.id) return { ok: true };
if (res.status === 429 || res.status >= 500) return { retry: true };
return { retry: false };                                         // 被永久拒绝
```

结果不确定的记录永远不会重试。每次发送都会把自己的 outbox id 放进 `biz_opaque_callback_data`，之后由 Meta 的状态 webhook 来确定最终结果（sent、delivered、read 或 failed）。另外还有一道防线：只有 outbox 模块可以 import Cloud API client，由一个小小的 import 检查脚本来强制执行。

## 我踩过的坑

- 过期的出货提醒被标记成 `status = 'skipped'`，但表的 CHECK 约束不允许这个值。UPDATE 抛错，认领被 rollback，结果这条提醒每个 tick 都在重试，永无止境。手机推送上线时，channel 约束里漏了 `push`，而 outbox 的插入是跟着业务事务一起跑的，所以收件、出货和取件全部返回 500，直到约束修好为止。
- 加上 `scheduled_for` 的时候，所有现有记录的这一栏都是 NULL。如果只写 `scheduled_for <= now()`，就一行都匹配不到，所有客户电邮会悄无声息地停掉。
- 这两个问题单元测试都通过了，因为 mock 出来的数据库既没有 CHECK 约束，也没有 NULL 语义。最后是在一个临时的 Neon branch 上跑了一遍，才把它们抓出来。
- MagGrading 的电邮、GA4 和推送各有一套几乎一模一样的循环。车行项目就干净得多：jobs 表负责认领、租约和退避，每个 sink 只需要决定什么算成功、什么算重试、什么算不确定。下次再做 MagGrading，我会照这个方式来写。

30 分钟一次的 tick，意味着 MagGrading 的电邮最多可能要等半小时。对收据来说没问题。哪天不行了，下一步就是 LISTEN/NOTIFY。

## 如果你这周就要加 outbox

- 让入队 helper 接收事务 handle，用类型把调用方推向正确的写法。
- 给每一行一个天然的幂等键，加上唯一约束，插入时用 `ON CONFLICT DO NOTHING`。
- 在 HTTP 调用之前先 commit `sending`，并针对每个 sink 决定过期的 `sending` 记录代表什么：电邮就重发，GA4 或 WhatsApp 就隔离起来。
- 把服务商的错误分成可重试、永久失败和未知三类，只让可重试的回到队列。
- 上线之前，先用真正的 Postgres 跑一遍 dispatcher。

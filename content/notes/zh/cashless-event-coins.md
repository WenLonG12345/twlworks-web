---
title: "无现金活动代币：摊位 QR、限流与首笔付款锁定"
description: "我如何为 TCGKL Convention 2026 打造 Kokoro Coins：复式记账账本、只入账一次的摊位 QR 付款、按操作限流，以及商家锁定。"
tags: ["PostgreSQL", "TypeScript", "Payments", "System Design", "Load Testing"]
---

TCGKL Convention 2026 于 11 月 6 日至 8 日在 KLCC 举行。这三天里，访客可以用活动内的货币 Kokoro Coins 在商家摊位付款。会员通过兑换码（voucher code）或集章活动（stamp rally）拿到 coin，扫一下摊位的 QR，滑动就能付款。活动结束后，财务会按每个商家收到的 coin 付给他们真钱，所以每一枚 coin 都必须刚好入账一次。就算会场 Wi-Fi 在付款途中断线，或者两个人扫了同一个 QR，也不能出错。

tcgkl.com 上的会员钱包、vendor.tcgkl.com 上的商家 app，还有 `/admin/coins`，都通过 Drizzle 共用同一个 tRPC API 和同一个 Postgres 数据库。整套功能由一个 `coins` feature flag 控制，它同时也是紧急关停开关（kill switch）。

![Kokoro Coins 付款流程图：一次性收款 QR 和固定摊位 QR 都进入同一个数据库事务里的 spend()，而抢 QR 失败的一方和重试的摊位付款最后都只是无害的重复请求](../../../src/assets/images/notes/cashless-event-coins/pay-flow.zh.webp)

## 用账本记账并把余额列当缓存

只有一个 `balance` 列的话，商家质疑结算金额时，它没法解释自己是怎么来的。纯账本可以解释，但每次消费都得对一张不断变大的表求和，而且找不到一行可以拿来加锁。所以我两样都保留。每一笔变动是一行 `coin_transactions`，加上若干条合计为零的账本分录（ledger entries）；`coin_accounts.balance` 则在同一个数据库事务里缓存分录的总和。除了系统的 `issuance` 账户，每个账户都有 `CHECK (balance >= 0)` 兜底防 bug，而分录永远不会被更新或删除。

所有写入都经过同一个函数：它先插入 transaction，遇到重复的幂等键（idempotency key）就当作已经处理过：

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

幂等键来自被付款的那样东西，比如 `spend:{chargeId}` 或 `voucher:{codeId}:{userId}`，所以同一个操作重试时会得到同一个键。每次消费一开始都会对会员的账户行做 `SELECT ... FOR UPDATE`，让同一个钱包的操作串行执行，并且优先扣最快过期的 coin 批次（lot）。有一个数据库测试会对一个 90 coin 的钱包同时发起五笔 30 coin 的消费，断言刚好三笔成功。每天还有一个对账（reconcile）cron，检查缓存的余额是否仍与分录一致，不一致就通过 Sentry 告警。

## 繁忙摊位上的两种 QR 流程

先说一次性收款 QR（one-time charge QR）。商家输入金额，服务器创建一笔待付款的 charge，附带一个有效期两分钟的随机 token，数据库里只存它的 SHA-256 hash。商家的屏幕每 1.5 秒轮询一次，只有服务器回报已付款才会变绿。防止重复付款靠的是 `WHERE` 条件：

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

两个会员在同一个 QR 上滑动付款，两边都会执行这段代码，但只有一边能拿到返回的行。如果之后 `spend()` 失败，比如 coin 不够，事务就会回滚，charge 也回到 `pending`。双方屏幕都会显示一个 4 位字符的收据码，里面没有 `0/O` 或 `1/I/L`，因为这个码是要隔着桌子念出来的。

固定摊位 QR（static booth QR）则是一张印着固定 QR 的 A4 海报，由会员自己输入金额。这里没有待付款的 charge 可以改状态，所以页面会生成一个 `paymentId` UUID，在结果确定之前一直存在 sessionStorage 里，服务器就拿它当 charge 的主键。连滑两次或者重新加载页面，都只会入账一次，并重放（replay）同一张收据。活动前的一次 review 发现，最初的重放逻辑可能会返回另一个商家的收据，所以现在重放时付款人、摊位和金额都必须对得上。同一次 review 也修正了页面的措辞：只有收到 4xx 时才说“nothing was taken”（没有扣款），连接中断或者收到 5xx 时则说“couldn't confirm”（无法确认），因为在会场 Wi-Fi 上，这个请求可能其实已经 commit 了。

## 按输入特性设定限流

每个 coin 相关的 mutation 都有按操作者计算的固定窗口（fixed-window）限流：

```ts
const COIN_LIMITS = {
  redeem:       { windowS: 60, max: 10 },
  pay:          { windowS: 60, max: 20 },
  createCharge: { windowS: 60, max: 60 }, // 按摊位计
} as const;
```

收款 token 和摊位 token 都是 18 个随机字节，所以 `pay` 的限流主要是防失控的客户端，而不是防攻击者。像 `TCG-7QM2-9XK4` 这样的兑换码短到可以手动输入，所以 `redeem` 的限流最严。限流一律按用户或摊位计算，从不按 IP。一周后做的活动日压测显示，如果按 IP 限制每分钟 60 个登录码，整个会场的 Wi-Fi 加起来每秒只能登录一次。`checkRateLimit` 用的是 Redis `INCR`，Redis 不可用时会退回到 Postgres 计数器。这个退路是在 10 月 28 日的 review 之后加的，当时 review 指出，要是 Redis 宕机，coin 付款也会跟着挂掉。

## 发币时防刷

管理员可以创建兑换码批次，设定每个码给多少 coin、兑换截止时间和每位会员的兑换上限。兑换时先锁住码的那一行，再锁钱包，另外还有 `UNIQUE(code_id, user_id)` 兜底。每次发放还要过活动预算这一关，也就是一条带条件的 `UPDATE ... WHERE issued + n <= cap`，所以并发兑换也不会超发。集章活动的码只有在参加者完成集章后才会发 coin。集章摊位的 QR 可能会被人拍照外流，这一点我接受了，因为发出去的总额永远不会超过码的数量乘以每个码的 coin 数。

## 首笔付款后锁定商家

11 月 4 日，也就是活动前两天，owner 拍板：只要某个商家可能已经发生过交易，管理员就不能再为它关掉 coins。服务器端有一个检查，会把名单（roster）里的行和该活动中已付款的 charge 做 join；`bulkSetCoins` 只要发现这样的商家，就拒绝关闭，列出它们的名字，并且不做任何改动。已锁定的商家也不能改 email 或被移除，因为名单上的 email 决定了哪个登录账号拥有这个摊位。

未付款的 QR 不会锁定任何东西，所以在有人付款之前，设置上的错误都还能改。管理员仍然可以叫停有问题的商家：拒绝它的报名，就能同时让它的 charge 和摊位 QR 全部失效；或者直接为所有人关掉 `coins` flag。拒绝和付款都会先对商家 id 取一个 Postgres advisory lock，所以在拒绝之前就已开始的付款会被拒。

## 对付款路径做压测

k6 脚本跑在一个用完即弃的数据库上，预先灌入 1,600 个会员（每人 50 coin）和 10 个商家。场景包括：20 次竞争，即两个会员在同一瞬间支付同一个 QR；一次性 QR 付款的 3×和 5×突发流量；必须返回同一张收据的摊位 QR 重试；以及每个商家的 Today 画面被两台设备同时轮询。跑完之后，再用一个只读检查器验证十条不变量（invariant），其中包括“不存在 k6 没看到确认的已付款 charge”。

10 月 28 日记录下来的那次运行，用的是我 Mac 上 Docker 里的 Postgres 16：623 笔付款加 20 次竞争，`pay` 的 p95 为 85 ms，没有 5xx，十条不变量全部通过。这次运行验证的是正确性，至于生产数据库上的延迟，它说明不了多少。

## 活动当天的运行

试点原本计划给 5 到 10 个商家使用。活动期间我提交的 commit 都是管理后台工具。其中最大的是第 2 天加的 Booth QRs 标签页，里面有一个“Download all”，为那些从没打开过自己摊位 QR 的商家生成一份 PDF，每页一张 A4 海报。coin 在最后一天晚上 11 点过期，过期清理在马来西亚时间 00:05 执行，对账检查则在 00:30。

## 取舍以及我会改的地方

每次铸币（mint）都会更新同一行 `issuance`，所以发放是串行的。在活动这个规模下没问题，但如果要一次发给几千人，就会在这里排队；解决办法是按活动把 issuance 分片（shard）。

商家锁有一个漏洞。名单检查和首笔付款并不共用同一个锁，所以刚好落在两者之间的付款可能会漏过去。账本依然是正确的，能被竞争绕过的只有管理端这道防护。只要在名单相关的 mutation 里也去取商家的 advisory lock，就能补上这个漏洞。

coin 的数据库测试还没放进 CI，k6 没有兑换或退款场景，我原本规划的欺诈标记（fraud flags）也一直没做。review 列出的九个必须修复的问题里，有两个是客户端声称了它其实没把握的结果，所以下次我会先写“couldn't confirm”（无法确认）的路径，再写正常流程（happy path）。

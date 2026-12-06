---
title: "用 k6 给大会当天做压测：观众、Coins 和现场拍卖"
description: "我怎样在 k6 里把 TCGKL 2026 活动当天的流量建模成一个个打开的手机 tab，让 coin 付款互相竞争，以及这些测试在 KLCC 大会前改变了什么。"
tags: ["k6", "Load Testing", "Performance", "TypeScript", "PostgreSQL"]
---

TCGKL 2026 于 11 月 6 日至 8 日在 KLCC 举行。我们的规划假设每天大约 10,000 名入场者，场馆 Wi-Fi 上同时最多 3,000 部手机，下午还有一场现场拍卖。9 月 30 日那天，单个 API 容器在 k6 里大约能撑住每秒 100 个请求，接近 200 时就撞上 1 GB 的内存上限，被 OOM kill。部署冻结定在 11 月 4 日，所以我有五周时间，搞清楚大会当天到底会有多少流量压过来。

最后我搭了两套测试装置：一套是只读的观众模型，直接对生产环境跑；另一套是 coin 付款测试，跑在一个用完即弃的数据库分支上。

![两套 k6 测试装置：只读的观众负载经 Cloudflare 打到生产环境的 web 和 API 容器；coin 付款竞争测试则打本地 API 和一个 Neon 分支，跑完再由账本脚本检查](../../../src/assets/images/notes/k6-load-testing-convention-day/test-rigs.zh.webp)

## 为什么每秒请求数是错误的单位

我的第一个脚本用的是 `ramping-arrival-rate` executor，各个 endpoint 的比重是凭感觉猜的。拿来估算容器规格还可以，但在大会现场，根本没有人在“发请求”。大家打开活动页面，把手机塞回口袋，页面自己会一直轮询。当天的负载其实由打开的 tab 数和轮询间隔决定，所以我改从客户端代码入手。

| 输入 | 数值 |
|---|---|
| 现场同时在线的手机 | 3,000 |
| 每个打开的活动页 tab 的请求数 | 约 0.14/s |
| 每个拍卖观众的请求数 | 约 0.7/s |
| 预计浏览负载 | 约 420 req/s |

在这个模型里，拍卖观众是最重的流量。如果有 5,000 人在看拍卖，每人 0.7 req/s，加起来大约 3,500 req/s，是整个会场浏览负载的八倍多。

## 观众模型

`k6-con.js` 把每个虚拟用户（VU）当作一个手机 tab，并照搬浏览器的轮询间隔：availability（名额余量）每 20 秒一次，活动信息每 60 秒一次，拍卖 feed 每隔几秒一次。每个 VU 会分到一个固定角色：

```js
export function viewer(data) {
  const slot = ((__VU * 61) % 100) / 100; // 61与100互质
  if (slot < AUCTION_SHARE) auctionViewer(data);
  else if (slot < AUCTION_SHARE + EXTRA_SHARE) extraViewer();
  else eventViewer(data);
}
```

因为 61 和 100 互质，VU 1 到 100 会落在 100 个不同的 slot 上，所以不管 VU 数量多少，30%的拍卖占比都能大致维持在 30%。所有请求都是 GET，这也是这个脚本可以放心对生产环境跑的原因。

## 场景与阈值

观众数按阶梯递增，每一阶维持三分钟；容量就是所有阈值都通过的最高一阶。阈值按 `kind` tag 拆开（轮询的 p95 低于 800 ms，页面加载低于 2,500 ms），这样慢页面就没办法躲在几千个快速轮询后面。`abortOnFail` 设在 1%错误率，能在真正的入场者察觉之前让 k6 停下来；另外用 `ORIGIN_IP` 覆盖，可以绕过 Cloudflare 缓存，直接测 origin。

## 并发竞争下的 Coins 正确性测试

[Kokoro Coins](/zh/notes/cashless-event-coins)是这次大会的试点项目：会员扫描 QR 就能付款给摊商。每分钟大约 30 笔付款，延迟只是小问题；真正要担心的是 coin 丢失或被重复花费（double-spend）。

`k6-coins.js` 只跑本地 API 加一个用完即弃的 Neon 子分支，从不碰生产环境。它的主场景是在同一个 `http.batch` 里，对同一个 QR 同时发出两次付款，重复二十次；只要任何一次竞争出现零个或两个赢家，`race_winners: ["count==20"]` 就会让整次运行失败。防线只是一条带条件的 `UPDATE`：

```ts
const [charge] = await tx
  .update(coinCharges)
  .set({ status: "paid", paidByUserId: ctx.user.id, paidAt: now, receiptCode: newReceiptCode() })
  .where(and(
    eq(coinCharges.tokenHash, tokenHash),
    eq(coinCharges.status, "pending"),
    gt(coinCharges.expiresAt, sql`now()`),
  ))
  .returning();
if (!charge) throw new TRPCError({ code: "BAD_REQUEST", message: "This QR has already been paid." });
```

真正干活的是 Postgres 的行锁。第二个事务会先等待，然后重新检查 `status = 'pending'`，结果什么都匹配不到，`returning()` 返回空。由于 k6 只看得到 HTTP 响应，之后再由 `check-coins.ts` 在一个 REPEATABLE READ 事务里读取账本，验证十条不变量（invariant），例如每笔交易加总必须为零。

## 测试跑出了什么

生产环境的测试在 11 月 4 日 MYT 06:00 到 07:28 之间进行：

| 运行 | 轮询 p95 | 页面 p95 | 错误 | 结果 |
|---|---|---|---|---|
| 250 个观众，直连 origin | 148 ms | 392 ms | 0.06% | 通过 |
| 500 个观众，直连 origin | 139 ms | 558 ms | 0.00% | 通过 |
| 1,000 个观众，2 个 web 容器 | 116 ms | 979 ms | 2.27% | 失败：web CPU |
| 1,000 → 2,000，经 Cloudflare | 37 ms | 52 ms | 254,441 个中 0 个 | 通过 |
| 只测 API，1,500 req/s | 28 ms | 不适用 | 0.00% | 通过，API CPU 用到 320%（上限 800%） |

瓶颈在活动页面。它每个请求都做服务端渲染，HTML 大约 1 MB，所以两个 web 容器在 1,000 个观众时就饱和了。我把 web 容器加到四个，再加了一条临时的 Cloudflare 规则，让这个页面在 edge 缓存 60 秒。我选了 dashboard 规则而不是 ISR，因为 ISR 在 Docker build 时需要连数据库，而这条规则在 11 月 9 日之后直接删掉就行。

在把每个轮询间隔逐一写下来的时候，就已经发现有些公开查询每个 tab 都会各跑一遍同样的 SQL，于是给它们加了短时间的共享缓存。11 月 4 日的 review 又在 `entry_ticket_booking_items.holder_user_id` 上加了索引，调慢了集章活动（stamp rally）和幸运抽奖的轮询，并设了新的 auth 限流：

```ts
// Better Auth限流，按客户端IP计算。场馆Wi-Fi会让几百部手机共用同一个IP。
"/get-session": false,                                         // 原为200/min
"/email-otp/send-verification-otp": { window: 60, max: 300 },  // 原为20，后改60
"/sign-in/email-otp": { window: 60, max: 600 },                // 原为30，后改120
```

`get-session` 原本每分钟 200 次的 bucket，会让入场者在入口处看起来像是没登录，拿不出门票 QR。在测试出结果之前，我就已经把 API 容器从三个加到六个，因为预计的 420 req/s 峰值高于上一次测到的上限（大约 300）。

## 最终结果

[TCGKL 案例](/zh/work/tcgkl)里那句“大会周 250k+请求、零错误”，来自 11 月 4 日、开门前两天那次经 Cloudflare 的运行：最多 2,000 个观众，254,441 个请求，没有一个失败，轮询 p95 为 37 ms。整个 2026 年，TCGKL 的活动一共预订了超过 10,000 个入场名额，并在入口扫描了超过 6,000 张 QR 通行证。

## 取舍与下次会改的地方

最早几次 1,000 观众的测试是从我家里的网络发出的，其中一次以 2.55%的错误率失败。服务器其实没问题，是我的路由器最多只能撑大约 550 个并发连接，所以我测到的是路由器。下次我会从第一天起就在云端生成负载。

写入路径的延迟一直没测到。写入测试打的是本地 API，离一个冷启动的 Neon 分支大约 50 ms，请求要 30 秒甚至更久。正确性是守住了，但名额预留（hold）、入口扫码和出价都没有 p95 数据。

我为 3,500 req/s 那个估算做的、可在 edge 缓存的拍卖快照，最后一直留在分支上，因为在 2,000 个观众时，拍卖轮询的 p95 只有 34 ms。那个估算本身、3,000 和 5,000 观众的阶梯、spike 测试和 soak 测试，都没有真正跑过。

有一次经 Cloudflare 的运行作废了，因为合并 hardening PR 时触发了自动部署，在测试途中把所有 API 容器都重启了。自动部署本来早就该关掉的。

## 实用建议

- 根据客户端的 `refetchInterval` 值推出 k6 的循环，把一个 VU 建模成一个打开的 tab。
- 按类型给请求打 tag，每个 tag 各设一个阈值。
- 涉及钱的路径，在 k6 里断言业务规则，跑完再检查账本不变量。
- 对照场馆 NAT，逐一检查每个按 IP 计算的限流。

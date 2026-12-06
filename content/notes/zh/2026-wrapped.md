---
title: "twlworks 2026 年度回顾：一年 2,667 个 commit"
description: "用 commit 回顾工作室的 2026：为 TCGKL 的活动平台和拍卖行合并了 321 个 pull request，另外还有两家评级实验室、一套物业 ERP、一间修车厂、一家健身馆和一个 AI 销售 agent。"
tags: ["Year in Review", "Client Work", "Freelance"]
---

每年 12 月，音乐 app 都会送你一份 Wrapped 年度回顾。Git 没有这种东西，所以我用 GitHub API 给工作室做了一份，只统计客户仓库里的 commit。

## 数字一览

| | 2026（截至 12 月 6 日） |
|---|---|
| Commit 数 | 2,667（不算 merge commit 是 2,042） |
| 客户仓库 | 17 个 |
| 至少有一个 commit 的天数 | 236 天 |
| 最长连续天数 | 61 天，9 月 28 日至 11 月 27 日 |
| 最忙的一天 | 11 月 16 日，108 个 commit |

![2026 年时间线：从 1 月开始的 TCGKL 重建，到 11 月的大会和全年最忙的一天](../../../src/assets/images/notes/2026-wrapped/timeline-2026.zh.webp)

10 月（567 个 commit）和 11 月（916 个）加起来就占了全年一半以上，大部分都是在为 TCGKL Convention 2026 做准备。

## TCGKL 七场卡牌活动背后的平台

TCGKL 在吉隆坡一带办集换式卡牌活动，今年把 tcgkl.com 从零重建。仓库是 TCGKL 的 Amir 在 1 月 12 日开的，他的团队也在同一个代码库里开发。我的第一个 pull request（PR）是后台登录，1 月 23 日合并。到了 12 月，我一共合并了 321 个 PR（1,058 个 commit），是我今年遥遥领先的最大仓库。下面写的是我负责的部分，不是整个平台。

2026 年 TCGKL 的每一场活动都跑在这个平台上：

| 活动 | 日期 |
|---|---|
| Kokoro Card Fest | 4 月 3 日至 5 日 |
| Card Mania 2026 | 5 月 22 日至 24 日 |
| KLAE 1.0 | 7 月 13 日至 19 日 |
| The Hobby Exchange | 8 月 7 日至 9 日 |
| Hexcon Card World | 8 月 29 日至 30 日 |
| Yokai Tales | 9 月 4 日至 30 日 |
| TCGKL Convention 2026 | 11 月 6 日至 8 日 |

### 1 月至 4 月 先打底再迎来 Kokoro Card Fest

头三个月都花在核心功能上：艺术家和活动管理、带时段的签名配套、Stripe 结账、预售、退款，以及后台操作的审计记录（audit trail）。3 月我加入了网站的聊天助手 Kaylyn。

在 Sungei Wang Plaza 举办的 Kokoro Card Fest 是第一次真正的实战。开幕前一天，我合并了 Google 登录，还把原本单一的门口扫码器拆成几个站点：签到、入场、出场、核对付款和打印单据，让每个义工的手机只负责一件事。

![Kokoro Card Fest 2026 的人潮，Sungei Wang Plaza](../../../src/assets/images/notes/2026-wrapped/event-kokoro-card-fest.webp)

### 5 月的 Card Mania

Card Mania 在 MPAJ Convention Centre 办了三天，请来六位客座插画师。我的 5 月几乎都花在柜台功能上：现场来的买家可以当场预约签名，核对付款的人可以为每一笔已付款的预约打印单据。签名配套开始包含入场证，我 4 月做的集章活动（stamp rally）也第一次完整跑完一整场活动。我还给 AeroGrading 的团队加了一个评级加购选项，他们在会场提供 CGC 签名见证服务。

![Card Mania 2026 上，收藏家围在卡牌桌旁](../../../src/assets/images/notes/2026-wrapped/event-card-mania.webp)

### 7 月至 9 月 没人看见的工作

几场规模较小的活动（Central Market 的 KLAE、TRX 的 The Hobby Exchange、Empire City 的 Hexcon）让我有空去做底层的基础工程。

![KLAE 1.0 的现场绘画，Central Market](../../../src/assets/images/notes/2026-wrapped/event-klae-live-painting.webp)

- 邮件服务在 7 月搬了两次家，先换到 Mailjet，再换到 Autosend。
- 9 月我做了 TCGKL 的 WhatsApp gateway，并把 API 从 Next.js app 里拆了出来：服务端代码搬进共用的 `packages/core`，外面由 Bun 加 Hono 的 API 提供服务；Expo app 则改用有版本号的 REST API（`/v1`，附 OpenAPI 文档）。Expo app 的 26 张社交相关的表也从 Supabase 搬到了主 Postgres 数据库。
- 9 月 30 日我合并了一轮安全加固，一天八个 PR：升级 Next.js 修补 CVE、移除写死在代码里的 JWT 备用密钥（fallback secret）、堵上一个 open redirect、上传文件改用 magic bytes 检查、清理法律和新闻页面的 HTML、出价加上 rate limit、加入 report-only 模式的 Content Security Policy，以及给 WhatsApp gateway 的发送路由加上身份验证。

![The Hobby Exchange 的玩家，The Exchange TRX](../../../src/assets/images/notes/2026-wrapped/event-hobby-exchange.webp)

整个 9 月是 Yokai Tales，在 KL Tower 的 Sky Garden 展出 47 座妖怪雕塑。入场免费，所以平台要做的不是门票，而是作品展示（gallery）和作品商店。

![KL Tower Sky Garden 的 Yokai Tales 展览](../../../src/assets/images/notes/2026-wrapped/event-yokai-tales.webp)

### 现场拍卖行

TCGKL Auction House 在 Card Mania 开张。第一个拍卖房（auction room）是 Amir 在 5 月做的。正式上线前，我加了 4% 的平台手续费，后来又改成每场拍卖可以单独设定。

我在拍卖这块的大工程是在 10 月初，赶在 LahLahLand 成为第一个开拍卖房的外部主办方之前：

- 现场轮询（live poll）每次请求都直接打数据库。现在当前拍品缓存 2 秒，出价人数缓存 30 秒，一次出价只清掉它自己那件拍品的缓存。
- 得标者不付款时，拍品会转给第二高的出价者。这条路径现在会检查底价（reserve），也会跳过已取消的出价。
- 后台角色按活动划分权限，外部主办方只能管理自己的拍卖房。单次出价上限是下一个最低出价的十倍（整体上限 RM1,000,000），而且管理员不能出价。

出价者扫描舞台屏幕上的 QR，绑定一次付款卡，之后就能用手机出价。大屏幕会显示镜头下的拍品、当前出价、倒计时和拍卖房的聊天。

![Sidsoot 的作品在大会舞台屏幕上竞拍中](../../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

这个聊天由 Kaylyn 主持，但她说的每一句都是模板，用真实的拍卖数据填进去，所以她编不出不存在的价格或出价者。最后时刻的出价会让倒计时多加一分钟，落槌时系统直接从得标者保存的卡扣款。

![Yamuretsu 现场绘制的滑板板面，经过 34 次出价来到 RM 15,000](../../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

大会当晚还是抓到了一个 bug。拍品是靠一个每分钟跑一次的 cron 来结束的，所以舞台上的倒计时可能会定住最多 60 秒，才出现“Confirming winner”。在满场出价者面前，这看起来就像系统崩了。我在活动期间把它修好：cron 发现有拍品会在 150 秒内结束时，就在进程内设一个计时器，在结束后一秒触发。这个计时器跑的是同一套结束逻辑，用的也是同一把拍品级别的锁，所以每件拍品依然只会结束一次。

| 拍卖房 | 结束日期 | 拍品数 | 成交总额 |
|---|---|---|---|
| Card Mania 2026 | 5 月 24 日 | 2 | RM 3,999 |
| KLAE 1.0，Kurata So 现场绘画 | 7 月 19 日 | 1 | RM 5,555 |
| Yokai Tales | 9 月 6 日 | 2 | RM 6,888 |
| LahLahLand | 10 月 11 日 | 2 | RM 3,087 |
| TCGKL Convention 2026 | 11 月 8 日 | 13 | RM 122,609 |

### 大会

TCGKL Convention 2026 于 11 月 6 日至 8 日在 KLCC 举行，共有 14 位艺术家到场签名。我 10 月和 11 月的 commit 大多花在这里：

- Kokoro Coins，一种活动专用的无现金货币，配套 vendor.tcgkl.com 的商家后台（vendor portal），摊位在那里收款。
- 网站支持英文、中文和马来文，用 flag 控制分阶段上线。
- Bid Wars by Collectr，一个现场猜价格的竞赛，有玩家画面、舞台画面和操作员控制台。
- 艺术家周边柜台，可以打印排队单；还有座位升级，可以升到更贵的签名配套。
- 用 Bugsink 做错误追踪，用 OpenObserve 做请求追踪，周末开了 6 个 API 容器和 4 个 web 容器，而不是 2 个。

这一年下来，平台一共订出了 10,000+ 个入场名额，在门口扫了 6,000+ 张 QR 通行证。

![TCGKL Convention 2026 的活动页面](../../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

其中三块我另外写了文章：[无现金活动代币](/zh/notes/cashless-event-coins)、[分阶段上线 i18n](/zh/notes/phased-i18n-feature-flags)，以及[用 k6 给大会当天做压力测试](/zh/notes/k6-load-testing-convention-day)，那次彩排在开门前两天打了 254,441 个请求。

最小的功能是集章活动：在每个摊位扫一个 QR，集齐一整套，就能领奖。计数器显示已经领走了 984 份奖品。

![集章活动页面，显示已领取 984 份奖品](../../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

### 大会之后

生产数据库一直全天候顶在算力上限，大约占了 TCGKL Neon 账单的一半，可实际负载只有每秒约 2.4 个事务。原因是邮件 webhook 用一个没有索引的字段查找事件，每次查找都要扫描整张 `email_events`，而这张表就占了 941 MB 数据库里的 691 MB。加了一个 partial index 之后，数据库又能缩到零（scale to zero）了。

付款现在按不同的使用场景用 flag 控制，这样 TCGKL 就能从 Stripe 切换到 HitPay，HitPay 也支持会场的 DuitNow QR。周边商店 Kokoro Says YES 赶在年终特卖上线，有组合套装、优惠券，并通过 EasyParcel 寄送到 29 个国家。

## Aerograding 和 MAG 两家评级实验室

Aerograding 负责把卡送到 PSA、CGC、Beckett、TAG 或 MAG 评级。它的现场收件柜台接受五种付款方式，付款确认之前，一张卡都不会离开。

![Aerograding 的现场收件画面](../../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG 则是自己评级。评级员要打四项分项分数（subgrade），每个评分都要经过第二位审核员检查，之后才会产生证书编号；任何人扫一下评级盒（slab）就能查看证书。MAG 在 8 月上线，两个月内接了 150+ 张订单。

![MAG 的评级工作站，有四项分项分数](../../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG 的公开证书查询](../../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

更多内容可以看[卡牌评级软件](/zh/notes/card-grading-station-verifiable-certificates)和[小团队的 Outbox 模式](/zh/notes/outbox-pattern-small-teams)。

## Regal 6 月做租赁 11 月做 ERP

Regal Global 从 6 月开始做一个租赁平台：租户、房东和中介共用同一套记录，每份租约都有一份签好的协议。

![Regal 租赁平台生成的租约协议](../../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

到了 11 月，它扩展成 Regal 的 ERP。我今年最忙的一天，也就是 11 月 16 日的 108 个 commit，大部分都花在它的佣金引擎上。任何改动上线前，都要先对照 25 个手工算好的例子跑一遍（[用 25 个黄金样例校验的佣金引擎](/zh/notes/commission-engine-golden-examples)）。

![Regal ERP 的销售列表](../../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## 健身馆和修车厂还有销售 agent

泰拳馆 Hercules 在 4 月加入，用前台的平板处理发票、配套和签到。

![Hercules 的配套价格](../../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

Cheng Yo Garage 是 10 月开始的，派工、司机动态和预约都放在同一个日历上。

![Cheng Yo Garage 的派工日历](../../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

11 月，我开始为一家车商的 WhatsApp 做 AI 销售 agent。在通过 220 个用例的上线关卡之前，它不会和任何真实买家对话（[AI 销售 agent 的 220 个用例上线关卡](/zh/notes/ai-sales-agent-eval-gate)）。

## 数字看不出来的

commit 算的是改动次数，不是工时。那 61 天里，有不少只是大会那一周的一行修复。如果今年安排得更好，压力测试应该在 9 月就跑，而不是开门前两天。

## 接下来

TCGKL 的财务系统已经上线，下一个是 HR。商家后台应该会扩展到摊位员工登录和结算单。至于 Mika，也就是那家车商的 WhatsApp 助手，等它通过完整的关卡后就会进入试运行。

## 接受新项目

twlworks 正在接 2027 年的项目：用来取代电子表格的内部工具、预约或付款流程，或者修好你手上已有的系统。如果你有这样的工作，欢迎[联系我](/zh/contact)。

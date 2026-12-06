---
title: "twlworks 2026 年度回顾：七场卡牌活动、两家评级实验室和一套 ERP"
description: "用客户项目回顾工作室的 2026：TCGKL 七场卡牌活动背后的平台、成交 RM 122,609 的拍卖之夜、两家评级实验室、一套物业 ERP 等等。"
tags: ["Year in Review", "Client Work", "Events"]
---

TCGKL Convention 2026 在 KLCC 的最后一晚，一场现场拍卖里 13 件拍品成交了 RM 122,609。出价者坐在会场里用手机出价，舞台大屏幕显示镜头下的拍品、当前价格和倒计时。那一晚跑的系统，是我今年花了大部分时间做出来的。

每年 12 月，音乐 app 都会送你一份 Wrapped 年度回顾。这是工作室的版本，只统计 GitHub 上客户项目的数据。一个 commit，就是对客户代码保存的一次改动。

## 数字一览

| | 2026（截至 12 月 6 日） |
|---|---|
| Commit 数 | 2,667（不算 merge commit 是 2,042） |
| 客户项目 | 17 个 |
| 至少有一个 commit 的天数 | 236 天 |
| 最长连续天数 | 61 天，9 月 28 日至 11 月 27 日 |
| 最忙的一天 | 11 月 16 日，108 个 commit |

10 月（567 个 commit）和 11 月（916 个）加起来就占了全年一半以上，大部分都是在为 TCGKL Convention 2026 做准备。

## TCGKL：七场卡牌活动背后的同一个平台

TCGKL 在吉隆坡一带办集换式卡牌活动，今年把 tcgkl.com 从零重建。项目是 TCGKL 的 Amir 在 1 月开的，他的团队也一起开发，所以下面写的是我负责的部分，不是整个平台。到了 12 月，我一共往里面合并了 321 批工作，是我今年遥遥领先的最大客户。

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

### Kokoro Card Fest：一部手机只做一件事

头三个月都在打底：活动页面、带时段的签名配套、Stripe 结账、预售、退款，还有网站的聊天助手 Kaylyn。

在 Sungei Wang Plaza 举办的 Kokoro Card Fest 是第一次真正的实战。在那之前，门口只有一个扫码器包办一切。开幕前一天，我把它拆成几个站点：签到、入场、出场、核对付款和打印单据，让每个义工的手机只负责一件事。

![Kokoro Card Fest 2026 的人潮，Sungei Wang Plaza](../../../src/assets/images/notes/2026-wrapped/event-kokoro-card-fest.webp)

### Card Mania：在柜台现场卖

Card Mania 在 MPAJ Convention Centre 办了三天，请来六位客座插画师。我的 5 月几乎都花在柜台上：现场来的买家可以当场预约签名，每一笔已付款的预约都会打印一张单据。集章活动（stamp rally）也第一次完整跑完一整场活动。

![Card Mania 2026 上，收藏家围在卡牌桌旁](../../../src/assets/images/notes/2026-wrapped/event-card-mania.webp)

### 7 月至 9 月：小型活动，和没人看见的工作

几场规模较小的活动（Central Market 的 KLAE、TRX 的 The Hobby Exchange、Empire City 的 Hexcon）让我有空做访客看不见的工作：给 TCGKL 做了 WhatsApp 发送通道，重整系统让手机 app 和网站共用同一套后台，还在 9 月 30 日一天内合并了八项安全修复。

![KLAE 1.0 的现场绘画，Central Market](../../../src/assets/images/notes/2026-wrapped/event-klae-live-painting.webp)

![The Hobby Exchange 的玩家，The Exchange TRX](../../../src/assets/images/notes/2026-wrapped/event-hobby-exchange.webp)

整个 9 月是 Yokai Tales，在 KL Tower 的 Sky Garden 展出 47 座妖怪雕塑。入场免费，所以网站要做的不是门票，而是作品展示和作品商店。

![KL Tower Sky Garden 的 Yokai Tales 展览](../../../src/assets/images/notes/2026-wrapped/event-yokai-tales.webp)

### 出价者用手机就能参与的拍卖行

TCGKL Auction House 在 Card Mania 开张。第一个拍卖房是 Amir 在 5 月做的，我加上了 4% 的平台手续费。

我在拍卖这块的大工程是在 10 月初，赶在 LahLahLand 成为第一个开拍卖房的外部主办方之前：

- 满场手机不停刷新现场页面，现在查数据库的次数少了很多。
- 得标者不付款时，拍品会转给第二高的出价者，但前提是价格高于底价。
- 外部主办方只能管理自己的拍卖房。单次出价上限是下一个最低出价的十倍（整体上限 RM 1,000,000），而且管理员不能出价。

出价者只需绑定一次付款卡，再扫描舞台屏幕上的 QR 就能加入。拍卖房的聊天由 Kaylyn 主持，但她说的每一句都是模板，用真实的拍卖数据填进去，所以她编不出不存在的价格或出价者。最后时刻的出价会让倒计时多加一分钟，落槌时系统直接从得标者保存的卡扣款。

![Sidsoot 的作品在大会舞台屏幕上竞拍中](../../../src/assets/images/notes/2026-wrapped/tcgkl-auction-sidsoot.webp)

![Yamuretsu 现场绘制的滑板板面，经过 34 次出价来到 RM 15,000](../../../src/assets/images/notes/2026-wrapped/tcgkl-auction-yamuretsu.webp)

### 大会当晚定住的倒计时

大会当晚还是抓到了一个 bug。拍品是靠每分钟跑一次的检查来结束的，所以舞台上的倒计时可能会定住最多 60 秒，才出现“Confirming winner”。在满场出价者面前，这看起来就像系统崩了。

我在活动期间把它修好了。现在拍品快结束时，系统会设一个闹钟，在结束后一秒触发，而每件拍品依然只会结束一次。

| 拍卖房 | 结束日期 | 拍品数 | 成交总额 |
|---|---|---|---|
| Card Mania 2026 | 5 月 24 日 | 2 | RM 3,999 |
| KLAE 1.0，Kurata So 现场绘画 | 7 月 19 日 | 1 | RM 5,555 |
| Yokai Tales | 9 月 6 日 | 2 | RM 6,888 |
| LahLahLand | 10 月 11 日 | 2 | RM 3,087 |
| TCGKL Convention 2026 | 11 月 8 日 | 13 | RM 122,609 |

### 大会

TCGKL Convention 2026 于 11 月 6 日至 8 日在 KLCC 举行，共有 14 位艺术家到场签名。我 10 月和 11 月大多花在这里：

- Kokoro Coins，一种活动专用的无现金货币，配套商家后台，摊位在那里收款。
- 网站支持英文、中文和马来文，一页一页地开放。
- Bid Wars by Collectr，在舞台上进行的现场猜价格游戏。
- 艺术家周边柜台，可以打印排队单；还有座位升级，可以升到更贵的签名配套。

这一年下来，平台一共订出了 10,000+ 个入场名额，在门口扫了 6,000+ 张 QR 通行证。

![TCGKL Convention 2026 的活动页面](../../../src/assets/images/notes/2026-wrapped/tcgkl-convention.webp)

其中三块我另外写了文章：[活动代币怎样做到每一枚都只入账一次](/zh/notes/cashless-event-coins)、[网站怎样加上中文和马来文而不用冒险一次上线](/zh/notes/phased-i18n-feature-flags)，以及[大会当天的彩排](/zh/notes/k6-load-testing-convention-day)，那次彩排在开门前两天打了 254,441 个请求。

最小的功能是集章活动：在每个摊位扫一个 QR，集齐一整套，就能领奖。计数器显示已经领走了 984 份奖品。

![集章活动页面，显示已领取 984 份奖品](../../../src/assets/images/notes/2026-wrapped/tcgkl-stamp.webp)

### 大会之后：一半的数据库账单来自一次很慢的查找

大会结束后，我发现数据库一直全天候满负荷运转，大约占了 TCGKL 数据库账单的一半，可实际上每秒只做几件小事。原因出在邮件系统：每收到一次邮件状态更新，就要把整个邮件历史从头翻一遍，而这部分占了 941 MB 数据库里的 691 MB。就像一本没有索引的账簿，为了找一张收据要一页一页地翻。加了一个索引之后，数据库在闲置时又能休眠了。

付款现在有一个开关，TCGKL 可以从 Stripe 换到 HitPay，HitPay 也支持会场的 DuitNow QR。周边商店 Kokoro Says YES 赶在年终特卖上线，有组合套装、优惠券，并通过 EasyParcel 寄送到 29 个国家。

## Aerograding 和 MAG：两家评级实验室

Aerograding 负责把卡送到 PSA、CGC、Beckett、TAG 或 MAG 评级。它的现场收件柜台接受五种付款方式，付款确认之前，一张卡都不会离开。

![Aerograding 的现场收件画面](../../../src/assets/images/notes/2026-wrapped/aerograding-walkin.webp)

MAG 则是自己评级。评级员打四项分项分数（subgrade），每个评分都要经过第二个人检查，之后才会产生证书编号。之后任何人扫一下评级盒（slab），就能查看它的证书。MAG 在 8 月上线，两个月内接了 150+ 张订单。

![MAG 的评级工作站，有四项分项分数](../../../src/assets/images/notes/2026-wrapped/maggrading-station.webp)

![MAG 的公开证书查询](../../../src/assets/images/notes/2026-wrapped/maggrading-verify.webp)

更多内容可以看[为什么评级证书绝不能“查无此号”](/zh/notes/card-grading-station-verifiable-certificates)和[邮件服务商出问题时，客户邮件怎样不丢](/zh/notes/outbox-pattern-small-teams)。

## Regal：6 月做租赁，11 月做 ERP

Regal Global 从 6 月开始做一个租赁平台：租户、房东和中介共用同一套记录，每份租约都有一份签好的协议。

![Regal 租赁平台生成的租约协议](../../../src/assets/images/notes/2026-wrapped/regal-agreement.webp)

到了 11 月，它扩展成 Regal 的 ERP。我今年最忙的一天，也就是 11 月 16 日的 108 个 commit，大部分都花在它的佣金计算上。任何改动上线前，都要先对照 25 个手工算好的例子核对一遍（[费率改了，佣金怎样依然算得对](/zh/notes/commission-engine-golden-examples)）。

![Regal ERP 的销售列表](../../../src/assets/images/notes/2026-wrapped/regal-erp-sales.webp)

## 一家健身馆、一间修车厂和一个销售助手

泰拳馆 Hercules 在 4 月加入，用前台的平板处理发票、配套和签到。

![Hercules 的配套价格](../../../src/assets/images/notes/2026-wrapped/hercules-pricing.webp)

Cheng Yo Garage 是 10 月开始的，派工、司机动态和预约都放在同一个日历上。

![Cheng Yo Garage 的派工日历](../../../src/assets/images/notes/2026-wrapped/chengyo-calendar.webp)

11 月，我开始为一家车商的 WhatsApp 做 AI 销售助手。在通过 220 段测试对话之前，它不会和任何真实买家对话（[这个助手怎样取得上线资格](/zh/notes/ai-sales-agent-eval-gate)）。

## 数字看不出来的

commit 算的是改动次数，不是工时。那 61 天里，有不少只是大会那一周的一行修复。如果今年安排得更好，大会当天的彩排应该在 9 月就跑，而不是开门前两天。

## 接下来

TCGKL 的财务系统已经上线，下一个是 HR。至于 Mika，也就是那家车商的 WhatsApp 助手，等它通过完整测试后就会进入试运行。

## 接受新项目

twlworks 正在接 2027 年的项目：用来取代电子表格的内部工具、预约或付款流程，或者修好你手上已有的系统。如果你有这样的工作，欢迎[联系我](/zh/contact)。

---
title: "卡牌评级软件：从收卡到人人都能验证的证书"
description: "一张卡在两套评级系统里的旅程：只能往前走的状态机，以及为什么一个作废的证书编号，几年后依然必须查得到。"
tags: ["PostgreSQL", "TypeScript", "State Machines", "System Design"]
---

在卡展上，买家拿手机扫一下评级后 Pokémon slab（评级封壳）上的 QR code，再决定要不要付钱。这一扫可能发生在评级三年之后，那时早就没人记得这张卡了。页面上写的东西必须是真的，而且这个页面必须存在。

这块 slab 的两边，我都写过软件。在马来西亚的评级公司 MagGrading（MAG），我做的是生成证书的员工 app。在 AeroGrading，一个替收藏家把卡送去 PSA、CGC、Beckett 和 MAG 的 walk-in 柜台，我做的是逐张卡的追踪和送评批次（grader batches）。两边都用一个只能往前走的状态机（state machine）来管理卡，而 MAG 多了一条硬规定：生成过的证书编号，永远不会再变成“not found”。

![MAG 证书的状态机：收卡与评分、第二人复核、分配证书编号、封壳 slab；被作废或退回的卡，编号会由 trigger 复制到 retired_certs，并且可以重新开启、退回评分阶段；公开验证页面对有效证书回答 OK，对已退役的编号回答 VOIDED](../../../src/assets/images/notes/card-grading-station-verifiable-certificates/cert-lifecycle.zh.webp)

## 目录

- [两套系统管同一张实体卡](#两套系统管同一张实体卡)
- [阶段只能往前走](#阶段只能往前走)
- [每次移动都要确认](#每次移动都要确认)
- [证书编号是一份公开契约](#证书编号是一份公开契约)
- [自动补全只取已验证的卡](#自动补全只取已验证的卡)
- [每晚检查卡住的卡](#每晚检查卡住的卡)
- [取舍和我会改的地方](#取舍和我会改的地方)

## 两套系统管同一张实体卡

在 AeroGrading，卡先在柜台的 iPad 上登记、拍照，再放进一个批次（batch），一个批次就是寄给一家评级公司的一个包裹。卡会在海外待上几个星期甚至几个月，回来时已经变成一块 slab。

在 MAG，卡是评级工作台上的工作单位：收卡、录入分数、第二人复核、分配证书编号、封壳、拍 slab 照片。评级员录入四个整数副分（centering、corners、edges、surface，即居中、四角、边缘、表面），最终分数由这四个副分推算出来。证书编号只有在分数通过复核之后才会存在。如果某个站点允许操作员批准自己打的分数，这个批准一定会写进审计日志（audit log）。

## 阶段只能往前走

AeroGrading 的第一版系统，每次到店（visit）只有一个状态。一旦有些卡送去 PSA、有些卡留下来做修复，这套设计马上就崩了。重写之后，每张卡都有自己的阶段（stage），而这次到店的状态取决于最慢的那张卡。早期版本还少了 `graded` 这一步，所以“mark back”会直接从 `at_grader` 跳到 `ready`，卡明明还在海外，系统却发出了“ready to collect”（可以取卡）的 WhatsApp 消息。

“只能往前”的规则写在 `WHERE` 子句里，历史记录则根据实际移动了的行来写：

```ts
const STAGE_ORDER: CardStage[] = [
  "received", "restoring", "pending_grade",
  "at_grader", "graded", "ready", "collected",
];

const moved = await db
  .update(submissionItems)
  .set({ stage: args.stage, stageChangedAt: new Date() })
  .where(and(
    inArray(submissionItems.id, args.itemIds),
    or(isNull(submissionItems.stage),
       inArray(submissionItems.stage, stagesBefore(args.stage))),
  ))
  .returning({ id: submissionItems.id, submissionId: submissionItems.submissionId });
// 每个 `moved` 行插入一条历史记录，然后重新计算每个 submission 的状态
```

两个员工可能同时在同一张卡上按按钮。条件放在 `UPDATE` 里，就由 Postgres 来裁决，竞态（race）不可能把卡往回推。往回走是另一个独立、有名字的操作：admin 可以撤销误按的“Arrived”，但必须填写原因。

## 每次移动都要确认

员工反映，有时只按一下，卡就变成“ready to collect”了。看阶段历史就知道原因：iPad 上的每个移动按钮，按下后会在原位换成下一个阶段的按钮，所以双击就执行了两次移动。有两个批次在四到五秒内，从已寄出直接跳到了可取卡。

做一个撤销提示（undo toast）是行不通的，因为一次移动可能会发 WhatsApp 消息，也可能涉及结算款项。所以现在每个一键移动都要经过 `ConfirmMoveButton`：它会显示从哪个阶段移到哪个阶段、客户会不会收到消息，并且在移动完成之前一直保持打开，按钮保持禁用。代价是多按一下，我会保留它。

十一月底的一次记录审计又加了一道防线。有几十张 PSA 的卡被标记为已寄回，但 PSA 那边说卡还在他们手上。现在“Arrived”会检查每张卡最后的评级公司状态，如果评级公司还没完成就拒绝执行，除非员工填写原因，这个原因会写进阶段历史和审计日志。我保留这个手动覆盖（override），是因为当时有一家评级公司的同步挂掉了。

## 证书编号是一份公开契约

MAG 的证书编号是 `MAG-` 加八位数字，按顺序递增，永不重复使用。slab 上印着这八位数字，还有一个打开 `/card/<cert>` 的 QR code。编号一旦激光雕刻上去，就会出现在各种照片和 eBay listing 里。

取 sequence 值的调用放在一个带条件的 `UPDATE` 里，所以还没批准、或者已经有编号的卡，不会消耗任何 sequence 值：

```sql
UPDATE cards
SET cert_number = next_cert_number(),  -- 'MAG-' || lpad(nextval(...), 8, '0')
    cert_status = 'issued', void_reason = NULL, voided_at = NULL
WHERE id = $1 AND status = 'approved'
  AND cert_number IS NULL AND removed_at IS NULL
RETURNING cert_number;
```

每次生成编号都会写一行 `cert_assigned` 审计记录。作废时，无论是 admin 填写原因手动作废，还是在退款或争议败诉后自动作废，那一行和编号都会保留下来，公开页面则显示“CERTIFICATE VOIDED”。

问题出在一个 trigger 上：`clear_cert_on_regression`。当卡退回到 `approved` 之前的状态时，它会把 `cert_number` 设成 null。验证查询只查 `cards`，所以一个被抹掉的编号会返回“not found”，而这个编号其实还印在 slab 上。在买家看来，这就是假货。修复的做法是保留这个 trigger，但把它抹掉的东西记录下来：

```sql
IF OLD.cert_number IS NOT NULL
   AND NEW.cert_number IS NOT DISTINCT FROM OLD.cert_number
   AND NEW.status NOT IN ('approved', 'encased') THEN
  INSERT INTO retired_certs (cert_number, card_id, card_name, game_category, reason)
  VALUES (OLD.cert_number, OLD.id, OLD.card_name, OLD.game_category,
          CASE WHEN OLD.cert_status = 'voided' THEN OLD.void_reason
               ELSE 'regressed to ' || NEW.status END)
  ON CONFLICT (cert_number) DO NOTHING;
  NEW.cert_number := NULL;
END IF;
```

同一个 migration 也从审计日志里补回（backfill）了三个已经丢失的编号。现在查询找不到时会 fallback 到 `retired_certs`，对已退役的编号返回 `voided`，永远不会返回 `not-found`。输入会先做标准化，所以 `MAG-00098765` 和单纯的 `00098765` 会找到同一张卡。另外还有一个 reopen endpoint，可以把作废的卡移回 `pending_grade`，等到批准时，它会拿到一个新编号。

## 自动补全只取已验证的卡

工作台会根据以前录入的卡，自动建议卡名、系列（set）和卡号。结果一张处理中、或者后来被作废的卡上的错字，就扩散到了其他订单。现在只有已验证的卡才会进入 typeahead（自动补全）：状态是 `approved` 或 `encased`、有证书编号、没有作废、没有被移除。这只是一段 SQL 片段，population report（数量统计报告）也用同样的四个条件。正在工作台上处理的订单，仍然能看到自己的草稿，并标上“This order · not verified”，这样一张订单里有十张同一版本（printing）的卡，就不用把同样的资料打十次。

## 每晚检查卡住的卡

那次审计还发现了几种情况：有订单超过了评级公司的期限，有取件请求没人看到，有 slab 已经寄回却从来没被标记，还有卡在评级公司那边却没有订单号。app 只记录员工点了什么，却没有任何东西去对照评级公司、银行或货架上的实际情况。

现在有一个 Needs chasing 页面，列出在评级公司那边、需要有人跟进的卡。一个 GitHub Actions workflow 会在马来西亚时间 01:00 跑十项检查，每次运行的结果都存进 `nightly_check_runs`。只要任何一项的数量比上一次多，就会用 email 通知店里，同时发到 Sentry。我只在数量增长时报警，因为原有的积压已经算过了；而且每晚都收到同样的警报，不出一个星期大家就会无视它。

## 取舍和我会改的地方

把证书编号设成 null 是个错误的默认做法。`retired_certs` 算是补上了这个洞，但任何会流出公司的标识符，在生成那天就应该有一份 append-only（只追加）的记录。这次 backfill 之所以能成功，只是因为编号的生成和作废从一开始就有审计记录。

另外，一行卡片记录承载了好几段证书的生命周期。作废会在卡上留下 `cert_status = 'voided'`，所以如果生成编号的 `UPDATE` 里没有那段重置，重新评级的卡会拿到一个新编号，验证页面却显示 VOIDED。如果当初有一张 certificates 表，每个生成的编号一行，这两个 bug 都能避免。

`next_cert_number()` 和它的 sequence 有一段时间是直接套用到 production 上的，从来没有 commit，所以如果用 migration 重建数据库，分配证书编号的功能就会坏掉。后来的一个 migration 重新声明了它们，但没有重置 sequence。

跟进规则只是一个估算：寄出日期，加上以工作日计的处理时间乘以 7/5，再加 14 天运输时间。一家评级公司如果按它自己的标准算是慢了，就会显示为逾期。这本来就是目的，但噪音不小。

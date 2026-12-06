---
title: "用 25 个 golden example 校验的佣金引擎"
description: "我怎样把 ERP 的佣金引擎写成纯函数：每次计算连同输入快照一起保存，费率改了也动不到旧记录，再用 25 个手算样例当作规格。"
tags: ["TypeScript", "PostgreSQL", "Testing", "Architecture"]
---

中介谈成一笔房产买卖，中介费进账。这笔钱要分给成交的中介本人（按他的等级定比例），还要分给他上面好几代的 upline。到了明年，财务改了费率。如果系统拿今年的费率去重算去年的成交，已经发出去的佣金就和记录对不上，谁也说不清哪个数字才是对的。

我替 Regal Global 的 ERP 做佣金引擎时，就是冲着这个问题去设计的。下文所有费率和金额都只是举例，不是 Regal 的真实数字。

![从已登记的成交到纯函数 calculate 的流程，用 25 个 golden example 校验，再经过 hash 校验的确认步骤保存一次佣金计算，最后由第二个人完成付款凭单](../../../src/assets/images/notes/commission-engine-golden-examples/commission-flow.zh.webp)

## 引擎是一个纯函数

模块规划里排在第一的原则是：`calculate(input) -> lines`，不碰数据库、不读时钟、不用浮点数，这样才能做穷尽式测试。金额一律用整数 sen（仙）表示，费率用千分之一个百分点做单位，所以 12.5%写成 `12_500`。

所有跟日期有关的事实，都在引擎运行之前定好：成交日期当天中介属于哪个团队、当天生效的是哪个版本的 ladder（等级阶梯）、哪些 upline 当时还在职、还持有执照。`server/commission.ts` 从数据库读出这些，再以普通值的形式交给引擎。

核心循环：

```ts
const distributable = input.grossSen - input.sstSen - input.externalsSen;
// ... seller line at sellerPct, rates and gap ceiling picked by seller level
for (let t = 0; t < Math.min(rates.length, input.uplines.length); t++) {
  const u = input.uplines[t];
  lines.push(line(u.agentId, "tier", rates[t], t + 1));
  paidPct += rates[t];
  if (gapPaid) continue;
  const uplinePct = levelTotal(ladder, payLevelIndex(ladder, u.lifetimeSen, u.levelPct));
  if (uplinePct > sellerPct) {
    gapPaid = true; // only the first higher upline earns a gap
    const gap = Math.min(uplinePct, ceiling) - sellerPct;
    if (gap > 0) lines.push(line(u.agentId, "gap", gap, t + 1));
    paidPct += Math.max(gap, 0);
  }
}
if (paidPct > ladder.capPct) throw new CommissionError("CAP_EXCEEDED");
return finish(distributable, lines); // the company keeps the remainder
```

每一代 upline 都能拿一笔按代计算的 override 佣金，比例取决于成交中介的等级。第一个等级比成交中介高的 upline，还可以拿两级之间的差额（gap），但有上限。ladder 编辑器会拒绝保存那种在最坏情况下可能突破自身封顶（cap）的 ladder。

`line` 这个 helper 会把每笔金额向下取整到 sen，零头归公司。我最初的版本用的是四舍五入，直到一次独立审查发现，这样可能让一笔交易超出封顶一两 sen。

## 保存每次计算时连输入一起存

每次计算都存成一个 run，run 把输入和结果放在一起：

```sql
CREATE TABLE erp_commission_runs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id     uuid NOT NULL REFERENCES erp_sales(id) ON DELETE RESTRICT,
  version     integer NOT NULL,
  status      varchar(20) NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'superseded', 'reversed')),
  input       jsonb NOT NULL,       -- 完整的引擎输入
  input_hash  varchar(64) NOT NULL, -- 该输入的sha256
  -- ladder_version_id, distributable, company_amount, ended_at ...
  UNIQUE (sale_id, version)
);

-- 每笔成交最多只有一个active的run。
CREATE UNIQUE INDEX erp_commission_runs_one_active
  ON erp_commission_runs (sale_id) WHERE status = 'active';
```

`input` 这一栏就是快照：财务按下 Confirm 那一刻的费率、ladder 和 upline 链，原封不动。因为引擎是纯函数，`calculate(run.input)` 永远会算出同样的佣金明细。

财务会先看到预览，预览会返回它那份输入的 hash。按 Confirm 时，系统在锁住这笔成交那一行的情况下重新组装输入，hash 不一致就拒绝，确保存下来的明细就是财务看过的那一份。

## 更正就是新增一行

佣金明细永远不修改、不删除。重算时，旧的 run 标记为 `superseded`，再插入下一个版本。作废一笔成交时，它的 run 标记为 `reversed` 并写明原因。累计总额和待发余额只统计 `active` 的 run，所以旧明细原地保留，只是不再计入。业务上没有 clawback（追回佣金），所以我没有做负数的冲销明细。

人工更正放在另一张表，记录带正负号的调整金额，每笔都要写原因，而且谁都不能调整自己的佣金。

## 用 golden example 当规格

这个引擎先有规格，后有代码。我根据客户的营销计划简报把规则整理成文，分两轮发了 42 个编号问题过去。客户看不懂某个问题时，我就改写成一个以令吉计算的实例，换回一句话的答复。

这些答复变成了 `fixtures/golden.ts` 里的 25 个 golden example（标准样例）。每个样例都有标题、出自哪条规则或哪个问题、一份输入，以及预期的确切明细和公司所得：

```ts
{
  id: "G01",
  title: "Seller on the bottom step, two uplines",
  source: "Worked example from the client",
  input: deal({ grossSen: rm(10_000), uplines: up(0, 0) }),
  expected: {
    lines: [["S", "seller", null, 4500], ["U1", "tier", 1, 400], ["U2", "tier", 2, 200]],
    companyRm: 4900,
  },
},
// engine.test.ts还会检查每一sen都有着落
expect(paid + r.companySen).toBe(r.distributableSen);
```

金额以令吉表示，跟财务的写法一致。预期会失败的样例则带上错误代码，例如 `CAP_EXCEEDED`。另外还有一个 property test（属性测试）随机生成 2,000 笔交易；整个引擎测试文件共 37 个测试，大约 120 ms 跑完。

25 个样例里，只有两个的金额是客户给的。另外 23 个是我按双方确认的规则手算出来的。财务对全部 25 个签字确认之前，这个功能仍然不能上线。

## 每笔发放都要两个人经手

只有在 Regal 收齐这笔成交的款项之后，才能提出佣金申请。财务把每笔申请放进一张付款凭单（payment voucher），再由另一个人完成。endpoint 之外还有一道 check 约束 `completed_by IS NULL OR completed_by <> created_by` 兜底。如果完成凭单的人正是这张凭单要付钱的中介，endpoint 也会拒绝。

## 如果重来我会怎么做

golden example 只能测到我想得到要放进去的情况。引擎合并的当天，我发现它只根据累计佣金来判断中介的等级，结果那些在启用时设定等级、或靠晋升升级的中介，都被按最低一级发钱。25 个样例全都是从累计佣金推算等级，所以 25 个全过了。修复（commit `6238df5`）改成取两者中较高的那个。现在的我会为引擎读取的每个字段都写一个 golden example，可选字段也不例外。

下次我也会请客户先自己算几个难的案例，这样我们比对的是两份独立的答案，而不是一个人审批另一个人的答案。

第一版 `resolveLadder` 读取的是成交中介当前所在的团队，后来我改成读成交日期当天的团队。凡是要问“这个人属于哪个组”的规则，从第一天起就该带上日期。

已完成的付款凭单目前仍然没办法撤销，因为财务还没定好这部分的规则。

## 如果你也在做类似的系统

- 调用引擎之前，先把所有跟日期有关的事实定下来，以普通值的形式传进去。
- 用整数的最小货币单位，每条明细向下取整，并断言明细加上余数等于总额。
- 两人经手的规则除了在 endpoint 检查，也要用数据库约束强制执行。

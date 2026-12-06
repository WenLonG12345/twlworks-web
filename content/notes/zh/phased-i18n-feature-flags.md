---
title: "分阶段翻译一个线上网站：flag、backfill，再把 flag 删掉"
description: "我怎样为 TCGKL 正在运行的 Next.js 网站加上中文和马来文：按页面放行的 allowlist、按字段存储的数据库翻译（没有翻译就回退英文）、一次 backfill，以及会过期的 flag。"
tags: ["i18n", "Next.js", "Feature Flags", "PostgreSQL", "TypeScript"]
---

TCGKL 在吉隆坡办集换式卡牌展会，公开网站原本只有英文。这次计划的目标，是让网站在中文和马来文搜索里也排得上名。时机很不巧：离展会只剩一个星期左右，同一个 codebase 那个星期还要上线赠票（gift ticket）的修复、一个 upsell 和几封 newsletter，所以开一条大型翻译分支根本不可能。

我把工作拆成几个阶段，全部放在 `i18n_public` 这个 flag 后面，然后在它进入 production 之前就把它删掉了。三个星期后，我又一次清掉另外 11 个过时的 flag，还加了一个测试：临时 flag 超过期限还活着，测试就会失败。

![/zh 或/ms 请求的流程图：不在 LOCALIZED_PATHS 上的路径会被 307 转去英文页；在清单上的路径用 messages/zh.json 渲染 UI 文字，载入缓存里的英文数据行，再逐个字段换上翻译，前提是该字段的 source_hash 仍然和英文原文对得上](../../../src/assets/images/notes/phased-i18n-feature-flags/request-flow.zh.webp)

## 目录

- [上线的整体思路](#上线的整体思路)
- [Phase 1：用 flag 控制路由](#phase-1用-flag-控制路由)
- [Phase 2：一页一页翻译 UI 文字](#phase-2一页一页翻译-ui-文字)
- [Phase 3：翻译数据库内容](#phase-3翻译数据库内容)
- [用 backfill 补翻旧内容](#用-backfill-补翻旧内容)
- [提早删掉 flag](#提早删掉-flag)
- [让 flag 会过期](#让-flag-会过期)
- [取舍与我会改的地方](#取舍与我会改的地方)

## 上线的整体思路

这个 app 用的是 Next.js 加 next-intl v4，支持英文、简体中文和马来文（Bahasa Malaysia）。我在 `docs/i18n/implementation.md` 里写了一份只追加、不改动的决策日志。计划里有三项在一天之内就被推翻，日志里都写明了原因。

几个阶段依次是：先做路由，加一个试点页面；接着翻译所有公开页面的 UI 文字；然后是数据库内容；最后正式上线（带 hreflang 的 sitemap，加上 Search Console 检查）。

有两个 URL 上的决定，影响了后面所有的做法。第一，英文保持不加前缀（`localePrefix: "as-needed"`），所以现有的 URL 一个都没变。第二，不做语言检测，也不用语言 cookie：爬虫根本不发 `Accept-Language`；检测语言的重定向会和“未翻译页面转回英文”的重定向绕成死循环；而每个响应都带 `Set-Cookie` 的话，Cloudflare 就不会缓存这些页面。用户要换语言，就用语言切换器自己选。

## Phase 1：用 flag 控制路由

所有页面都搬到了 `app/[locale]/(main)/` 下面。那个 commit 动了 438 个文件，几乎全是改名。真正的改动是 proxy 里的一条规则，决定 `/zh` 或 `/ms` 前缀能不能留下来：

```ts
// apps/web/src/proxy.ts (phase 1, simplified)
const { locale, path } = splitLocale(request.nextUrl.pathname);

if (
  locale &&
  (locale === DEFAULT_LOCALE ||
    !isLocalizedPath(path) ||
    !(await isFeatureEnabled("i18n_public")))
) {
  const url = request.nextUrl.clone();
  url.pathname = path; // /zh/contact -> /contact
  return NextResponse.redirect(url);
}
```

这个 flag 除了 production，其他环境一律默认开启，所以 beta 马上就能看到中文和马来文页面。hreflang 我是由 proxy 以 HTTP `Link` header 发出去的，而不是用 `<link>` 标签，因为静态页面会在 build 的时候把 flag 当下的值直接写死在 HTML 里。

`LOCALIZED_PATHS` 一开始只有 `["/contact"]`。`/zh` 或 `/ms` 下面任何不在清单上的路径，都会被 307 转去英文版，所以 Google 永远不会收录翻译到一半的页面。

## Phase 2：一页一页翻译 UI 文字

从 10 月 29 日晚上的路由 commit，到隔天下午上线，中间大约有 40 个 `(i18n)` commit，差不多每个页面或每组组件一个。到上线时，`en.json` 里一共有 2,252 条字符串，分布在 44 个 namespace 里。

每个页面都照同一套步骤来：把字符串搬进一个 namespace，把 `next/link` 换成会处理语言的 `Link`，翻译 metadata，按语言格式化日期，最后把路径加进 `LOCALIZED_PATHS`。最后这一步就是每个页面各自的发布开关。一个页面可以在代码里已经全部翻好，却依然只用英文响应。

如果 `zh.json` 或 `ms.json` 缺了 `en.json` 里的某个 key，或者漏掉了某个 ICU 参数，有一个单元测试就会失败。缺了的 key 在线上页面会直接显示成它的路径（`Contact.title`），而这种 bug 是不会有人回报的。日志里记了一个我很喜欢的坑：永远不要用 `aria-label` 的文字去选 DOM 节点，因为这些 label 现在都被翻译了。改用 `data-*` 属性。

## Phase 3：翻译数据库内容

活动介绍、FAQ 和艺术家简介都是管理员用英文写的，而且会改。我不想让管理员每样都写三个版本，所以交给机器翻译（Ollama Cloud，WhatsApp 助手本来就在用），管理员也可以手动修改任何一个字段。

翻译全部存在同一张 `content_translations` 表里，以实体类型、实体 id、语言和字段作为 key。每一行都存了一个 `source_hash`，对应它所翻译的那段英文，还有一个 `source`，值是 `machine` 或 `edited`。这层覆盖（overlay）在 Redis 缓存之后才执行：

```ts
// packages/core/src/server/translations/content.ts (simplified)
if (!locale || locale === "en" || rows.length === 0) return rows;
let stored;
try {
  stored = await loadStored(entityType, rows.map((r) => r.id), locale);
} catch (err) {
  Sentry.captureException(err, { tags: { op: "translations_read" } });
  return rows; // translation must never break a public page
}
return rows.map((row) => {
  const next = { ...row };
  for (const [field, kind] of fieldsOf(entityType)) {
    const source = sourceText(row[field]);
    const t = stored.get(row.id)?.[field];
    if (!source || !t || t.sourceHash !== sourceHash(source)) continue;
    next[field] = kind === "faq" || kind === "schedule" ? JSON.parse(t.value) : t.value;
  }
  return next;
});
```

整个回退策略就靠这个 hash 检查。管理员一改英文，存着的中文就对不上了，那个字段会显示英文，直到有人重新翻译为止。过时的翻译永远不会出现。缓存只存英文，cache key 就完全不用改，代价是每个 zh/ms 请求多一次小小的读取。

写入那一边，模型的回复会被严格检查：只要有 key 缺失或是空值，就直接 throw，什么都不写入。ID、时间和营业时间永远不会送进模型，prompt 里也列明了哪些不要翻译（品牌、卡牌和艺术家的名字、场地、价格、日期）。每个实体都有一个给管理员用的 Translations 面板，机器翻译会跳过手动修改过的字段，除非强制执行。

## 用 backfill 补翻旧内容

现有的内容需要一个脚本来处理。它调用的是和管理员按钮同一个 `generateTranslations` service，默认只做 dry-run，绝不会强制覆盖手动修改，只要有任何一项失败就以非零状态退出。因为新不新鲜是由 `source_hash` 判断的，重跑只会处理缺少或过时的字段。这一点很早就派上用场：第一批 FAQ 翻译把内文里的链接弄丢了，修复的办法就是加上 `--only event --force` 重跑。

10 月 30 日在 beta 跑了一次，翻译了 54 笔记录，0 失败。production 那一次要等 beta 抽查过、并且明确点头之后才会跑。

## 提早删掉 flag

这个 flag 在 10 月 29 日 21:54 加进去，隔天早上 11:24 就拿掉了。第一次把 phase 1 推上 `main` 时，里面已经包含了删掉 flag 的改动，所以 `i18n_public` 从来没有在 production 跑过。

理由都很实际。语言切换器是在客户端读取 flag 的，所以在静态页面上它会慢半拍才跳出来。每发一个 hreflang header 都要查一次 flag。而按页面放行的 allowlist 本来就在做 kill switch 的工作，粒度还更细。Phase 3 上线时也没有加原本计划的 flag，理由一样：只有管理员生成了翻译，翻译才会出现。

代价我也写下来了。合并到 `main` 就等于上线，所以母语者审阅只能卡在合并这一关，没有开关可以靠。

## 让 flag 会过期

这里大部分 flag 都没那么短命。到 11 月 24 日，管理后台已经有 22 个开关。`ticket_gifts` 和 `intl_upsell` 当初是为一场 11 月 8 日就结束的展会默认开启上线的，之后从来没有被覆盖过：成了没人会去切换的永久 `if` 分支。

我在一个 commit 里退役了 11 个 flag，并且改了类型，让临时 flag 不能没有结束日期：

```ts
type FlagLifetime =
  | { kind: "ops" } // permanent kill switch, kept on purpose
  | { kind: "release" | "campaign"; expiresAt: string }; // YYYY-MM-DD

// feature-flags.test.ts
it("has no temporary flag past its expiresAt", () => {
  expect(overdueFeatureFlags()).toEqual([]);
});
```

这个测试读的是真实时钟，所以某个 flag 的日期一过，隔天整套测试就会变红。这时候要么删掉 flag、保留胜出的那个分支，要么写明理由把日期往后推。不允许为了躲过检查就把 flag 标成 `ops`。管理后台也会在每个 flag 下面显示它的移除日期。

## 取舍与我会改的地方

要把页面从 allowlist 拿掉得 deploy 一次，所以真的出事时，只能 revert 代码，或者新加一个 `ops` 开关。这一点我接受。

页面可能会中英混杂。就算有些数据库字段回退成英文，每个已翻译的页面依然保留 hreflang，因为页面的外框（chrome）无论如何都已经翻译好了。

hash 回退的做法是对的，只是有时很烦人。节目表里的拍卖时段从 20 分钟改成 15 分钟时，交接说明就得特别提醒：如果只保存英文，zh/ms 的时间表就会被隐藏，直到重新翻译为止。

过期机制本来应该最先做。我认真想过的那个 flag 活不到 14 小时，没人想过的那些反而一直留到大扫除才被清掉。如果重来一次，`kind` 和 `expiresAt` 第一天就会是必填的。

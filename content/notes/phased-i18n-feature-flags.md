---
title: "Adding Chinese and Malay to a Live Website, One Page at a Time"
date: "2026-11-26"
description: "How TCGKL's site gained Chinese and Malay a week before its convention: pages went live only when fully translated, and stale translations never show."
tags: ["Translation", "SEO", "Events", "Website"]
coverImage: "/images/notes/phased-i18n-feature-flags.png"
---

TCGKL runs trading card conventions in Kuala Lumpur, and its public site was English-only. The plan was to show up in Chinese and Malay Google searches too. The timing was bad. The convention was about a week away, and the same week the team was shipping gift-ticket fixes, an upsell and newsletters. One big translation launch was off the table, so the work went out a page at a time while the rest of the site kept changing around it.

## Nothing that already worked had to change

Every existing English link stayed exactly as it was, so nothing shared, bookmarked or already in Google broke. Chinese and Malay pages got their own addresses next to them.

![TCGKL's home page in Chinese, at its own /zh address](../../src/assets/images/notes/phased-i18n-feature-flags/tcgkl-home-zh.webp)

The site also doesn't guess a visitor's language. Guessing confuses search engines, and it would have stopped pages being cached for speed. People pick a language with a switcher at the top of the page.

## A page goes live only when it is fully translated

A half-translated page is worse than an English one. A missing piece of text doesn't even show as a blank. It shows as its internal label, something like "Contact.title", right on the live page, and nobody ever reports that kind of bug.

So the site keeps a list of translated pages, which started with just Contact. Ask for the Chinese or Malay version of a page that isn't on the list, and you get the English page, so Google never sees a half-translated one. Adding a page to the list was its release.

Between the evening of 29 October and launch the next afternoon, about 40 small changes went out, roughly one per page. By launch the site held 2,252 pieces of text in each language, and an automatic check refuses any change where the Chinese or Malay is missing one.

## Admins write English once

Event descriptions, FAQs and artist bios are written by TCGKL's admins, and they change often. Admins write English, a machine translates it, and they can correct any field by hand. A machine run never overwrites a hand correction unless someone asks it to.

Times and opening hours are never sent to the machine, and it is told to leave brand, card and artist names, venues, prices and dates alone. If its answer comes back with anything missing, nothing is saved.

## An out-of-date translation never shows

Each translation remembers which English text it was made from. When an admin edits the English, the old Chinese no longer matches, so that one field shows English until someone translates it again. Visitors may see a line of English on a Chinese page. They never see Chinese that says something the English no longer says. And if the translations can't be loaded at all, the page shows English rather than breaking.

That rule is correct and sometimes annoying. When the auction slots in the programme changed from 20 minutes to 15, the handover note had to warn that saving only the English would hide the Chinese and Malay schedule until it was re-translated.

## Translating what was already there

Existing content needed one bulk run. It never overwrites a hand edit and only touches fields that are missing or out of date, so it is safe to run twice. That mattered early: the first FAQ translations lost their links and had to be redone. The run on the test site on 30 October translated 54 records with 0 failures, and the live run waits for a spot-check and an explicit go-ahead.

## The on/off switch that lived 14 hours

The plan put the whole project behind an on/off switch in the admin panel. It went in at 21:54 on 29 October and came out at 11:24 the next morning. It never reached the live site.

It caused more trouble than it saved. The language switcher appeared late on some pages because it had to check the switch first, and the list of translated pages already did the same job, page by page.

The cost was real. With no switch, putting the code live was the launch, so the native-speaker review had to happen before that, not after.

## Temporary switches now come with an end date

Most switches didn't go so quickly. By 24 November the admin panel had 22. Two were for gift tickets and an upsell built for a convention that ended on 8 November. They had been on ever since and nobody had touched them.

I retired 11 switches in one go and changed the rules. A temporary switch now needs an end date, shown under it in the admin panel. The day after that date, the automatic checks fail until someone removes the switch or moves the date with a reason. Emergency switches kept on purpose are marked permanent, and that label can't be used to dodge the check.

The switch I planned carefully lived under 14 hours. The ones nobody planned stayed until a clean-up. Starting again, I'd require the end date from the first switch.

## If you want your site in more languages

- Ask your developer to keep every existing English link unchanged. Those links are what Google already ranks.
- Release one page at a time, and make an untranslated page show English, never a mix or a raw label.
- When the English changes, the old translation should hide itself until it's redone. A stale price or time in Chinese is worse than English.
- Give every temporary on/off switch an end date, and have someone check the list after each event.

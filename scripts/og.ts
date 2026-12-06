// Renders the Open Graph images into public/: the site-wide card (en + zh) and one card per case
// page (en + zh). Run `bun run og` after adding or changing a case; the PNGs are committed.
// Needs Google Chrome installed locally (macOS path below, or set CHROME).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import en from "../messages/en.json";
import zh from "../messages/zh.json";
import { CASE_LIST, CLIENT_LIST } from "../src/constants";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CHROME =
	process.env.CHROME ??
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const img = (p: string) => `file://${join(ROOT, "src/assets", p)}`;
const FONT = `file://${join(ROOT, "node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2")}`;

// screenshots per case; a case missing here falls back to its card image
const SHOTS: Record<string, { frames: string[]; phone?: string }> = {
	"hercules-factory": {
		frames: [
			"images/work/hercules-factory/site.webp",
			"images/work/hercules-factory/pricing.webp",
		],
	},
	"chengyo-garage": {
		frames: ["images/work/chengyo-garage/calendar.webp"],
		phone: "images/work/chengyo-garage/driver.webp",
	},
	"regal-global": {
		frames: [
			"images/work/regal-global/home.webp",
			"images/work/regal-global/projects.webp",
		],
	},
	"regal-erp": {
		frames: [
			"images/work/regal-erp/dashboard.webp",
			"images/work/regal-erp/sales.webp",
		],
	},
	tcgkl: {
		frames: [
			"images/work/tcgkl/convention.webp",
			"images/work/tcgkl/merch.webp",
		],
	},
	maggrading: {
		frames: [
			"images/work/maggrading/station.webp",
			"images/work/maggrading/verify.webp",
		],
	},
	aerograding: {
		frames: [
			"images/work/aerograding/walkin.webp",
			"images/work/aerograding/submission.webp",
		],
	},
	"haikahlang-inventory": { frames: ["images/hkl.webp"] },
	"n1x-space": { frames: ["images/work/n1x-space/home.webp"] },
};
const LOGOS: Record<string, string> = {
	"hercules-factory": "hercules",
	"chengyo-garage": "chengyo",
	"regal-global": "regal",
	"regal-erp": "regal",
	tcgkl: "tcgkl",
	maggrading: "mag",
	aerograding: "aero",
	"haikahlang-inventory": "hkl",
	"n1x-space": "n1x",
};

const css = `@font-face{font-family:"Hanken";src:url("${FONT}") format("woff2");font-weight:100 900}
*{box-sizing:border-box}body{margin:0}
.card{position:relative;width:1200px;height:630px;overflow:hidden;background:#FBF8F3;color:#1B1917;font-family:"Hanken","PingFang SC","Hiragino Sans GB",sans-serif}
.frame{position:absolute;border-radius:14px;overflow:hidden;border:1px solid #E4DCD0;background:#fff}
.bar{height:26px;display:flex;align-items:center;gap:6px;padding:0 12px;border-bottom:1px solid #EEE7DD;background:#FFFDFA}
.bar i{width:9px;height:9px;border-radius:50%;background:#DDD5CA}
.frame img{display:block;object-fit:cover;object-position:left top}
.phone{position:absolute;border-radius:26px;overflow:hidden;border:6px solid #1B1917;background:#fff;box-shadow:0 30px 70px rgba(40,30,20,.28)}
.phone img{display:block;width:178px;height:386px;object-fit:cover;object-position:top}
.mark{border-radius:12px;background:#1B1917;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.mark b{color:#F3EEE6;font-weight:700;line-height:1}.mark u{height:3px;border-radius:2px;background:#C3712C}`;

const frame = (
	src: string,
	l: number,
	t: number,
	w: number,
	h: number,
	shadow: number,
) =>
	`<div class="frame" style="left:${l}px;top:${t}px;width:${w}px;box-shadow:0 ${shadow}px ${shadow * 2 + 10}px rgba(40,30,20,.2)"><div class="bar"><i></i><i></i><i></i></div><img src="${img(src)}" style="width:${w}px;height:${h}px"></div>`;
const phone = (src: string) =>
	`<div class="phone" style="left:610px;top:250px;width:190px"><img src="${img(src)}"></div>`;
const mark = (size: number) =>
	`<div class="mark" style="width:${size}px;height:${size}px"><b style="font-size:${Math.round(size * 0.4)}px">teo</b><u style="width:${Math.round(size * 0.38)}px"></u></div>`;
const page = (lang: string, body: string) =>
	`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${css}</style></head><body><div class="card">${body}</div></body></html>`;

// option A: headline left, real screenshots overlapping on the right
function site(lang: "en" | "zh") {
	const isEn = lang === "en";
	const h1 = isEn
		? `<h1 style="margin:56px 0 0;font-size:64px;line-height:1.02;font-weight:800;letter-spacing:-.035em">The system your business runs on.</h1>`
		: `<h1 style="margin:56px 0 0;font-size:60px;line-height:1.25;font-weight:700">打造你生意运作的核心系统。</h1>`;
	const sub = isEn
		? "Custom software for Malaysian SMEs. Dispatch, commission, grading and stock, built by one engineer."
		: "为马来西亚中小企业定制系统：派车、佣金、评级与库存，由一位工程师亲手打造。";
	return page(
		lang,
		`<div style="position:absolute;left:72px;top:64px;bottom:60px;width:520px;display:flex;flex-direction:column">
<div style="display:flex;align-items:center;gap:14px">${mark(48)}<span style="font-size:24px;font-weight:700">twlworks</span></div>
${h1}<p style="margin:22px 0 0;font-size:23px;line-height:1.45;color:#5E574F">${sub}</p>
<div style="margin-top:auto;display:flex;align-items:center;gap:12px;font-size:19px;font-weight:600"><span style="width:28px;height:4px;border-radius:2px;background:#C3712C"></span>twlworks.com</div></div>
${frame("images/work/chengyo-garage/calendar.webp", 650, 70, 640, 360, 24)}
${frame("images/work/regal-erp/dashboard.webp", 720, 330, 520, 300, 28)}
${phone("images/work/chengyo-garage/driver.webp")}`,
	);
}

// option C: one card per case, its headline and client on the left, its screenshots on the right
function caseCard(p: (typeof CASE_LIST)[number], lang: "en" | "zh") {
	const isEn = lang === "en";
	const headline =
		(isEn ? p.headline : (p.headline_zh ?? p.headline)) ?? p.name;
	const sector = isEn ? p.sector : (p.sector_zh ?? p.sector);
	const label = (isEn ? en : zh).project.case_study;
	const shots = SHOTS[p.slug ?? ""] ?? { frames: [p.imageUrl] };
	const visuals = shots.phone
		? frame(shots.frames[0], 680, 96, 640, 400, 24) + phone(shots.phone)
		: shots.frames.length > 1
			? frame(shots.frames[0], 660, 70, 620, 388, 24) +
				frame(shots.frames[1], 740, 320, 520, 325, 30)
			: frame(shots.frames[0], 640, 110, 680, 425, 26);
	const size = isEn ? (headline.length > 62 ? 44 : 50) : 46;
	const logo = LOGOS[p.slug ?? ""];
	// the client's short name ("Regal Global"), not the project name
	const client =
		CLIENT_LIST.find((c) => c.logo === `/images/logo/${logo}.png`)?.name ??
		p.name;
	return page(
		lang,
		`<div style="position:absolute;left:0;top:0;bottom:0;width:8px;background:#C3712C"></div>${visuals}
<div style="position:absolute;left:72px;top:64px;bottom:56px;width:500px;display:flex;flex-direction:column">
<p style="margin:0;font-size:16px;font-weight:700;letter-spacing:${isEn ? ".14em" : ".08em"};text-transform:uppercase;color:#A85A1E">${label} · ${sector}</p>
<h1 style="margin:20px 0 0;font-size:${size}px;line-height:${isEn ? 1.06 : 1.25};font-weight:${isEn ? 800 : 700};letter-spacing:${isEn ? "-.03em" : "0"}">${headline}</h1>
<div style="margin-top:28px;display:flex;align-items:center;gap:14px">${
			logo
				? `<div style="height:52px;padding:0 14px;border-radius:12px;background:#fff;border:1px solid #E4DCD0;display:flex;align-items:center"><img src="${img(`images/logo/${logo}.png`)}" style="max-height:34px;max-width:140px"></div>`
				: ""
		}<span style="font-size:22px;font-weight:600;color:#3D3731">${client}</span></div>
<div style="margin-top:auto;display:flex;align-items:center;gap:12px">${mark(40)}<span style="font-size:19px;font-weight:700">twlworks</span><span style="font-size:19px;color:#8A8178">· ${label}</span></div></div>`,
	);
}

const tmp = mkdtempSync(join(tmpdir(), "og-"));
async function render(html: string, out: string) {
	const src = join(tmp, "card.html");
	const png = join(tmp, "card.png");
	writeFileSync(src, html);
	execFileSync(
		CHROME,
		[
			"--headless=new",
			"--hide-scrollbars",
			"--allow-file-access-from-files",
			"--window-size=1200,630",
			"--virtual-time-budget=5000",
			`--screenshot=${png}`,
			`file://${src}`,
		],
		{ stdio: "ignore" },
	);
	mkdirSync(join(out, ".."), { recursive: true });
	await sharp(png)
		.resize(1200, 630)
		.png({ compressionLevel: 9, palette: true, quality: 90 })
		.toFile(out);
	console.log(out.replace(ROOT, ""));
}

await render(site("en"), join(ROOT, "public/og_image.png"));
await render(site("zh"), join(ROOT, "public/og_image_zh.png"));
for (const p of CASE_LIST) {
	await render(caseCard(p, "en"), join(ROOT, `public/og/work/${p.slug}.png`));
	await render(
		caseCard(p, "zh"),
		join(ROOT, `public/og/work/${p.slug}-zh.png`),
	);
}

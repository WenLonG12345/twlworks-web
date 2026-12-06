import { CASE_LIST, ORIGIN } from "@/constants";
import { DEFAULT_LOCALE, LOCALES, localizedPath } from "@/i18n";
import { getPosts } from "@/utils/blog";

type Entry = {
	path: string;
	changefreq: "weekly" | "monthly" | "yearly";
	priority: number;
	lastmod?: string;
	// English-only content (posts) gets a single entry, no hreflang
	localized?: boolean;
};

// add new pages here; each is expanded to every locale with hreflang alternates
const STATIC_ROUTES: Entry[] = [
	{ path: "", changefreq: "monthly", priority: 1 },
	{ path: "/services", changefreq: "monthly", priority: 0.9 },
	{ path: "/work", changefreq: "monthly", priority: 0.9 },
	{ path: "/about", changefreq: "monthly", priority: 0.8 },
	{ path: "/insights", changefreq: "weekly", priority: 0.8 },
	{ path: "/contact", changefreq: "yearly", priority: 0.5 },
	...CASE_LIST.map(
		(p): Entry => ({
			path: `/work/${p.slug}`,
			changefreq: "monthly",
			priority: 0.7,
		}),
	),
];

const url = (locale: (typeof LOCALES)[number], path: string) =>
	`${ORIGIN}${localizedPath(locale, path)}`;

function toXml({
	path,
	changefreq,
	priority,
	lastmod,
	localized = true,
}: Entry) {
	const locales = localized ? LOCALES : [DEFAULT_LOCALE];
	const links = localized
		? [
				...LOCALES.map(
					(l) =>
						`<xhtml:link rel="alternate" hreflang="${l}" href="${url(l, path)}"/>`,
				),
				`<xhtml:link rel="alternate" hreflang="x-default" href="${url(DEFAULT_LOCALE, path)}"/>`,
			].join("")
		: "";
	return locales
		.map(
			(locale) =>
				`<url><loc>${url(locale, path)}</loc>${links}${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`,
		)
		.join("\n");
}

export async function GET() {
	const posts: Entry[] = (await getPosts()).map((post) => ({
		path: `/insights/${post.id}`,
		changefreq: "monthly",
		priority: 0.6,
		lastmod: post.data.date,
		localized: false,
	}));

	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...STATIC_ROUTES, ...posts].map(toXml).join("\n")}
</urlset>
`;
	return new Response(body, {
		headers: { "Content-Type": "application/xml; charset=utf-8" },
	});
}

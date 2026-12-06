import { ORIGIN } from "@/constants";

export function GET() {
	return new Response(
		`User-Agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`,
		{
			headers: { "Content-Type": "text/plain; charset=utf-8" },
		},
	);
}

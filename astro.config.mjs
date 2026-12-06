// @ts-check
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import icon from "astro-icon";

const PORTFOLIO_BLOG = "https://teowenlong.vercel.app/blog";

export default defineConfig({
	site: "https://www.twlworks.com",
	// fully prerendered; the adapter only adds Vercel config (301s, clean URLs, analytics)
	output: "static",
	adapter: vercel({ webAnalytics: { enabled: true } }),
	// matches the old Next URLs exactly: /services, /zh/services, no trailing slash
	trailingSlash: "never",
	// Insights was retired; its one post lives on the engineering portfolio now.
	// Old /blog URLs went to /insights first, so both lead there.
	redirects: Object.fromEntries(
		["blog", "insights", "zh/blog", "zh/insights"].flatMap((base) => [
			[`/${base}`, PORTFOLIO_BLOG],
			[
				`/${base}/connectrpc-golang-react`,
				`${PORTFOLIO_BLOG}/connectrpc-golang-react`,
			],
		]),
	),
	integrations: [icon()],
	markdown: {
		// colours come from CSS vars so the code blocks follow the .dark class
		shikiConfig: {
			themes: { light: "github-light", dark: "github-dark" },
			defaultColor: false,
		},
	},
	vite: { plugins: [tailwindcss()] },
});

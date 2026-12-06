// @ts-check
import { readdirSync } from "node:fs";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import icon from "astro-icon";

export default defineConfig({
	site: "https://www.twlworks.com",
	// fully prerendered; the adapter only adds Vercel config (301s, clean URLs, analytics)
	output: "static",
	adapter: vercel({ webAnalytics: { enabled: true } }),
	// matches the old Next URLs exactly: /services, /zh/services, no trailing slash
	trailingSlash: "never",
	// /blog was renamed to /insights; keep old links and indexed URLs alive.
	// Astro won't redirect /blog/[...slug] to a route with different params, so list them.
	redirects: Object.fromEntries(
		[
			"",
			...readdirSync("content/blog").map((f) => `/${f.replace(/\.md$/, "")}`),
		].flatMap((p) => [
			[`/blog${p}`, `/insights${p}`],
			[`/zh/blog${p}`, `/zh/insights${p}`],
		]),
	),
	// hot-linked Play Store app icons in PROJECT_LIST get optimised like local images
	image: { domains: ["play-lh.googleusercontent.com"] },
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

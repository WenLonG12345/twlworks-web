const createNextIntlPlugin = require("next-intl/plugin");

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
	reactStrictMode: true,
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "*",
			},
		],
	},
	// /blog was renamed to /insights; keep old links and indexed URLs alive
	async redirects() {
		return [
			{
				source: "/blog/:path*",
				destination: "/insights/:path*",
				permanent: true,
			},
			{
				source: "/zh/blog/:path*",
				destination: "/zh/insights/:path*",
				permanent: true,
			},
		];
	},
	env: {
		MEDIIUM_USERNAME: process.env.MEDIIUM_USERNAME,
		GITHUB_USERNAME: process.env.GITHUB_USERNAME,
	},
};

module.exports = withNextIntl(nextConfig);

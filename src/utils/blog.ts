import { getCollection } from "astro:content";

// newest first; dates are ISO strings in front matter, so string order is date order
export async function getPosts() {
	const posts = await getCollection("blog");
	return posts.sort((a, b) => (a.data.date < b.data.date ? 1 : -1));
}

export const formatDate = (date: string, month: "short" | "long" = "short") =>
	new Date(date).toLocaleDateString("en-US", {
		month,
		day: "numeric",
		year: "numeric",
		// front matter dates parse as UTC midnight; don't let the build machine shift the day
		timeZone: "UTC",
	});

import type { IMediumArticleRes } from "@/constants/types";
import { shortenDescription } from "./shortenDescription";

// runs at build time; an empty or failing feed just means no Medium tab content
export const getMediumArticles = async (username: string) => {
	if (!username) return [];
	try {
		const fetchRes = await fetch(
			`https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@${username}`,
		);
		const { items } = ((await fetchRes.json()) as IMediumArticleRes) || {};

		return (items ?? []).map(({ title, guid, description, categories }) => ({
			title,
			thumbnail: description?.toString().match(/<img[^>]+src="([^">]+)"/)?.[1],
			url: guid,
			description: shortenDescription(description),
			categories,
		}));
	} catch (err) {
		console.error(err);
		return [];
	}
};

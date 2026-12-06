import type { IMediumArticleRes } from "@/constants/types";
import { shortenDescription } from "./shortenDescription";

const ENTITIES: Record<string, string> = {
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&amp;": "&",
};
const decodeEntities = (s: string) =>
	s.replace(/&(lt|gt|quot|#39|amp);/g, (m) => ENTITIES[m]);

// runs at build time; an empty or failing feed just means no Medium tab content
export const getMediumArticles = async (username: string) => {
	if (!username) return [];
	try {
		const fetchRes = await fetch(
			`https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@${username}`,
		);
		const { items } = ((await fetchRes.json()) as IMediumArticleRes) || {};

		return (items ?? []).map(({ title, guid, description, categories }) => ({
			// rss2json returns titles still entity-encoded; Astro would escape them again
			title: decodeEntities(title),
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

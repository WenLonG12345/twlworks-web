import { getCollection } from "astro:content";

// pinned first, then newest first; dates are ISO strings in front matter, so string
// order is date order. Same-day notes fall back to title order so the list is stable.
export async function getNotes() {
	const notes = await getCollection("notes");
	return notes.sort(
		(a, b) =>
			Number(b.data.pinned) - Number(a.data.pinned) ||
			b.data.date.localeCompare(a.data.date) ||
			a.data.title.localeCompare(b.data.title),
	);
}

// zh copies keyed by note id; a note without one stays English on /zh too
export async function getZhNotes() {
	const notes = await getCollection("notesZh");
	return new Map(notes.map((note) => [note.id, note]));
}

export const formatDate = (
	date: string,
	month: "short" | "long" = "short",
	locale: "en" | "zh" = "en",
) =>
	new Date(date).toLocaleDateString(locale === "zh" ? "zh-CN" : "en-US", {
		month,
		day: "numeric",
		year: "numeric",
		// front matter dates parse as UTC midnight; don't let the build machine shift the day
		timeZone: "UTC",
	});

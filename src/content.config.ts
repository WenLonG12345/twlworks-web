import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// write-ups from client work, for business owners; served at /notes/<file name> (zh copies below)
const notes = defineCollection({
	loader: glob({ pattern: "*.md", base: "./content/notes" }),
	schema: z.object({
		title: z.string(),
		date: z.string(),
		description: z.string(),
		tags: z.array(z.string()).default([]),
		// "/images/notes/x.png", resolved through src/utils/image.ts
		coverImage: z.string().optional(),
		// listed ahead of every unpinned note, whatever its date
		pinned: z.boolean().default(false),
	}),
});

// one bilingual text: every case-study string ships in both locales
const text = z.object({ en: z.string(), zh: z.string() });
const list = z.object({ en: z.array(z.string()), zh: z.array(z.string()) });

// case-study body for /work/<slug>; the file name is the PROJECT_LIST slug.
// Card fields (headline, summary, problem/outcome) stay in src/constants/index.ts.
const work = defineCollection({
	loader: glob({ pattern: "*.yaml", base: "./content/work" }),
	schema: z.object({
		role: text,
		status: text.optional(),
		client: text,
		problem: list,
		built: text,
		features: z.array(
			z.object({
				title: text,
				body: text,
				// "/images/work/<slug>/x.webp", resolved through src/utils/image.ts
				image: z.string().optional(),
				// phone screenshot: rendered narrow, in a phone frame
				mobile: z.boolean().default(false),
			}),
		),
		results: list,
		notes: list.optional(),
	}),
});

// Simplified Chinese copy of a note, served at /zh/notes/<file name>. The file name must
// match content/notes/<slug>.md; date, cover and pin always come from the English note.
const notesZh = defineCollection({
	loader: glob({ pattern: "*.md", base: "./content/notes/zh" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		tags: z.array(z.string()).optional(),
	}),
});

export const collections = { notes, notesZh, work };

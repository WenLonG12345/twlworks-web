import type { ImageMetadata } from "astro";

const IMAGES = import.meta.glob<{ default: ImageMetadata }>(
	"/src/assets/images/**/*.{png,jpg,jpeg,webp,svg}",
	{ eager: true },
);

// content keeps its "/images/x.webp" paths; resolve them to optimisable assets.
// A wrong path fails the build rather than shipping a broken image.
export function asset(path: string): ImageMetadata {
	const image = IMAGES[`/src/assets${path}`];
	if (!image) throw new Error(`Image not found: src/assets${path}`);
	return image.default;
}

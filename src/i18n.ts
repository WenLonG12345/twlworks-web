import en from "../messages/en.json";
import zh from "../messages/zh.json";

export const LOCALES = ["en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

const MESSAGES: Record<Locale, unknown> = { en, zh };

// en is unprefixed, zh lives under /zh (same URLs as the old next-intl "as-needed" setup)
export function localizedPath(locale: Locale, path: string) {
	return locale === DEFAULT_LOCALE ? path || "/" : `/${locale}${path}`;
}

// getStaticPaths for every page under src/pages/[...lang]/: en -> no prefix, zh -> /zh
export function localeStaticPaths() {
	return LOCALES.map((locale) => ({
		params: { lang: locale === DEFAULT_LOCALE ? undefined : locale },
		props: { locale },
	}));
}

// t("home.hero_2") for strings, t.raw("services.faq") for arrays/objects.
// A missing key fails the build instead of shipping the key to visitors.
export function useTranslations(locale: Locale) {
	const raw = <T = unknown>(key: string): T => {
		const value = key
			.split(".")
			.reduce<unknown>(
				(node, part) => (node as Record<string, unknown> | undefined)?.[part],
				MESSAGES[locale],
			);
		if (value === undefined)
			throw new Error(`Missing message "${key}" (${locale})`);
		return value as T;
	};
	const t = (key: string) => {
		const value = raw(key);
		if (typeof value !== "string")
			throw new Error(`Message "${key}" is not a string`);
		return value;
	};
	return Object.assign(t, { raw });
}

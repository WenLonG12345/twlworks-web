import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ServicesSection from "@/components/layout/sections/services";
import type { MetadataProps } from "@/constants/types";
import { localeAlternates, localizedPath } from "@/utils/seo";

export async function generateMetadata({
	params,
}: MetadataProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale });

	return {
		title: t("services.seo_title"),
		description: t("services.seo_description"),
		alternates: localeAlternates(locale, "/services"),
		openGraph: {
			type: "website",
			title: t("services.seo_title"),
			url: localizedPath(locale, "/services"),
			description: t("services.seo_description"),
			images: ["/og_image.png"],
		},
		twitter: {
			card: "summary_large_image",
			title: t("services.seo_title"),
			description: t("services.seo_description"),
			images: ["/og_image.png"],
		},
	};
}

const ServicesPage = async ({ params }: MetadataProps) => {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations({ locale });
	const faq = t.raw("services.faq") as { q: string; a: string }[];

	const faqJsonLd = {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		inLanguage: locale,
		mainEntity: faq.map(({ q, a }) => ({
			"@type": "Question",
			name: q,
			acceptedAnswer: { "@type": "Answer", text: a },
		})),
	};

	return (
		<>
			<ServicesSection />

			{/* native <details>: answers stay in the HTML for crawlers, unlike Radix accordion */}
			<section className="container grid grid-cols-1 gap-10 pb-16 md:pb-24 lg:grid-cols-[4fr_8fr] lg:gap-20">
				<script
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD
					dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
				/>
				<h2 className="text-2xl font-bold tracking-tight md:text-3xl wrap-anywhere">
					{t("services.faq_title")}
				</h2>
				<div className="min-w-0 border-t border-border">
					{faq.map(({ q, a }) => (
						<details key={q} className="group border-b border-border py-5">
							<summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-semibold [&::-webkit-details-marker]:hidden">
								<h3>{q}</h3>
								<span
									aria-hidden
									className="text-xl leading-none text-primary transition-transform group-open:rotate-45"
								>
									+
								</span>
							</summary>
							<p className="mt-3 max-w-[65ch] leading-relaxed text-muted-foreground">
								{a}
							</p>
						</details>
					))}
				</div>
			</section>
		</>
	);
};

export default ServicesPage;

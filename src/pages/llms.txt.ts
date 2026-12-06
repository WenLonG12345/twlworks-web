import { CASE_LIST, ORIGIN, SERVICE_LIST, SITE_CONFIG } from "@/constants";
import { getNotes } from "@/utils/notes";
import en from "../../messages/en.json";

// llms.txt (llmstxt.org): plain-text brief for AI assistants, built from the same data as the site
const price = (key: string) => SERVICE_LIST.find((s) => s.key === key)?.price;
const notes = await getNotes();

const body = `# twlworks

> twlworks is a one-person software studio in Kuala Lumpur that builds custom platforms, CRM systems and integrations for small and mid-sized businesses in Malaysia. It is run by Teo Wen Long, who handles every project directly from the first call to launch.

## Services

- System Audit (${price("audit")}): ${en.services.items.audit.description} The fee is credited toward the build.
- Integration & CRM (scoped from the audit): ${en.services.items.integration.description}
- Custom Platform (scoped from the audit): ${en.services.items.platform.description}
- Care Plan (${price("care")}): ${en.services.items.care.description}

## Client work

${CASE_LIST.map((p) => `- [${p.name}: ${p.headline}](${ORIGIN}/work/${p.slug}): ${p.problem} ${p.outcome}`).join("\n")}

## Notes

${notes.map((n) => `- [${n.data.title}](${ORIGIN}/notes/${n.id}): ${n.data.description}`).join("\n")}

## Pages

- [Services and pricing](${ORIGIN}/services): what each engagement includes, with FAQ
- [Client work](${ORIGIN}/work): case studies
- [Notes](${ORIGIN}/notes): write-ups from client projects for business owners, in English and Chinese (/zh/notes/<slug>)
- [About the founder](${ORIGIN}/about): Teo Wen Long
- [Contact](${ORIGIN}/contact): WhatsApp, free 30-minute call, or email
- [Design Library](${SITE_CONFIG.design}): free web animation demos, each with its source and an AI prompt
- Chinese (Simplified) versions of every page live under ${ORIGIN}/zh

## Contact

- WhatsApp: ${SITE_CONFIG.contact.phone}
- Email: ${SITE_CONFIG.contact.email}
- Book a call: ${SITE_CONFIG.contact.booking}
`;

export function GET() {
	return new Response(body, {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
}

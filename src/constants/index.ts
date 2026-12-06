import type { NavItemProps } from "./types";

export const METADATA = {
	title: "twlworks | Custom Software for Malaysian Businesses",
	titleTemplate: "%s | twlworks",
	description:
		"Custom platforms, CRM and system integrations for small and mid-sized businesses in Malaysia, built and supported by one engineer in Kuala Lumpur.",
	url: "https://www.twlworks.com/",
};

// METADATA.url without the trailing slash, for building absolute URLs
export const ORIGIN = METADATA.url.replace(/\/+$/, "");

export const NAV_ITEM_LIST: NavItemProps[] = [
	{
		href: "/",
		label: "navbar.home",
	},
	{
		href: "/services",
		label: "navbar.services",
	},
	{
		href: "/work",
		label: "navbar.work",
	},
	{
		href: "/about",
		label: "navbar.about",
	},
	{
		href: "/insights",
		label: "navbar.insights",
	},
	{
		href: "/contact",
		label: "navbar.contact",
	},
];

export const SITE_CONFIG = {
	portfolio: "https://teowenlong.vercel.app",
	contact: {
		url: "/contact",
		name: "home.contact_me",
		email: "teowenlong0316@gmail.com",
		phone: "+60169456367",
		whatsapp:
			"https://wa.me/60169456367?text=Hello%20Teo%2C%20I%20came%20across%20twlworks.com%20and%20would%20like%20to%20discuss%20a%20project%20for%20my%20business.",
		booking: "https://cal.com/teo-wen-long/30min",
	},
	footer: {
		copyright: `Copyright © ${new Date().getFullYear()} Teo Wen Long. All Rights Reserved.`,
		name: "Teo",
		accounts: [
			{
				url: "https://github.com/WenLonG12345",
				name: "Github",
				type: "gray",
			},
			{
				url: "https://www.linkedin.com/in/teo-wen-long-19960316/",
				name: "Linkedin",
				type: "linkedin",
			},
			{
				url: "https://stackoverflow.com/users/12261890/teo",
				name: "StackOverflow",
				type: "orange",
			},
			{
				url: "https://skynight1996.medium.com/",
				name: "Medium",
				type: "gray",
			},
			{
				url: "mailto:teowenlong0316@gmail.com",
				name: "Gmail",
				type: "red",
			},
		],
	},
};

export const PROJECT_LIST: {
	[x: string]: {
		name: string;
		imageUrl: string;
		alt: string;
		summary: string;
		summary_zh?: string;
		problem?: string;
		problem_zh?: string;
		outcome?: string;
		outcome_zh?: string;
		// one line for the home grid; falls back to outcome
		tagline?: string;
		tagline_zh?: string;
		// case-study page at /work/<slug>; only written-up client work has one
		slug?: string;
		headline?: string;
		headline_zh?: string;
		description?: string;
		description_zh?: string;
		sector?: string;
		sector_zh?: string;
		link?: string;
		tech: string[];
	}[];
} = {
	"project.freelance": [
		{
			name: "Hercules Factory Management System",
			slug: "hercules-factory",
			sector: "Fitness",
			sector_zh: "健身",
			headline:
				"Invoices, packages and a bilingual website for a Muay Thai gym",
			headline_zh: "泰拳馆的发票、配套管理与双语网站",
			description:
				"A Muay Thai gym in Cheras moved invoices, packages and its daily income book onto one tablet admin, with a Chinese-first website that sends trials to WhatsApp.",
			description_zh:
				"蕉赖一家泰拳馆把发票、配套与每日收支账本搬进同一套平板后台，再配上中文优先、把体验课导向 WhatsApp 的网站。",
			imageUrl: "/images/hercules.webp",
			alt: "hercules-factory",
			summary:
				"Front-desk admin and bilingual website for a Muay Thai gym in Cheras: invoices sent over WhatsApp, packages counted on attendance, a daily income book, and a Chinese-first site the gym edits itself",
			summary_zh:
				"为蕉赖一家泰拳馆打造的柜台后台与双语网站：WhatsApp 发送发票、按出席扣堂数的配套、每日收支账本，以及拳馆自己就能更新的中文优先网站。",
			problem:
				"Invoices were made in InvoiceHome, income went into a hand-kept daily book and an Excel file, and every paid invoice had to be keyed in again as income.",
			problem_zh:
				"发票用 InvoiceHome 开，收入记在手写账本和 Excel 里，每张已付款的发票都得再输入一次当作收入。",
			outcome:
				"The owner runs invoices, packages and check-ins from a tablet. Paying an invoice books the income, and 567 old invoices moved over from InvoiceHome.",
			outcome_zh:
				"老板用平板处理发票、配套与签到；发票付款即自动入账，567 张旧发票已从 InvoiceHome 迁入。",
			tagline:
				"Invoices, packages and a bilingual site for a Muay Thai gym, run from a tablet.",
			tagline_zh: "泰拳馆的发票、配套与双语网站，用一台平板搞定。",
			link: "https://hercules-factory.com",
			tech: ["NextJS", "TailwindCSS", "Typescript", "TRPC", "Drizzle"],
		},
		{
			name: "Cheng Yo Garage",
			imageUrl: "/images/chengyo-garage.webp",
			alt: "cheng-yo-garage",
			slug: "chengyo-garage",
			sector: "Transport",
			sector_zh: "交通出行",
			headline: "Dispatch system and booking website for a chauffeur service",
			headline_zh: "包车服务的派车系统与预约网站",
			description:
				"Cheng Yo Garage, an Alphard chauffeur service in Kuala Lumpur, dispatches drivers from a weekly calendar, runs jobs from a driver app and takes bookings online.",
			description_zh:
				"吉隆坡 Alphard 包车服务 Cheng Yo Garage，用每周派车日历安排司机，司机用手机 App 跑单，客户在网站上直接预约。",
			summary:
				"Dispatch platform and bilingual website for Cheng Yo Garage, a Toyota Alphard chauffeur service in Kuala Lumpur: admin dispatch calendar, mobile driver app, fleet renewals, finance and reports, and an EN/中文 booking site with its own CMS",
			summary_zh:
				"为吉隆坡 Toyota Alphard 包车服务 Cheng Yo Garage 打造的派车平台与双语网站：后台派车日历、司机手机 App、车队续期提醒、财务与报表，以及自带 CMS 的中英文预约网站。",
			problem:
				"A chauffeur service running airport transfers, day tours and hourly charters needed one place to assign drivers, follow every job and its payment, and take bookings from its own website.",
			problem_zh:
				"一家提供机场接送、一日游与按时包车的服务商，需要一个地方统一安排司机、跟进每一单的进度与付款，并从自家网站接收预约。",
			outcome:
				"Admins dispatch from a weekly calendar, drag a job to reassign it and see double-bookings flagged. Drivers run their day from a mobile app with job status, payment slips, claims and leave, and website booking requests land on the calendar as pending jobs.",
			outcome_zh:
				"管理员在每周日历上派车，拖动即可改派，重复排班会自动标示。司机用手机 App 更新行程状态、上传付款凭证、申请报销与请假；网站预约则直接成为日历上的待处理订单。",
			tagline:
				"Driver dispatch, a mobile driver app and a booking website for an Alphard chauffeur service.",
			tagline_zh: "Alphard 包车服务的派车系统、司机 App 与预约网站。",
			link: "https://beta.chengyogarage.com",
			tech: [
				"NextJS",
				"TailwindCSS",
				"Typescript",
				"TRPC",
				"Drizzle",
				"PostgreSQL",
			],
		},
		{
			name: "Regal Global",
			slug: "regal-global",
			sector: "Property",
			sector_zh: "房产",
			headline: "Tenancy management platform for tenants, landlords and agents",
			headline_zh: "租客、房东与经纪共用的租赁管理平台",
			description:
				"A Malaysian property business moved listings, tenant applications and agent follow-ups out of WhatsApp, email and spreadsheets into one role-based platform.",
			description_zh:
				"一家马来西亚房产公司把房源、租客申请与经纪跟进，从 WhatsApp、电邮和 Excel 搬进同一个分权限的平台。",
			imageUrl: "/images/regal.webp",
			alt: "regal-global",
			summary:
				"Property listing and tenancy management platform giving tenants, landlords, agents and admins a single system for listings, applications, documents and approvals",
			summary_zh:
				"房产房源与租赁管理平台，让租客、房东、经纪与管理员在同一个系统里处理房源、申请、文件与审批。",
			problem:
				"Listings, tenant applications and agent follow-ups lived across WhatsApp, email and spreadsheets, with no shared source of truth between the four parties involved.",
			problem_zh:
				"房源、租客申请与经纪跟进分散在 WhatsApp、电邮和 Excel 中，四方之间没有统一的资料来源。",
			outcome:
				"One platform with role-based views for tenant, landlord, agent and admin — everyone works off the same records at their own level of access.",
			outcome_zh:
				"一个平台，为租客、房东、经纪与管理员提供各自权限的视图，所有人用的都是同一套资料。",
			tagline:
				"One tenancy platform for tenants, landlords, agents and admins.",
			tagline_zh: "租客、房东、经纪与管理员共用的租赁管理平台。",
			link: "https://regalglobal.com.my",
			tech: ["NextJS", "TailwindCSS", "Typescript", "TRPC", "Drizzle"],
		},
		{
			name: "Regal ERP",
			imageUrl: "/images/regal-erp.webp",
			alt: "regal-erp",
			slug: "regal-erp",
			sector: "Property",
			sector_zh: "房产",
			headline: "Commission and claims ERP for a real estate agency",
			headline_zh: "房地产中介的佣金与报销 ERP 系统",
			description:
				"Regal's agents and team leaders see their commission, career-ladder progress and downline in one login, and submit claims and payout requests there too.",
			description_zh:
				"Regal 的经纪与团队领袖用同一个账号查看佣金、晋升进度与下线，并在系统内提交报销与佣金领取申请。",
			summary:
				"Back-office ERP for Regal Global's real estate team: sales records, commission calculated across the agent ladder and upline overrides, claims and payout requests, with each agent and leader seeing only their own and their team's numbers",
			summary_zh:
				"为 Regal Global 房地产团队打造的后台 ERP：成交记录、按经纪晋升阶梯与上线分成计算的佣金、报销与佣金领取申请；每位经纪与领袖只看到自己及团队的数据。",
			problem:
				"Regal pays agents on a layered plan: a commission rate that rises with each agent's level, plus overrides for several generations of uplines. Every deal touches several people's pay, and agents needed a clear view of what they were owed and how close they were to the next level.",
			problem_zh:
				"Regal 的经纪佣金分好几层：佣金比例随经纪级别提升，上线还能按代数获得分成。每一笔成交都牵动好几个人的收入，经纪需要清楚知道自己应得多少、离下一级还差多少。",
			outcome:
				"Each agent and leader signs in to see their commission on every deal, their progress up the career ladder and, for leaders, their downline. Claims and payout requests are submitted and tracked in the same system, through to payment.",
			outcome_zh:
				"每位经纪与领袖登录后，就能看到每笔成交的佣金、自己的晋升进度，领袖还能看到下线。报销与佣金领取申请在同一个系统里提交与跟进，直到付款。",
			tagline:
				"Commission, career ladder and claims for every agent in a real estate team.",
			tagline_zh: "房地产团队的佣金、晋升阶梯与报销，每位经纪一目了然。",
			link: "https://erp.regalglobal.com.my",
			tech: [
				"NextJS",
				"TailwindCSS",
				"Typescript",
				"oRPC",
				"Drizzle",
				"PostgreSQL",
			],
		},
		{
			name: "TCGKL",
			slug: "tcgkl",
			sector: "Events",
			sector_zh: "活动",
			headline:
				"Merch store, payments and back-office systems for a trading card convention",
			headline_zh: "集换式卡牌展会的周边商店、支付与内部系统",
			description:
				"As one of the engineers on TCGKL's platform, I built its merch store, worked on payments, and built the finance and HR portals behind the events.",
			description_zh:
				"作为 TCGKL 平台团队的工程师之一，我开发了周边商店、参与支付功能，并打造活动背后的财务与人事系统。",
			imageUrl: "/images/tcgkl.webp",
			alt: "tcgkl",
			summary:
				"Platform work for TCGKL, a trading card game convention and community in Kuala Lumpur: the Kokoro Says YES merch store, payment webhooks, finance and HR portals, and a video worker for the app",
			summary_zh:
				"为吉隆坡集换式卡牌展会与社群 TCGKL 参与平台开发：Kokoro Says YES 周边商店、支付 webhook、财务与人事系统，以及 App 的视频处理服务。",
			problem:
				"Behind the events, payroll was fully manual, there was no leave system, and spending approvals went through WhatsApp and email.",
			problem_zh:
				"活动背后，薪资全手动计算，没有请假系统，支出审批靠 WhatsApp 和电邮。",
			outcome:
				"Event merch sells year-round through its own store, payments are checked on the server, and finance runs on its own portal with HR next.",
			outcome_zh:
				"活动周边通过独立商店全年销售，付款在服务器端核对，财务已有专属系统，人事系统即将推出。",
			tagline:
				"Merch store, payments and finance and HR portals for a TCG convention platform.",
			tagline_zh: "为 TCG 展会平台开发周边商店、支付与财务人事系统。",
			link: "https://www.tcgkl.com/",
			tech: [
				"React",
				"NextJS",
				"TailwindCSS",
				"Typescript",
				"TRPC",
				"Supabase",
			],
		},
		{
			name: "MagGrading",
			slug: "maggrading",
			sector: "Collectibles",
			sector_zh: "收藏品",
			headline:
				"Grading workflow and public certificates for a card grading service",
			headline_zh: "卡牌评级服务的评级流程与公开证书",
			description:
				"MagGrading grades trading cards on a published 1–10 standard. Its platform runs submissions, the grading station and a public certificate for every slab.",
			description_zh:
				"MagGrading 按公开的 1 至 10 分标准评级卡牌，平台涵盖送评、评级工作站，以及每张卡砖的公开证书。",
			imageUrl: "/images/maggrading.webp",
			alt: "maggrading",
			summary:
				"Platform for a Malaysian card grading service: online and walk-in submissions, a staff grading station with second-person review, and a public, QR-linked certificate for every slab",
			summary_zh:
				"为马来西亚卡牌评级服务打造的平台：线上与柜台送评、需第二人复核的员工评级工作站，以及每张卡砖都有、可扫码打开的公开证书。",
			problem:
				"Grading orders were tracked by hand, and customers had no way to verify a grade or find out where their cards were.",
			problem_zh:
				"评级订单靠人工记录，客户无法验证评级结果，也查不到卡牌进度。",
			outcome:
				"Every grade gets a second reviewer, and every slab carries a QR code that opens its public certificate.",
			outcome_zh:
				"每个分数都经第二人复核，每张卡砖都附有可打开公开证书的 QR 码。",
			tagline:
				"Card grading pipeline with QR-verified certificates and live order status.",
			tagline_zh: "卡牌评级流程，附可扫码验证的证书与订单进度查询。",
			link: "https://maggrading.com/",
			tech: ["React", "NextJS", "TailwindCSS", "Typescript", "TRPC", "Drizzle"],
		},
		{
			name: "AeroGrading",
			slug: "aerograding",
			sector: "Collectibles",
			sector_zh: "收藏品",
			headline:
				"Walk-in grading service with per-card tracking, billed in ringgit",
			headline_zh: "按卡追踪、马币计价的卡牌送评服务",
			description:
				"AeroGrading sends Malaysian collectors' cards to PSA, CGC, Beckett, TAG and MAG. Every card is photographed at intake, priced in ringgit and tracked until collection.",
			description_zh:
				"AeroGrading 代马来西亚收藏家把卡牌送往 PSA、CGC、Beckett、TAG 与 MAG 评级，每张卡入库时拍照、以马币计价，并一路追踪到领取。",
			imageUrl: "/images/aerograding.jpg",
			alt: "aerograding",
			summary:
				"Walk-in card grading and restoration platform in Puchong that sends collectors' cards to PSA, CGC, Beckett, TAG or MAG, with intake photos, ringgit pricing, per-card tracking and WhatsApp updates",
			summary_zh:
				"蒲种的卡牌送评与修复平台，代收藏家把卡送往 PSA、CGC、Beckett、TAG 或 MAG，提供入库拍照、马币定价、逐卡追踪与 WhatsApp 通知。",
			problem:
				"Sending collectors' cards overseas to PSA, CGC or Beckett meant manual intake records, ad-hoc quotes and constant WhatsApp chasing for status.",
			problem_zh:
				"代送卡牌到 PSA、CGC 或 Beckett 时，入库记录靠人工、报价零散，客户又不断追问进度。",
			outcome:
				"Every card is photographed at intake, priced in ringgit and tracked on its own from the counter to the grader and back.",
			outcome_zh:
				"每张卡入库时拍照、以马币定价，并从柜台到评级公司再回来逐张追踪。",
			tagline:
				"Walk-in card grading with per-card tracking and ringgit pricing.",
			tagline_zh: "柜台送评，逐卡追踪，马币计价。",
			link: "https://aerograding.com/",
			tech: ["React", "NextJS", "TailwindCSS", "Typescript", "TRPC", "Drizzle"],
		},
		{
			name: "HaiKahLang Inventory Management System",
			slug: "haikahlang-inventory",
			sector: "F&B",
			sector_zh: "餐饮",
			headline: "Inventory management system for an F&B business",
			headline_zh: "餐饮企业库存管理系统",
			description:
				"HaiKahLang, a Malaysian F&B business, replaced stock and purchasing spreadsheets with a live inventory system: one stock record, updated as goods move.",
			description_zh:
				"马来西亚餐饮企业 HaiKahLang 以实时库存系统取代库存与采购 Excel：一份库存记录，随货品进出即时更新。",
			imageUrl: "/images/hkl.webp",
			alt: "hkl",
			summary:
				"Inventory management system for HaiKahLang, a local F&B business in Malaysia, built with React and Golang",
			summary_zh:
				"HaiKahLang 的库存管理系统，马来西亚本地餐饮企业，使用 React 和 Golang 构建。",
			problem:
				"Stock levels and purchasing were kept in spreadsheets that were already out of date by the time they were shared.",
			problem_zh: "库存与采购都记在 Excel 里，文件一发出去就已经过时。",
			outcome:
				"Live inventory system on React and Golang — one stock record, updated as goods move.",
			outcome_zh:
				"基于 React 与 Golang 的实时库存系统，共用一份库存记录，随进出即时更新。",
			tagline:
				"Live inventory for an F&B business — one stock record instead of stale spreadsheets.",
			tagline_zh: "餐饮企业的实时库存系统，一份库存记录取代过时的 Excel。",
			tech: ["NextJS", "TailwindCSS", "Typescript", "TRPC"],
		},
		{
			name: "N1X Space",
			slug: "n1x-space",
			sector: "Design",
			sector_zh: "设计",
			headline: "Portfolio and shop website for an interior designer",
			headline_zh: "室内设计师的作品集与商店网站",
			description:
				"Interior designer Nyx Zhu's work was scattered across social posts. N1X Space gives every project a permanent, image-first home, with a shop and a services section she now extends herself.",
			description_zh:
				"室内设计师 Nyx Zhu 的作品原本散落在社交贴文中，N1X Space 让每个项目都有一个以图片为主的固定展示平台，另有商店与服务介绍，由她自己持续扩展。",
			imageUrl: "/images/n1x-space.webp",
			alt: "n1x_space",
			summary:
				"Portfolio site for N1X Space, the studio of interior designer Nyx Zhu",
			summary_zh: "室内设计师 Nyx Zhu 的工作室 N1X Space 的作品集网站。",
			problem:
				"An interior designer's work was spread across social posts, with no permanent home for full project stories.",
			problem_zh:
				"室内设计师的作品散落在社交贴文里，没有一个完整呈现项目的固定平台。",
			outcome:
				"A fast, image-first site with a shop, which she extends herself while I run the deployment.",
			outcome_zh:
				"以图片为主、加载迅速、附有商店的网站，由她自己扩展，部署由我负责。",
			link: "https://n1x.space/",
			tech: ["NextJS", "TailwindCSS", "Typescript", "TRPC"],
		},
		{
			name: "Ideasss",
			imageUrl: "/images/ideasss.webp",
			alt: "ideasss",
			summary:
				"NFT Platform for Creativity and Ideas,  First marketplace to connect demanders and designers through transparent competition",
			summary_zh:
				"创意和想法的 NFT 平台，第一个通过透明竞争连接需求者和设计师的市场。",
			link: "https://ideasss.com/",
			tech: ["React", "ReactQuery", "TailwindCSS", "Typescript", "Zustand"],
		},
		{
			name: "3CommasClub NFT",
			imageUrl: "/images/3commas.webp",
			alt: "3commasclub",
			summary:
				"NFC business card builder linked with unique NFT. Build business profile embed with NFC that allows others to scan and connect.",
			summary_zh:
				"与独特 NFT 关联的 NFC 名片构建器。构建嵌入 NFC 的商业档案，允许其他人扫描和连接。",
			link: "https://nextjs-3commasclub-frontend.vercel.app/",
			tech: ["NextJS", "ChakraUI", "Ant Design", "Ant Design Pro"],
		},
		{
			name: "KlusterX Player Portal",
			imageUrl: "/images/klusterx_player.webp",
			alt: "klusterx",
			summary:
				"Online Gaming Player Portal, built with NextJS, TailwindCSS and MantineUI",
			summary_zh:
				"在线游戏玩家门户，使用 NextJS、TailwindCSS 和 MantineUI 构建。",
			tech: ["NextJS", "TailwindCSS", "MantineUI", "Zustand"],
		},
		{
			name: "KlusterX Tenant Portal",
			imageUrl: "/images/klusterx_tenant.png",
			alt: "klusterx",
			summary: "Online Gaming Tenant Portal, built with Ant Design Pro",
			summary_zh: "在线游戏租户门户，使用 Ant Design Pro 构建。",
			tech: ["UmiJS", "Ant Design", "Ant Design Pro"],
		},
	],
	"project.works": [
		{
			name: "ILMUChat",
			imageUrl: "/images/ilmuchat.jpg",
			alt: "ilmuchat",
			summary:
				"Malaysia's First AI Assistant that Speaks Malaysian, Think Lokal. Available with text, voice and visual.",
			summary_zh:
				"马来西亚首个会说马来西亚式语言的 AI 助手，懂本地，更懂你。支持文字、语音与视觉互动。",
			link: "https://ilmu.ai",
			tech: ["NextJS", "Typescript", "FastAPI", "AWS"],
		},
		{
			name: "Revocall",
			imageUrl: "/images/revocall.webp",
			alt: "revocall",
			summary:
				"AI voice agent management platform for enterprises to build, deploy and manage AI voice agents",
			summary_zh:
				"企业级 AI 语音代理管理平台，用于构建、部署和管理 AI 语音代理。",
			link: "https://revocall.ai",
			tech: ["React", "NextJS", "Typescript", "Golang", "AWS"],
		},
		{
			name: "Reflect ReVa",
			imageUrl: "/images/reva.webp",
			alt: "reva",
			summary:
				"AI voice agent for Arab Bank digital mobile app (Reflect), providing customers with a seamless banking experience through natural language interactions",
			summary_zh:
				"Arab Bank数字移动应用（Reflect）的 AI 语音代理，通过自然语言交互为客户提供无缝的银行体验。",
			tech: ["React", "NextJS", "Typescript", "Golang", "AWS"],
		},
		{
			name: "Astro News Portals",
			imageUrl: "/images/astro_vortals.png",
			alt: "AstroVortals",
			summary:
				"Discover Malaysia's premier news portals, offering comprehensive coverage of diverse topics and boasting over 2 million monthly active users (MAU)",
			summary_zh:
				"探索马来西亚首屈一指的新闻门户网站，提供涵盖各种主题的全面报道，并拥有超过 200 万月活跃用户 (MAU)。",
			link: "https://www.astroawani.com/",
			tech: ["React", "ReactQuery", "SCSS", "AWS", "Redux", "Typescript"],
		},
		{
			name: "Ecosystem Design System",
			imageUrl: "/images/eco-design-system.png",
			alt: "eco-design-system",
			summary:
				"Design System built with StorybookJS based on design token and publish as open-source in NPM",
			summary_zh:
				"基于设计令牌使用 StorybookJS 构建的设计系统，并在 NPM 中以开源形式发布。",
			link: "https://meraki-design-system.eco.astro.com.my/",
			tech: ["React", "StorybookJS", "SCSS", "Emotion", "Typescript"],
		},
		{
			name: "Digital Fortress Assistant Portal",
			imageUrl: "/images/dfap.png",
			alt: "dfap",
			summary:
				"CMS Assistant Portal for building website with components and make configuration easier",
			summary_zh: "用于构建带有组件的网站并简化配置的 CMS 辅助门户。",
			link: "",
			tech: ["React", "ReactQuery", "TailwindCSS", "MantineUI", "Typescript"],
		},
		{
			name: "Chativo",
			imageUrl:
				"https://play-lh.googleusercontent.com/tgLiP-ZL-sBuZt2RzDU1tN88Cp7NPbdjF7c0311_dui86f1HrAQM0j4gXaRE0pb5zW0=s360-rw",
			alt: "chativo",
			summary:
				"Enterprise ready live-chat base customer support & engagement software",
			summary_zh: "企业级实时聊天客户支持和互动软件。",
			tech: ["Android", "Kotlin", "Android Jetpack", "Coroutine Flow"],
			link: "https://play.google.com/store/apps/details?id=io.chativo.chat",
		},
		{
			name: "ChativoV",
			imageUrl:
				"https://play-lh.googleusercontent.com/5U5s7sSIuzP6CygPkU2ZYxyOXT-MKv7oiyweGKHgkEgVameOcYt44rnXqCTWZJNZgVqn=s360-rw",
			alt: "chativo-v",
			summary:
				"Live-chat specifically designed for visitors to communicate with real-time agent instantly",
			summary_zh: "专为访客设计的实时聊天，可立即与实时代理沟通。",
			tech: ["React Native", "Javascript", "Redux", "Redux Saga", "RealmJS"],
			link: "https://play.google.com/store/apps/details?id=io.chativo.visitor",
		},
	],
	"project.opensource": [
		{
			name: "React Date Dropdown",
			imageUrl: "/images/date-picker.png",
			alt: "date-picker",
			summary:
				"React Date Dropdown library. Highly customisable and provide individuals components for years, months and days",
			summary_zh:
				"React 日期下拉库。高度可定制，并为年、月和日提供单独的组件。",
			tech: ["React", "StorybookJS", "NPM", "Typescript"],
		},
		{
			name: "CM Script",
			imageUrl: "/images/cm-script.webp",
			alt: "klusterx",
			summary: "CLI script for linting your commit message 🎉",
			summary_zh: "用于检查提交消息的 CLI 脚本 🎉。",
			tech: ["Javascript", "Bash", "CLI"],
		},
	],
};

// client work with its own /work/<slug> page (sitemap, llms.txt and the case pages read this)
export const CASE_LIST = PROJECT_LIST["project.freelance"].filter(
	(p) => p.slug && p.problem && p.outcome,
);

// invert: a black-on-transparent mark that needs flipping in dark mode
export const CLIENT_LIST: {
	name: string;
	logo: string;
	url?: string;
	invert?: boolean;
}[] = [
	{
		name: "Hercules Factory",
		logo: "/images/logo/hercules.png",
		url: "https://hercules-factory.com",
	},
	{
		name: "Regal Global",
		logo: "/images/logo/regal.png",
		url: "https://regalglobal.com.my",
	},
	{
		name: "Cheng Yo Garage",
		logo: "/images/logo/chengyo.png",
		url: "https://beta.chengyogarage.com",
		invert: true,
	},
	{
		name: "MagGrading",
		logo: "/images/logo/mag.png",
		url: "https://maggrading.com/",
	},
	{
		name: "AeroGrading",
		logo: "/images/logo/aero.png",
		url: "https://aerograding.com/",
	},
	{
		name: "TCGKL",
		logo: "/images/logo/tcgkl.png",
		url: "https://www.tcgkl.com/",
	},
	{ name: "HaiKahLang", logo: "/images/logo/hkl.png" },
	{
		name: "N1X Space",
		logo: "/images/logo/n1x.png",
		url: "https://n1x.space/",
	},
];

export const SERVICE_LIST: {
	key: string;
	price: string;
	featured?: boolean;
}[] = [
	{ key: "audit", price: "RM500" },
	{ key: "integration", price: "RM6,000" },
	{ key: "platform", price: "RM18,000", featured: true },
	{ key: "care", price: "RM600 / month" },
];

export const SKILL_LIST = [
	{
		name: "React",
		icon: "/images/skills/react.png",
	},
	{
		name: "NextJS",
		icon: "/images/skills/nextjs.png",
	},
	{
		name: "Typescript",
		icon: "/images/skills/ts.png",
	},
	{
		name: "Javascript",
		icon: "/images/skills/js.png",
	},
	{
		name: "React Query",
		icon: "/images/skills/react_query.png",
	},
	{
		name: "Redux Saga",
		icon: "/images/skills/redux.png",
	},
	{
		name: "Golang",
		icon: "/images/skills/go.png",
	},
	{
		name: "TailwindCSS",
		icon: "/images/skills/tailwindcss.png",
	},
	{
		name: "SASS",
		icon: "/images/skills/sass.png",
	},
	{
		name: "AWS",
		icon: "/images/skills/aws.png",
	},
	{
		name: "Cloudflare",
		icon: "/images/skills/cloudflare.png",
	},
	{
		name: "Google Analytics",
		icon: "/images/skills/google_analytics.png",
	},
	{
		name: "Google Search Console",
		icon: "/images/skills/google_search_console.png",
	},
	{
		name: "CI/CD",
		icon: "/images/skills/bitbucket.png",
	},
	{
		name: "Github & GitLab",
		icon: "/images/skills/gitlab.png",
	},
	{
		name: "Kotlin",
		icon: "/images/skills/kotlin.png",
	},
	{
		name: "Java",
		icon: "/images/skills/java.png",
	},
	{
		name: "Android",
		icon: "/images/skills/android.png",
	},
];

export const CAREER_LIST = [
	{
		title: "YTL AI Labs",
		alt: "ytl",
		url: "https://www.ytlailabs.com",
		role: "Senior Frontend Engineer",
		skills: ["React", "NextJS", "Typescript", "AWS", "FastAPI"],
		period: "Jun 2026 - Present",
		logo: "/images/ytl.png",
		job_scope: [
			"Build and own AI product interfaces end to end with React, Next.js, and TypeScript",
			"Design the application architecture, covering component and state design, data fetching, and rendering strategy",
			"Integrate with Python FastAPI services, including streaming responses from LLM-backed endpoints",
			"Ship and operate applications on AWS, owning deploys, environments, and production issues",
			"Work directly with research and product stakeholders to turn early ideas into shipped features",
			"Prototype UI/UX with AI design tools to shorten the loop from concept to working screen",
		],
		job_scope_zh: [
			"端到端负责 AI 产品界面的开发，技术栈为 React、Next.js 与 TypeScript",
			"设计应用架构，涵盖组件与状态设计、数据获取及渲染策略",
			"对接 Python FastAPI 服务，包括处理 LLM 接口的流式响应",
			"在 AWS 上交付并运维应用，负责部署、环境管理与线上问题处理",
			"直接与研究和产品团队协作，将早期构想转化为可上线的功能",
			"使用 AI 设计工具制作 UI/UX 原型，缩短从概念到可用页面的周期",
		],
	},
	{
		title: "Revolab Sdh Bhd",
		alt: "revolab image",
		url: "https://www.revolab.com/",
		role: "Senior Frontend Engineer",
		skills: ["React", "NextJS", "Typescript", "Golang", "AWS"],
		period: "Aug 2025 - Jun 2026",
		logo: "/images/revolab.png",
		job_scope: [
			"Led end-to-end development of an AI voice agent management platform with React, Next.js, and TypeScript",
			"Owned the application architecture, from component and state design to build and rendering strategy",
			"Built typed client-server contracts against Golang services over ConnectRPC",
			"Shipped and operated the platform on AWS EKS, owning deploys, rollouts, and production issues",
			"Worked directly with product stakeholders to turn requirements into shipped features",
			"Prototyped UI/UX with AI design tools to shorten the loop from idea to working screen",
		],
		job_scope_zh: [
			"主导 AI 语音代理管理平台的端到端开发，技术栈为 React、Next.js 与 TypeScript",
			"负责应用架构设计，涵盖组件与状态设计、构建流程及渲染策略",
			"基于 ConnectRPC 与 Golang 服务对接，建立类型安全的前后端契约",
			"在 AWS EKS 上交付并运维平台，负责部署、灰度发布与线上问题处理",
			"直接与产品方沟通，将业务需求转化为可上线的功能",
			"使用 AI 设计工具制作 UI/UX 原型，缩短从构想到可用页面的周期",
		],
	},
	{
		title: "Astro",
		alt: "astro image",
		url: "https://www.astro.com.my/",
		role: "Senior Associate Frontend Engineer",
		skills: ["React", "Sass", "Redux", "Redux Saga", "StorybookJS"],
		period: "Oct 2022 - Aug 2025",
		logo: "/images/astro.png",
		job_scope: [
			"Launched the PageBuilder CMS for Astro Awani, Gempak, Stadium Astro, Xuan, and Ulagam.",
			"Introduced a Design System using Storybook and published it as open‐source on NPM.",
			"Migrated from ReactJS to NextJS to improve SEO scoring and page performance, boosting pageviews by 89% and DAU by 50% for Gempak, pageviews by 53% and DAU by 34% for Xuan.",
			"Managed AWS infrastructure, including CloudFront, ECS, EC2, Lambda, S3, Route 53, and more.",
			"Managed CDN, DNS, website redirection, and cache optimization on Cloudflare to enhance performance and reliability.",
			"Monitored website traffic using Google Analytics and continuously optimized performance for better indexing on Google Search Console, improving total impression from 210k to 465k and total click from 9.4k to 30k.",
			"Improved Core Web Vitals by fixing various bugs, enhancing website performance, and reducing user bounce rates.",
		],
		job_scope_zh: [
			"为 Astro Awani、Gempak、Stadium Astro、Xuan 和 Ulagam 推出了 PageBuilder CMS。",
			"使用 Storybook 引入了一个设计系统，并在 NPM 上以开源形式发布。",
			"从 ReactJS 迁移到 NextJS，以提高 SEO 评分和页面性能，将 Gempak 的页面浏览量提高了 89%，DAU 提高了 50%，将 Xuan 的页面浏览量提高了 53%，DAU 提高了 34%。",
			"管理 AWS 基础设施，包括 CloudFront、ECS、EC2、Lambda、S3、Route 53 等。",
			"在 Cloudflare 上管理 CDN、DNS、网站重定向和缓存优化，以提高性能和可靠性。",
			"使用 Google Analytics 监控网站流量，并不断优化性能，以便在 Google Search Console 上更好地索引，将总展示次数从 21 万提高到 46.5 万，总点击次数从 9.4 千提高到 3 万。",
			"通过修复各种错误、提高网站性能和降低用户跳出率来改善核心网页指标。",
		],
	},
	{
		title: "Qumon Intelligence",
		alt: "qumon image",
		url: "https://www.qumonintelligence.com/",
		role: "Software Engineer",
		skills: [
			"Kotlin",
			"Java",
			"Android",
			"Javascript",
			"React",
			"React Native",
		],
		period: "Aug 2020 - Sept 2022",
		logo: "/images/qumon.png",
		job_scope: [
			"Develop Android application with Kotlin in MVVM architecture by using Jetpack library, LiveData, Coroutines, Retrofit",
			"Develop hybrid application with React Native, Redux, Redux Saga, RealmDB",
			"Release and Maintain production application in Google Play Store",
			"Develop and maintain websites with ReactJS, NextJS, Redux",
		],
		job_scope_zh: [
			"使用 Jetpack 库、LiveData、协程、Retrofit，以 MVVM 架构使用 Kotlin 开发 Android 应用程序。",
			"使用 React Native、Redux、Redux Saga、RealmDB 开发混合应用程序。",
			"在 Google Play 商店中发布和维护生产应用程序。",
			"使用 ReactJS、NextJS、Redux 开发和维护网站。",
		],
	},
	{
		title: "TimeTec Cloud Sdn Bhd",
		alt: "timetec image",
		url: "https://www.timeteccloud.com/",
		role: "Mobile Application Developer Intern",
		skills: ["Java", "Android", "C#", "Appium Automation Testing", "AWS"],
		period: "Jul 2019 - Jan 2020",
		logo: "/images/timetec.png",
		job_scope: [
			" Native Android development in TimeTec Patrol and QF Master.",
			"Complete project stated in Software Requirement Specification (SRS) within assigned duration.",
			"Debug and fix bugs that reported from either Quality Control (QC) team or feedback from client.",
			"Research in DevOps and modify code to ease automation testing using Appium or Mockito.",
		],
		job_scope_zh: [
			"在 TimeTec Patrol 和 QF Master 中进行原生 Android 开发。",
			"在分配的期限内完成软件需求规格 (SRS) 中声明的项目。",
			"调试并修复质量控制 (QC) 团队报告的错误或来自客户的反馈。",
			"研究 DevOps 并修改代码以使用 Appium 或 Mockito 简化自动化测试。",
		],
	},
];

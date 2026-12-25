import type { BotPurpose, KnownBot } from "../types/bots.ts";

export const purposeLabels: Readonly<Record<BotPurpose, string>> = {
  search: "Search engine",
  "ai-search": "AI search",
  "ai-agent": "AI assistant",
  "ai-api": "Search and crawl API",
  "ai-training": "AI training",
  seo: "SEO tool",
  social: "Link previews",
  ads: "Advertising",
  archive: "Web archive",
  monitoring: "Media monitoring",
  data: "Data collection",
  tool: "Crawling tool",
  signal: "Shared signal",
};

const googleCommon =
  "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers";
const googleSpecial =
  "https://developers.google.com/crawling/docs/crawlers-fetchers/google-special-case-crawlers";
const googleFetchers =
  "https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers";
const metaCrawlers = "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers";
const anthropicCrawlers =
  "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler";
const semrushBots = "https://www.semrush.com/bot/";

/**
 * Bots that robots.txt files name besides the crawlers the popup checks, shown only in the
 * robots.txt view. Each entry comes from the operator's own documentation, or says that the
 * operator doesn't document the name.
 */
export const otherBots: readonly KnownBot[] = [
  // Google
  {
    name: "Googlebot-Image",
    operator: "Google",
    purpose: "search",
    tokens: ["googlebot-image"],
    about: "It crawls images for Google Images, Discover and image results in Google Search.",
    source: googleCommon,
  },
  {
    name: "Googlebot-Video",
    operator: "Google",
    purpose: "search",
    tokens: ["googlebot-video"],
    about: "It crawls videos for video features in Google Search.",
    source: googleCommon,
  },
  {
    name: "Googlebot-News",
    operator: "Google",
    purpose: "search",
    tokens: ["googlebot-news"],
    about: "This name controls Google News. Googlebot does the crawling.",
    source: googleCommon,
  },
  {
    name: "Storebot-Google",
    operator: "Google",
    purpose: "search",
    tokens: ["storebot-google"],
    about: "It crawls product pages for Google Shopping.",
    source: googleSpecial,
  },
  {
    name: "Google-InspectionTool",
    operator: "Google",
    purpose: "seo",
    tokens: ["google-inspectiontool"],
    about:
      "It fetches pages for Google's testing tools, such as the Rich Results Test and URL inspection in Search Console.",
    source: googleCommon,
  },
  {
    name: "GoogleOther",
    operator: "Google",
    purpose: "data",
    tokens: ["googleother", "googleother-image", "googleother-video"],
    about:
      "Google's product teams use it to fetch public content, for example for internal research. It doesn't affect Google Search.",
    source: googleCommon,
  },
  {
    name: "Google-CloudVertexBot",
    operator: "Google",
    purpose: "ai-agent",
    tokens: ["google-cloudvertexbot"],
    about:
      "It crawls sites whose owners asked for it to build Vertex AI agents. It doesn't affect Google Search.",
    source: googleCommon,
  },
  {
    name: "Google-Agent",
    operator: "Google",
    purpose: "ai-agent",
    tokens: ["google-agent"],
    about:
      "Google's agents use it to browse and act on sites when a user asks, and Google says such fetchers generally ignore robots.txt.",
    source: googleFetchers,
  },
  {
    name: "Google-NotebookLM",
    operator: "Google",
    purpose: "ai-agent",
    tokens: ["google-notebooklm"],
    about:
      "This is the former name of the Gemini Notebook fetcher, which reads pages that users add as sources. Google says such fetchers generally ignore robots.txt.",
    source: googleFetchers,
  },
  {
    name: "AdsBot-Google",
    operator: "Google",
    purpose: "ads",
    tokens: ["adsbot-google"],
    about:
      "It checks the quality of pages that Google Ads link to. It ignores the * rules, so only its own group applies.",
    source: googleSpecial,
  },
  {
    name: "AdsBot-Google-Mobile",
    operator: "Google",
    purpose: "ads",
    tokens: ["adsbot-google-mobile"],
    about:
      "It checks the quality of mobile pages that Google Ads link to. It ignores the * rules, so only its own group applies.",
    source: googleSpecial,
  },
  {
    name: "Mediapartners-Google",
    operator: "Google",
    purpose: "ads",
    tokens: ["mediapartners-google"],
    about:
      "It visits sites that show Google ads, such as AdSense, to pick relevant ones. It ignores the * rules, so only its own group applies.",
    source: googleSpecial,
  },
  {
    name: "AI training preference",
    operator: "Shared signal",
    purpose: "signal",
    tokens: ["__usage_ai-training"],
    about:
      "This isn't a crawler. It's a shared way to say whether content may train AI, and Google intends to support it in early 2027.",
    source: googleCommon,
  },

  // Meta
  {
    name: "FacebookExternalHit",
    operator: "Meta",
    purpose: "social",
    tokens: ["facebookexternalhit"],
    about:
      "It fetches the title, description and image for links shared on Facebook, Instagram or Messenger.",
    source: metaCrawlers,
  },
  {
    name: "FacebookBot",
    operator: "Meta",
    purpose: "ai-training",
    tokens: ["facebookbot"],
    about:
      "Meta's crawler page no longer lists this name. The one it documents for AI training is Meta-ExternalAgent.",
    source: metaCrawlers,
  },
  {
    name: "Meta-WebIndexer",
    operator: "Meta",
    purpose: "ai-search",
    tokens: ["meta-webindexer"],
    about: "It improves search in Meta's AI products and helps them cite and link to the site.",
    source: metaCrawlers,
  },
  {
    name: "Meta-ExternalAds",
    operator: "Meta",
    purpose: "ads",
    tokens: ["meta-externalads"],
    about: "It crawls the web to improve Meta's advertising and other business products.",
    source: metaCrawlers,
  },

  // AI companies
  {
    name: "OAI-AdsBot",
    operator: "OpenAI",
    purpose: "ads",
    tokens: ["oai-adsbot"],
    about:
      "It checks that pages submitted as ads on ChatGPT are safe, and visits only those pages.",
    source: "https://developers.openai.com/api/docs/bots",
  },
  {
    name: "anthropic-ai",
    operator: "Anthropic",
    purpose: "ai-training",
    tokens: ["anthropic-ai"],
    about:
      "Anthropic's crawler page doesn't list this name. The ones it documents are ClaudeBot, Claude-User and Claude-SearchBot.",
    source: anthropicCrawlers,
  },
  {
    name: "Claude-Web",
    operator: "Anthropic",
    purpose: "ai-agent",
    tokens: ["claude-web"],
    about:
      "Anthropic's crawler page doesn't list this name. The ones it documents are ClaudeBot, Claude-User and Claude-SearchBot.",
    source: anthropicCrawlers,
  },
  {
    name: "MistralAI-Index",
    operator: "Mistral",
    purpose: "ai-search",
    tokens: ["mistralai-index"],
    about:
      "It indexes pages for Mistral's search, and Mistral says the content isn't used for training.",
    source: "https://docs.mistral.ai/robots",
  },
  {
    name: "MistralAI-Training",
    operator: "Mistral",
    purpose: "ai-training",
    tokens: ["mistralai-training"],
    about: "It collects web content for training Mistral's generative AI models.",
    source: "https://docs.mistral.ai/robots",
  },
  {
    name: "Devin",
    operator: "Cognition",
    purpose: "ai-agent",
    tokens: ["devin"],
    about:
      "It gathers information when someone asks Devin a question, so blocking it keeps the site out of Devin's answers.",
    source: "https://cognition.com/legal/bot-policy",
  },
  {
    name: "CogBot",
    operator: "Cognition",
    purpose: "ai-training",
    tokens: ["cogbot"],
    about: "It gathers public web data for training Cognition's models.",
    source: "https://cognition.com/legal/bot-policy",
  },
  {
    name: "TavilyBot",
    operator: "Tavily",
    purpose: "ai-api",
    tokens: ["tavilybot"],
    about:
      "Tavily documents no robots.txt name and says it won't crawl what Googlebot can't, so this group may have no effect.",
    source: "https://docs.tavily.com/documentation/search-crawler",
  },
  {
    name: "SBIntuitionsBot",
    operator: "SB Intuitions",
    purpose: "ai-training",
    tokens: ["sbintuitionsbot"],
    about: "It collects content for AI development and information analysis.",
    source: "https://www.sbintuitions.co.jp/en/bot/",
  },
  {
    name: "Cotoyogi",
    operator: "ROIS",
    purpose: "ai-training",
    tokens: ["cotoyogi"],
    about: "A Japanese research organization uses it to collect Japanese language data.",
    source: "https://ds.rois.ac.jp/en_center8/en_crawler/",
  },
  {
    name: "ICC-Crawler",
    operator: "NICT",
    purpose: "ai-training",
    tokens: ["icc-crawler"],
    about:
      "A Japanese research institute uses it to collect pages for research on translation, information analysis and AI.",
    source: "https://ucri.nict.go.jp/en/icccrawler.html",
  },
  {
    name: "KlaviyoAIBot",
    operator: "Klaviyo",
    purpose: "ai-agent",
    tokens: ["klaviyoaibot"],
    about: "It reads pages that Klaviyo customers connect, for AI features such as Customer Agent.",
    source: "https://help.klaviyo.com/hc/en-us/articles/40496146232219",
  },
  {
    name: "bedrockbot",
    operator: "Amazon",
    purpose: "ai-agent",
    tokens: ["bedrockbot"],
    about: "It crawls sites that AWS customers add to their Amazon Bedrock knowledge bases.",
    source:
      "https://docs.aws.amazon.com/bedrock/latest/userguide/webcrawl-data-source-connector.html",
  },
  {
    name: "amazon-kendra",
    operator: "Amazon",
    purpose: "ai-agent",
    tokens: ["amazon-kendra"],
    about: "It crawls sites that AWS customers index with the Amazon Kendra search service.",
    source: "https://docs.aws.amazon.com/kendra/latest/dg/stop-web-crawler.html",
  },
  {
    name: "atlassian-bot",
    operator: "Atlassian",
    purpose: "ai-agent",
    tokens: ["atlassian-bot"],
    about: "It crawls websites that Atlassian customers connect to their own workspace.",
    source:
      "https://support.atlassian.com/organization-administration/docs/connect-custom-website-to-rovo/",
  },

  // Search engines
  {
    name: "Bravebot",
    operator: "Brave",
    purpose: "search",
    tokens: ["bravebot"],
    about:
      "Brave says its search crawler has no user agent of its own and skips what Googlebot can't crawl, so this group may have no effect.",
    source: "https://search.brave.com/help/brave-search-crawler",
  },
  {
    name: "Baiduspider",
    operator: "Baidu",
    purpose: "search",
    tokens: [
      "baiduspider",
      "baiduspider-image",
      "baiduspider-video",
      "baiduspider-news",
      "baiduspider-favo",
      "baiduspider-cpro",
      "baiduspider-ads",
    ],
    about: "It crawls pages for Baidu, a Chinese search engine.",
    source: "https://help.baidu.com/question?prod_id=99&class=0&id=3001",
  },
  {
    name: "PetalBot",
    operator: "Huawei",
    purpose: "search",
    tokens: ["petalbot"],
    about: "It crawls pages for Huawei's Petal Search.",
    source: "https://webmaster.petalsearch.com/site/petalbot",
  },
  {
    name: "Slurp",
    operator: "Yahoo",
    purpose: "search",
    tokens: ["slurp"],
    about: "It crawls pages for Yahoo Search and sites such as Yahoo News and Yahoo Finance.",
    source: "https://help.yahoo.com/kb/SLN22600.html",
  },
  {
    name: "Yeti",
    operator: "Naver",
    purpose: "search",
    tokens: ["yeti"],
    about: "It crawls pages for Naver, a South Korean search engine.",
    source: "https://searchadvisor.naver.com/guide/seo-basic-firewall",
  },
  {
    name: "SeznamBot",
    operator: "Seznam",
    purpose: "search",
    tokens: ["seznambot"],
    about: "It crawls pages for Seznam, a Czech search engine.",
    source: "https://o-seznam.cz/napoveda/vyhledavani/en/seznambot-crawler/",
  },
  {
    name: "Sogou",
    operator: "Sogou",
    purpose: "search",
    tokens: ["sogou", "sogou web spider", "sogou spider"],
    about: "It crawls pages for Sogou, a Chinese search engine.",
    source: "http://www.sogou.com/docs/help/webmasters.htm",
  },
  {
    name: "360Spider",
    operator: "360 Search",
    purpose: "search",
    tokens: ["360spider", "360spider-image", "360spider-video"],
    about: "It crawls pages for 360 Search, a Chinese search engine.",
    source: "https://www.so.com/help/help_3_2.html",
  },
  {
    name: "YandexAdditional",
    operator: "Yandex",
    purpose: "ai-search",
    tokens: ["yandexadditional", "yandexadditionalbot"],
    about: "Blocking this name keeps pages out of AI answers in Yandex Search.",
    source: "https://yandex.com/support/webmaster/en/robot-workings/check-yandex-robots",
  },
  {
    name: "Andi",
    operator: "Andi",
    purpose: "ai-search",
    tokens: ["andibot", "andi-searchbot", "andi-user", "andifeedbot"],
    about: "It indexes and reads pages for Andi, an AI search engine.",
    source: "https://andisearch.com/bot",
  },

  // SEO tools
  {
    name: "AhrefsBot",
    operator: "Ahrefs",
    purpose: "seo",
    tokens: ["ahrefsbot"],
    about: "It collects links and page data for Ahrefs' SEO tools and the Yep search engine.",
    source: "https://ahrefs.com/robot",
  },
  {
    name: "AhrefsSiteAudit",
    operator: "Ahrefs",
    purpose: "seo",
    tokens: ["ahrefssiteaudit"],
    about: "It checks sites for technical and on-page issues when an Ahrefs user runs an audit.",
    source: "https://ahrefs.com/robot/site-audit",
  },
  {
    name: "SemrushBot",
    operator: "Semrush",
    purpose: "seo",
    tokens: ["semrushbot"],
    about: "It collects links for Semrush's backlink index.",
    source: semrushBots,
  },
  {
    name: "SiteAuditBot",
    operator: "Semrush",
    purpose: "seo",
    tokens: ["siteauditbot"],
    about: "It checks sites for technical and SEO issues in Semrush's Site Audit.",
    source: semrushBots,
  },
  {
    name: "SemrushBot-BA",
    operator: "Semrush",
    purpose: "seo",
    tokens: ["semrushbot-ba"],
    about: "It checks backlinks for Semrush's Backlink Audit.",
    source: semrushBots,
  },
  {
    name: "SemrushBot-SI",
    operator: "Semrush",
    purpose: "seo",
    tokens: ["semrushbot-si"],
    about: "It reads pages for Semrush's On Page SEO Checker and similar tools.",
    source: semrushBots,
  },
  {
    name: "SemrushBot-SWA",
    operator: "Semrush",
    purpose: "seo",
    tokens: ["semrushbot-swa"],
    about: "It checks that links work for Semrush's SEO Writing Assistant.",
    source: semrushBots,
  },
  {
    name: "MJ12bot",
    operator: "Majestic",
    purpose: "seo",
    tokens: ["mj12bot"],
    about: "It maps links between websites for Majestic's backlink tools.",
    source: "https://mj12bot.com/",
  },
  {
    name: "Dotbot",
    operator: "Moz",
    purpose: "seo",
    tokens: ["dotbot"],
    about: "It collects links for Moz's link index.",
    source: "https://moz.com/help/moz-procedures/crawlers/dotbot",
  },
  {
    name: "Rogerbot",
    operator: "Moz",
    purpose: "seo",
    tokens: ["rogerbot"],
    about: "It audits sites that Moz Pro customers track.",
    source: "https://moz.com/help/moz-procedures/crawlers/rogerbot",
  },
  {
    name: "BLEXBot",
    operator: "SE Ranking",
    purpose: "seo",
    tokens: ["blexbot"],
    about: "SE Ranking's help center documents this crawler and how to block or slow it down.",
    source: "https://help.seranking.com/en/blex-crawler",
  },
  {
    name: "DataForSeoBot",
    operator: "DataForSEO",
    purpose: "seo",
    tokens: ["dataforseobot"],
    about: "It collects links for DataForSEO's Backlinks API.",
    source: "https://dataforseo.com/dataforseo-bot",
  },
  {
    name: "Barkrowler",
    operator: "Babbar",
    purpose: "seo",
    tokens: ["barkrowler"],
    about: "It maps the web for Babbar's SEO tools.",
    source: "https://www.babbar.tech/crawler",
  },
  {
    name: "SEOkicks",
    operator: "SEOkicks",
    purpose: "seo",
    tokens: ["seokicks", "seokicks-robot"],
    about: "It collects links for the SEOkicks backlink database.",
    source: "https://www.seokicks.de/robot.html",
  },

  // Social networks and link previews
  {
    name: "Twitterbot",
    operator: "X",
    purpose: "social",
    tokens: ["twitterbot"],
    about: "It fetches the title, description and image for links shared on X.",
    source: "https://developer.x.com/en/docs/x-for-websites/cards/guides/getting-started",
  },
  {
    name: "LinkedInBot",
    operator: "LinkedIn",
    purpose: "social",
    tokens: ["linkedinbot"],
    about: "It fetches previews for links shared on LinkedIn.",
  },
  {
    name: "Pinterestbot",
    operator: "Pinterest",
    purpose: "social",
    tokens: ["pinterestbot", "pinterest"],
    about: "It indexes pages for Pinterest and keeps details on Pins, such as prices, up to date.",
    source: "https://help.pinterest.com/en/business/article/pinterestbot",
  },
  {
    name: "Slackbot",
    operator: "Slack",
    purpose: "social",
    tokens: ["slackbot", "slackbot-linkexpanding"],
    about: "It fetches previews for links posted in Slack.",
    source: "https://api.slack.com/robots",
  },

  // Advertising
  {
    name: "AmazonAdBot",
    operator: "Amazon",
    purpose: "ads",
    tokens: ["amazonadbot"],
    about: "It scans pages that show Amazon ads, to keep ads relevant and brand-safe.",
    source: "https://adbot.amazon.com/index.html",
  },
  {
    name: "CriteoBot",
    operator: "Criteo",
    purpose: "ads",
    tokens: ["criteobot"],
    about: "It analyzes pages so Criteo can show relevant ads on them.",
    source: "https://www.criteo.com/criteo-crawler/",
  },
  {
    name: "proximic",
    operator: "Comscore",
    purpose: "ads",
    tokens: ["proximic"],
    about: "It analyzes a page's content when an ad is about to show there, to match the ad to it.",
    source: "https://www.comscore.com/Web-Crawler",
  },

  // Archives
  {
    name: "archive.org_bot",
    operator: "Internet Archive",
    purpose: "archive",
    tokens: ["archive.org_bot"],
    about: "It saves pages for the Internet Archive.",
    source: "https://support.archive-it.org/hc/en-us/articles/208001096",
  },
  {
    name: "ia_archiver",
    operator: "Internet Archive",
    purpose: "archive",
    tokens: ["ia_archiver"],
    about: "Sites use this name to ask the Internet Archive not to save their pages.",
    source:
      "https://blog.archive.org/2017/04/17/robots-txt-meant-for-search-engines-dont-work-well-for-web-archives/",
  },

  // Media monitoring and data collection
  {
    name: "magpie-crawler",
    operator: "Brandwatch",
    purpose: "monitoring",
    tokens: ["magpie-crawler"],
    about: "It indexes blogs, forums and news so Brandwatch's customers can find mentions.",
    source: "https://www.brandwatch.com/legal/magpie-crawler/",
  },
  {
    name: "AwarioBot",
    operator: "Awario",
    purpose: "monitoring",
    tokens: ["awariobot", "awariosmartbot", "awariorssbot"],
    about: "It collects new and updated pages for Awario's web monitoring.",
    source: "https://awario.com/bots.html",
  },
  {
    name: "trendictionbot",
    operator: "Trendiction",
    purpose: "monitoring",
    tokens: ["trendictionbot"],
    about: "It crawls news sites, forums and blogs, and sells the data to market researchers.",
    source: "https://www.trendiction.com/bot",
  },
  {
    name: "Webzio-Extended",
    operator: "Webz.io",
    purpose: "ai-training",
    tokens: ["webzio-extended"],
    about: "Blocking this name tells Webz.io not to pass the site's data on for AI use.",
    source: "https://webz.io/bot.html",
  },
  {
    name: "Omgilibot",
    operator: "Webz.io",
    purpose: "data",
    tokens: ["omgili", "omgilibot"],
    about: "Webz.io uses it to collect web data for its customers.",
    source:
      "https://webz.io/blog/web-data/what-is-the-omgili-bot-and-why-is-it-crawling-your-website/",
  },
  {
    name: "Diffbot",
    operator: "Diffbot",
    purpose: "data",
    tokens: ["diffbot"],
    about:
      "It turns pages into structured data for Diffbot and its customers. It follows robots.txt by default, but Diffbot says that can be overridden.",
    source: "https://docs.diffbot.com/docs/does-crawl-respect-robotstxt",
  },
  {
    name: "Brightbot",
    operator: "Bright Data",
    purpose: "data",
    tokens: ["brightbot"],
    about: "It collects web data for Bright Data's products.",
    source: "https://brightdata.com/brightbot",
  },
  {
    name: "VelenPublicWebCrawler",
    operator: "Hunter",
    purpose: "data",
    tokens: ["velenpublicwebcrawler"],
    about:
      "It crawls public pages for Hunter to build business datasets and machine learning models.",
    source: "https://velen.io/",
  },
  {
    name: "Panscient",
    operator: "Panscient",
    purpose: "data",
    tokens: ["panscient.com", "panscient"],
    about: "It's Panscient's web crawler, and Panscient says it follows robots.txt.",
    source: "https://panscient.com/faq.htm",
  },
  {
    name: "TurnitinBot",
    operator: "Turnitin",
    purpose: "data",
    tokens: ["turnitinbot", "turnitin"],
    about: "It collects pages that Turnitin compares student work with to find plagiarism.",
    source: "https://turnitin.com/robot/crawlerinfo.html",
  },

  // Crawling software anyone can run
  {
    name: "Scrapy",
    operator: "Scrapy",
    purpose: "tool",
    tokens: ["scrapy"],
    about: "It's an open-source crawling framework, so anyone can be behind it.",
    source: "https://docs.scrapy.org/en/latest/topics/settings.html",
  },
  {
    name: "img2dataset",
    operator: "Open source",
    purpose: "tool",
    tokens: ["img2dataset"],
    about: "It's an open-source tool that turns lists of image links into datasets.",
    source: "https://github.com/rom1504/img2dataset",
  },
  {
    name: "Cloudflare Browser Run",
    operator: "Cloudflare",
    purpose: "tool",
    tokens: ["cloudflarebrowserrenderingcrawler"],
    about: "Cloudflare customers crawl sites with it through the Browser Run /crawl endpoint.",
    source: "https://developers.cloudflare.com/browser-rendering/reference/robots-txt/",
  },
];

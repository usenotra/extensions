# Notra AEO Toolbar

Click the extension on any page to see which search engines and AI crawlers can reach it, and what they read when they get there. Everything runs in your browser: the extension talks only to the site you're on.

## Crawlers

The popup checks 39 crawlers and 2 robots.txt tokens in five collapsible groups:

| Group                 | Crawlers                                                                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search engines        | Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot                                                                                                                                                                  |
| AI search             | OAI-SearchBot, Claude-SearchBot, PerplexityBot, DuckAssistBot, Amzn-SearchBot, MistralAI-Index, Meta-WebIndexer                                                                                                       |
| AI assistants         | ChatGPT-User, ChatGPT agent, Claude-User, Perplexity-User, MistralAI-User, Meta-ExternalFetcher, Amzn-User                                                                                                            |
| Search and crawl APIs | ExaSearchBot and ExaUser (Exa), ShapBot and Shap-User (Parallel), FirecrawlAgent (Firecrawl), Tavily, LinkupBot and Linkup-User (Linkup), YouBot (You.com), HenkBot (Valyu), KeenableBot and Keenable-User (Keenable) |
| AI training           | GPTBot, ClaudeBot, CCBot, AI2Bot, Meta-ExternalAgent, Amazonbot, Bytespider, cohere-ai, plus the Google-Extended and Applebot-Extended tokens                                                                         |

For each one it reports, for the current URL:

- **robots.txt**: parsed per RFC 9309 with Google's precedence (the longest matching rule wins, Allow wins a tie, `*` and `$` work). A missing robots.txt allows everything and one that errors with 5xx blocks everything, the way crawlers treat it. A 429 blocks only Google, which treats it like a server error; the standard treats it like a missing file. A robots.txt that redirects to another site is reported as such, since the page can't read it. Amzn-SearchBot follows Googlebot's rules, then Bingbot's, when it isn't listed, since Amazon says it follows other search bots but not which. Click a crawler to see the line that decided it.
- **noindex**: from `<meta name="robots">`, crawler-specific meta tags (`googlebot`, `bingbot`, …) and `X-Robots-Tag` headers, including `googlebot: noindex` scoping. A noindex that only JavaScript adds is flagged for the crawlers that render.
- **Snippets**: `nosnippet` or `max-snippet:0` flags search, AI search and search API crawlers as **Crawlable, nosnippet**, since no text may be quoted and Google keeps the page out of AI Overviews. A positive `max-snippet:N` shows as **Snippet capped at N chars**. Limits that only JavaScript adds count for the crawlers that render.
- **noai / noimageai**: these meta robots or `X-Robots-Tag` values flag AI training crawlers as **Crawlable, marked noai** (or **noimageai**). They aren't part of a standard, so it's up to each operator whether to honor them.
- **Live test** (optional): **Test live as crawlers** requests the page once per crawler with its user agent and no cookies, to catch 403s, challenge pages and firewalls that block by user agent. On an HTTPS page it also requests the page's `http://` address to check that it redirects to HTTPS. The requests come from your own connection, so a firewall that verifies crawler IP addresses can answer differently than it would to the real crawler.

**Test another path** at the bottom checks any URL on the same site against the robots.txt already loaded, with no extra requests, and lists which crawlers it blocks and the line that does it.

## Content

Most AI crawlers don't run JavaScript. The Content tab fetches the page's raw HTML without cookies and compares it to the rendered page:

- words in the HTML vs after JavaScript, and the share of the visible vocabulary that's already in the HTML
- title, description, canonical, H1s, headings, links, images without alt and language, with differences after JavaScript highlighted
- **Page checks:** one H1 and no skipped heading levels with `<main>` and `<nav>` landmarks, link text that says where it goes (not "Learn more"), navigation links that are in the HTML and not only added by JavaScript, links, buttons and fields with names or labels, and a published date on article pages
- **Structured data:** whether the JSON-LD parses, a content type such as Article or Product, a brand entity (an Organization with an `@id` other nodes reference and `sameAs` links), complete Organization details, and `og:title`, `og:description`, `og:image` and `og:type`
- the text a non-rendering crawler reads, with a copy button

The page, structured data, site and agent file checks are ported from Notra's Agent Ready scanner, limited to what works on a single page.

## Content Grade

Scores how well an article or docs page suits AI answer engines. It grades what most AI crawlers read: the main content of the page's HTML before JavaScript runs, without navigation, footers, cookie banners, sidebars, bylines and related-post cards. The tab says what it graded and shows the text.

- **Text that needs JavaScript** isn't graded from the rendered page. If the HTML has under 40% of the content's words, the Markdown version is graded instead (the `.md` path, a Markdown alternate link or `Accept: text/markdown`), and without one there's no grade. Under 80%, the tab warns that crawlers miss part of the page.
- **A Markdown version that differs** a lot from the HTML is pointed out.
- **Homepages, post lists, product, pricing, contact and account pages** aren't graded, because the criteria are made for articles and docs.
- **Text that isn't English** skips the checks that match English phrases, units or sentence lengths, and the tab lists them. The language is read from the text, not from `lang`.

It gives a letter grade, a score per criterion and up to 12 fixes, most of them quoting the passage to change:

- **Answer first:** the opening answers directly, without filler, and sections lead with their answer
- **Headings and structure:** H2s, heading density, question headings, heading order, lists or tables
- **Facts and sources:** specific numbers, linked sources and a source next to each figure
- **Freshness:** mentions the current year, no stale years, a recent update date
- **Structured data and agent readiness:** JSON-LD, Article or BlogPosting, FAQPage or HowTo, `dateModified`, and the share of the extension's other checks the page passes
- **Readability:** sentence length, very long sentences, paragraph length

The checks are ported from Notra's content grader and run in the browser. Nothing is sent to an AI model.

## Signals

**Site checks:** robots.txt parses with no lines crawlers skip (`Host`, `Clean-param` and similar extensions are fine), AI usage preferences (`Content-Signal`, or IETF `Content-Usage` in robots.txt or a response header), the page answers 200 over HTTPS (and, after a live test, that `http://` redirects to HTTPS), a made-up URL answers 404 or 410 rather than a soft 404 (with a Markdown error body for `Accept: text/markdown` noted), and the page itself isn't an error page that answers 200.

Site files and page directives: robots.txt status and size, `Content-Signal` and `Content-Usage` lines, `schemamap`, `llms.txt`, `llms-full.txt`, `sitemap.xml` and the sitemaps robots.txt lists, TDM reservation (`tdm-reservation` header or meta, `/.well-known/tdmrep.json`), crawl-delay, `X-Robots-Tag`, meta robots and `data-nosnippet`.

## robots.txt files

When you open a site's robots.txt, the extension keeps the browser's plain-text page and adds a small logo beside each bot name. Hovering a name, or moving to it with Tab, says who runs the bot and what it's for. The text stays as it is, so copying it gives the original file. The **Explain bots** checkbox at the top, like the one Chrome shows above JSON, is on by default and turns the logos and details off. The next file opens the way you left it.

It knows the crawlers above and the bots in `src/constants/bots.ts`, picked from the names 2,064 of the 4,000 most visited sites use in their robots.txt. Descriptions follow the operator's own documentation, linked in each entry's `source`. Names an operator doesn't document, such as `anthropic-ai` or `Bravebot`, say so, and any other name shows as an unknown bot.

## Sitemap indexes

When you open a sitemap index, the extension adds the number of pages to each sitemap it lists, and the total to a bar at the top. It fetches the first 50 sitemaps, four at a time, and **Count the rest** fetches the others. Gzipped sitemaps work too. A sitemap that is an index itself shows how many sitemaps it lists, and those aren't opened. One that can't be counted says why on hover, for example because it's on another domain that doesn't let the page read it. Each address is a link that opens in a new tab, and so are the page addresses in a single sitemap.

The **Count pages** checkbox is on by default. Unticking it stops the requests, and the next index opens the way you left it.

In Chrome the counts and links go into the browser's own XML tree. Firefox keeps its tree out of reach, and Chrome shows none when a sitemap has `xhtml:link` language versions or its own CSS, so there the extension draws the same plain tree itself. A single sitemap with its own CSS keeps its look. Pages that a site turns into HTML with XSLT stay as they are.

## Markdown

**Markdown for agents** runs [Agentside](https://github.com/usenotra/agentside)'s checks on the page:

- **Markdown version.** It requests the page's markdown twin: the page's own `<link rel="alternate" type="text/markdown">` if it points to the same site, otherwise `/page.md` (`/index.md` for `/`).
- **`Accept: text/markdown`.** It requests the page with that header to see whether it returns markdown.
- **AI crawlers.** After a live test, it reports which AI crawlers got markdown.
- **When markdown is served:** it also checks the alternate link, the twin's canonical link, `Vary: Accept, User-Agent` and whether the headings match.

Next.js App Router pages get no failure for a missing `Vary: Accept`. Since 15.5, Next.js replaces the `Vary` header set in `next.config`, a proxy or middleware ([vercel/next.js#85999](https://github.com/vercel/next.js/issues/85999)), so the row shows "Info" with a tooltip instead. It's recognised by `next-router-state-tree` in the `Vary` header itself.

A site that serves no markdown only gets warnings.

## llms.txt

Checks `/llms.txt` against [llmstxt.org](https://llmstxt.org): that it's served as text, starts with a `# title`, has a `> summary`, links its pages as `[title](url)` items (ideally to `.md` versions), stays a short index, and lists the page you're on. It shows the file's sections, and checks that `/llms-full.txt` exists, is text and has a title, with its size and a rough token count.

## Agent Tools

- **WebMCP tools.** Forms the page marks with `toolname` and `tooldescription` (WebMCP's declarative API), with each input's type, whether it's required and its `toolparamdescription` or label. In Chrome with WebMCP turned on (the origin trial, or "WebMCP for testing" in `chrome://flags`), it also lists tools registered from scripts through `document.modelContext.getTools()`, with their JSON Schema input. Each tool is checked for a valid, unique name (1 to 128 letters, digits, `_`, `-` or `.`), a description, described parameters, and `toolautosubmit` on forms that do more than read. The extension never runs a tool.
- **MCP server.** Whether the site advertises its own MCP server: Server Cards in `/.well-known/ai-catalog.json` ([SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards)), a card at `/mcp/server-card`, the older `/.well-known/mcp.json`, the OAuth metadata MCP servers publish at `/.well-known/oauth-protected-resource`, and links in llms.txt that look like MCP endpoints. It lists each server's name, version and endpoints. It doesn't connect to the server.
- **Agent files.** Which discovery files the site serves: the API catalog (`/.well-known/api-catalog`), an A2A agent card (`/.well-known/agent-card.json`), an agent skills index, `auth.md`, an agent resource manifest (`/.well-known/ard.json`) and a commerce profile (`/.well-known/ucp`). Most sites only need the ones that match what they offer, so missing files aren't failures.

## User Agent

Switches the current tab to a crawler's user agent (from the crawler list) or one you saved, and reloads it, so you can browse the site the way that crawler asks for it. Client hints are removed too. It lasts until you switch back, close the tab or quit the browser, and the toolbar icon shows **UA** while it's on. A live test in that tab still sends each crawler's own user agent. Saved user agents sync across your browsers through `storage.sync`, one key per item, like the saved filters of the Search Console extension.

**Copy report** copies the whole check as Markdown.

## Permissions

- `activeTab` and `scripting`: when you click the extension, it runs a script in that tab that reads the page and fetches robots.txt, the raw HTML and the site files from the same origin.
- `declarativeNetRequestWithHostAccess`: for the live test and the user agent switch. Browsers don't let pages set the `User-Agent` header, so the extension adds a short-lived session rule per crawler, scoped to that tab and to requests tagged with a `__notra_probe` parameter, and removes the rules when the test ends. Rewriting headers needs host access, which clicking the extension grants for that tab (`activeTab`), so the rules need no prompt. Afterwards the popup checks that the browser applied the rules. If it didn't, the test reports that instead of showing results, and the next run asks for access to that site only (an optional host permission). Switching the user agent asks for access to the site the same way, since the rule has to apply after the reload, and adds one session rule scoped to that tab.
- Optional host access to the site's `http://` origin: the live test's HTTPS redirect check. `activeTab` covers only the tab's own `https://` origin, and an HTTPS page can't request `http://` itself, so the popup makes that request and the first live test on a site asks for access to both origins in one prompt (the browser remembers it). Declining only skips the redirect check.
- A content script on `/robots.txt` addresses: it explains the bots in the file. It has to match every site, so browsers say at install that the extension can read and change data on all websites, although this script only runs on that address. Firefox lets you take the access away again in the add-on's settings.
- A content script on addresses that contain `.xml` or `sitemap`: it counts the pages in a sitemap index, turns the addresses in a sitemap into links and does nothing on any other page. It requests only the sitemaps the index lists, while **Count pages** is ticked.
- `storage`: the robots.txt and sitemap checkboxes in local storage, saved user agents in `storage.sync`, and cached reports, the last open tab and the switched user agent in session storage.

No data leaves the browser except those requests to the site you're checking, the sitemaps an index lists, and the Server Cards its AI catalog links to. The popup shows the tab's favicon only when the site serves it from its own origin.

Results are cached per URL in session storage (the last 25 pages, cleared when the browser closes), so reopening the popup shows the last result straight away while a fresh check runs. The popup also reopens on the tab you were last on, until the browser closes.

## Develop

The extension is TypeScript, bundled with esbuild into five scripts: `popup.js` for the popup, `page.js`, which is injected into the tab being checked, `robots.js`, which runs on robots.txt files, `sitemap.js`, which runs on sitemap indexes, and `background.js`, which adds the link context menu and opens the getting-started page on usenotra.com once, right after install (not on updates). The popup uses [Effect](https://effect.website) for the browser APIs (services in `src/popup/services`), timeouts and the live test's session rules, which are removed however the test ends.

```sh
pnpm --filter notra dev        # rebuild on change
pnpm --filter notra test       # robots.txt and X-Robots-Tag tests
pnpm --filter notra typecheck
```

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

Operator logos are bundled SVGs in `src/assets/logos`, from [SVGL](https://svgl.app), [Simple Icons](https://simpleicons.org) (Amazon, Baidu, Brave, Huawei, Internet Archive, Naver, Semrush and Sogou) and the operators' own sites (Ai2, Andi, ByteDance, Common Crawl, Diffbot, Exa, Keenable, Linkup, Mistral, OpenAI, Parallel, Perplexity, Scrapy, Tavily, Valyu, Yandex, You.com). They're trademarks of their owners, and a note at the end of the Crawler Access tab says Notra isn't affiliated with them. UI icons are [Hugeicons](https://hugeicons.com) (the free, MIT-licensed set). License information for everything bundled, the license text or the owner's terms for each logo, is on the licenses page (`public/licenses.html`), linked from that note and the popup footer.

Crawler names, tokens, user agents and a link to each operator's own documentation live in `src/constants/crawlers.ts`, and each crawler's details in the popup link to that page. Two entries are less certain: ByteDance publishes no documentation for Bytespider, and Cohere's page lists no active bot, so those two entries say so. Where an operator documents a user agent, the live test sends that exact string.

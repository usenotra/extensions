# Notra: Crawler Access

Click the extension on any page to see which search engines and AI crawlers can reach it, and what they read when they get there. Everything runs in your browser: the extension talks only to the site you're on.

## Crawlers

The popup checks 23 crawlers in four groups:

| Group          | Crawlers                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Search engines | Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot                                                                                  |
| AI search      | OAI-SearchBot, Claude-SearchBot, PerplexityBot, DuckAssistBot                                                                         |
| AI assistants  | ChatGPT-User, Claude-User, Perplexity-User, MistralAI-User, Meta-ExternalFetcher                                                      |
| AI training    | GPTBot, ClaudeBot, CCBot, Meta-ExternalAgent, Amazonbot, Bytespider, cohere-ai, plus the Google-Extended and Applebot-Extended tokens |

For each one it reports, for the current URL:

- **robots.txt**: parsed per RFC 9309 with Google's precedence (the longest matching rule wins, Allow wins a tie, `*` and `$` work). A missing robots.txt allows everything; one that errors with 5xx or 429 blocks everything, the way crawlers treat it. Click a crawler to see the line that decided it.
- **noindex**: from `<meta name="robots">`, crawler-specific meta tags (`googlebot`, `bingbot`, …) and `X-Robots-Tag` headers, including `googlebot: noindex` scoping. A noindex that only JavaScript adds is flagged for the crawlers that render.
- **Live test** (optional): **Test live as crawlers** requests the page once per crawler with its user agent and no cookies, to catch 403s, challenge pages and firewalls that block by user agent. The requests come from your own connection, so a firewall that verifies crawler IP addresses can answer differently than it would to the real crawler.

## Content

Most AI crawlers don't run JavaScript. The Content tab fetches the page's raw HTML without cookies and compares it to the rendered page:

- words in the HTML vs after JavaScript, and the share of the visible vocabulary that's already in the HTML
- title, description, canonical, H1s, headings, links, images without alt, JSON-LD types, Open Graph and language, with differences after JavaScript highlighted
- the text a non-rendering crawler reads, with a copy button

## Signals

Site files and page directives: robots.txt status and size, `Content-Signal` lines, `schemamap`, `llms.txt`, `llms-full.txt`, `sitemap.xml` and the sitemaps robots.txt lists, TDM reservation (`tdm-reservation` header or meta, `/.well-known/tdmrep.json`), crawl-delay, `X-Robots-Tag`, meta robots and `data-nosnippet`.

**Copy report** copies the whole check as Markdown.

## Permissions

- `activeTab` and `scripting`: when you click the extension, it runs a script in that tab that reads the page and fetches robots.txt, the raw HTML and the site files from the same origin.
- `declarativeNetRequest` and an optional host permission: only for the live test. Browsers don't let pages set the `User-Agent` header, so the extension adds a short-lived session rule per crawler, scoped to that tab and to requests tagged with a `__notra_probe` parameter, and removes the rules when the test ends. The first live test on a site asks for access to that site only.

No data leaves the browser except those requests to the site you're checking.

## Develop

```sh
pnpm --filter notra dev     # rebuild on change
pnpm --filter notra test    # robots.txt and X-Robots-Tag tests
```

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

Crawler names, tokens and user agents live in `src/constants.js`.

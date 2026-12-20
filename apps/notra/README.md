# Notra - AEO / AI SEO Tool

Click the extension on any page to see which search engines and AI crawlers can reach it, and what they read when they get there. Everything runs in your browser: the extension talks only to the site you're on.

## Crawlers

The popup checks 28 crawlers and 2 robots.txt tokens in five collapsible groups:

| Group                 | Crawlers                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Search engines        | Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot                                                                                  |
| AI search             | OAI-SearchBot, Claude-SearchBot, PerplexityBot, DuckAssistBot, Amzn-SearchBot                                                         |
| AI assistants         | ChatGPT-User, Claude-User, Perplexity-User, MistralAI-User, Meta-ExternalFetcher, Amzn-User                                           |
| Search and crawl APIs | ExaSearchBot (Exa), ShapBot and Shap-User (Parallel), FirecrawlAgent (Firecrawl), Tavily                                              |
| AI training           | GPTBot, ClaudeBot, CCBot, Meta-ExternalAgent, Amazonbot, Bytespider, cohere-ai, plus the Google-Extended and Applebot-Extended tokens |

For each one it reports, for the current URL:

- **robots.txt**: parsed per RFC 9309 with Google's precedence (the longest matching rule wins, Allow wins a tie, `*` and `$` work). A missing robots.txt allows everything and one that errors with 5xx blocks everything, the way crawlers treat it. A 429 blocks only Google, which treats it like a server error; the standard treats it like a missing file. A robots.txt that redirects to another site is reported as such, since the page can't read it. Click a crawler to see the line that decided it.
- **noindex**: from `<meta name="robots">`, crawler-specific meta tags (`googlebot`, `bingbot`, …) and `X-Robots-Tag` headers, including `googlebot: noindex` scoping. A noindex that only JavaScript adds is flagged for the crawlers that render.
- **Snippets**: `nosnippet` or `max-snippet:0` flags search, AI search and search API crawlers as **Crawlable, nosnippet**, since no text may be quoted and Google keeps the page out of AI Overviews. A positive `max-snippet:N` shows as **Snippet capped at N chars**.
- **noai / noimageai**: these meta robots or `X-Robots-Tag` values flag AI training crawlers as **Crawlable, marked noai** (or **noimageai**). They aren't part of a standard, so it's up to each operator whether to honor them.
- **Live test** (optional): **Test live as crawlers** requests the page once per crawler with its user agent and no cookies, to catch 403s, challenge pages and firewalls that block by user agent. The requests come from your own connection, so a firewall that verifies crawler IP addresses can answer differently than it would to the real crawler.

**Copy report** copies the whole check as Markdown.

## Permissions

- `activeTab` and `scripting`: when you click the extension, it runs a script in that tab that reads the page and fetches robots.txt, the raw HTML and the site files from the same origin.
- `declarativeNetRequestWithHostAccess`: only for the live test. Browsers don't let pages set the `User-Agent` header, so the extension adds a short-lived session rule per crawler, scoped to that tab and to requests tagged with a `__notra_probe` parameter, and removes the rules when the test ends. Rewriting headers needs host access, which clicking the extension grants for that tab (`activeTab`), so there's no prompt. Afterwards the popup checks that the browser applied the rules. If it didn't, the test reports that instead of showing results, and the next run asks for access to that site only (an optional host permission).

No data leaves the browser except those requests to the site you're checking. The popup shows the tab's favicon only when the site serves it from its own origin.

Results are cached per URL in session storage (the last 25 pages, cleared when the browser closes), so reopening the popup shows the last result straight away while a fresh check runs.

## Develop

The extension is TypeScript, bundled with esbuild into three scripts: `popup.js` for the popup, `page.js`, which is injected into the tab being checked, and `background.js`, which opens the getting-started page on usenotra.com once, right after install (not on updates). The popup uses [Effect](https://effect.website) for the browser APIs (services in `src/popup/services`), timeouts and the live test's session rules, which are removed however the test ends.

```sh
pnpm --filter notra dev        # rebuild on change
pnpm --filter notra test       # robots.txt and X-Robots-Tag tests
pnpm --filter notra typecheck
```

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

Operator logos are bundled SVGs in `src/assets/logos`, from [SVGL](https://svgl.app), [Simple Icons](https://simpleicons.org) (Amazon) and the operators' own sites (ByteDance, Common Crawl, Exa, Mistral, OpenAI, Parallel, Perplexity, Tavily, Yandex). They're trademarks of their owners, and the popup footer says Notra isn't affiliated with them. UI icons are [Hugeicons](https://hugeicons.com) (the free, MIT-licensed set). License information for everything bundled, the license text or the owner's terms for each logo, is on the licenses page (`public/licenses.html`), linked from the popup footer.

Crawler names, tokens, user agents and a link to each operator's own documentation live in `src/constants/crawlers.ts`, and each crawler's details in the popup link to that page. Two entries are less certain: ByteDance publishes no documentation for Bytespider, and Cohere's page lists no active bot, so those two entries say so. Where an operator documents a user agent, the live test sends that exact string.

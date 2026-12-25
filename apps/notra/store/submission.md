# Store submissions

Everything the Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons ask for. The images are in this folder. Build the packages with `pnpm --filter notra build`.

| Store   | Package                                                                         |
| ------- | ------------------------------------------------------------------------------- |
| Chrome  | `dist/notra-chrome-<version>.zip`                                               |
| Edge    | `dist/notra-chrome-<version>.zip`, the same file                                |
| Firefox | `dist/notra-firefox-<version>.zip` and the source code, see [Firefox](#firefox) |

## Listing

- **Name:** Notra AEO Toolbar
- **Summary for Chrome and Edge:** comes from `description` in `manifest.json`
- **Summary for Firefox:** See which search engines and AI crawlers can reach the page you're on and what blocks them. You can also grade articles for AI answer engines, and see who runs the bots in any robots.txt file.
- **Description:** `description.txt`
- **Category:** Developer Tools on Chrome and Edge, Web Development on Firefox
- **Language:** English
- **Website:** https://www.usenotra.com
- **Support:** https://usenotra.com/contact
- **Privacy policy:** https://www.usenotra.com/privacy (with `www`, because Chrome's check timed out on the redirect)
- **Search terms for Edge:** aeo, ai seo, ai crawlers, robots.txt, llms.txt, sitemap, seo
- **License for Firefox:** MIT

## Privacy answers for Chrome and Edge

**Single purpose**

> Show whether search engines and AI crawlers can reach and read a website, by checking the open page and explaining the site's robots.txt and sitemap files.

**activeTab**

> When the user clicks the extension, it reads the open page and requests that site's robots.txt, HTML and related files to check them.

**scripting**

> Runs the extension's own packaged script in the tab the user clicked it on, to read the page's tags, text and structured data for the checks.

**declarativeNetRequestWithHostAccess**

> The live test requests the page with each crawler's user agent, and the user agent tab does the same for browsing. Pages can't set the User-Agent header themselves, so the extension adds temporary session rules that change it for that tab only. It removes the test's rules when the test ends.

**storage**

> Stores the user's saved user agents in sync storage, two display settings in local storage, and recent check results in session storage, which is cleared when the browser closes.

**contextMenus**

> Adds one item to the link menu, "Test this link against robots.txt".

**Host permissions**

> Two content scripts start by themselves. One runs on robots.txt addresses and explains the bots in the file. The other runs on addresses that contain ".xml" or "sitemap", and it counts the pages in sitemap indexes and links the addresses in sitemaps. Any website can have these files, so the patterns cover all sites. The optional host access is requested for a single site when the user starts a live test or switches the user agent.

**Remote code:** No. All code is in the package.

**Data usage:** Tick "Website content" and "Web history". The extension reads the open page and keeps recent results with their addresses on the device. It doesn't sell or transfer the data, and doesn't use it for anything unrelated to its purpose. The three certifications are true, but the account owner has to confirm them.

## Notes for reviewers

> No account or credentials are needed.
>
> 1. Open https://www.usenotra.com and click the extension. The Crawlers tab lists which search and AI crawlers can reach the page.
> 2. Click "Test live as crawlers". The extension requests the page once per crawler user agent, and the browser may ask for access to that site.
> 3. Open an article such as https://en.wikipedia.org/wiki/Web_crawler, click the extension and open the Content Grade tab.
> 4. Open https://www.nytimes.com/robots.txt. Bot names have a logo, and hovering over one explains the bot. The "Explain bots" checkbox at the top turns this off.
> 5. Open https://www.whitehouse.gov/sitemap_index.xml. Each sitemap gets its page count, and the total is at the top.
>
> The extension opens https://www.usenotra.com/extension/welcome once after installation.

## Firefox

- Choose desktop Firefox only.
- Answer **Yes** to the question about source code, because esbuild bundles the scripts. Create the source file from the released commit with `git archive --format=zip -o apps/notra/dist/notra-source.zip HEAD` in the repository's root.
- `manifest.json` declares that no data is collected, because nothing is sent to Notra.

**Build instructions for the reviewer**

> You need Node.js 24 or newer and pnpm 11.0.9. In the source folder run:
>
> CI=1 pnpm install --frozen-lockfile
> pnpm --filter notra build
>
> The add-on is then in apps/notra/dist/firefox. The scripts are bundled with esbuild and not minified. The source is also at https://github.com/usenotra/extensions.
>
> The validator warns about innerHTML in popup.js and robots.js. Both come from one helper in src/popup/dom.ts that parses the extension's own packaged SVG icons. No text from a website reaches it.

## Privacy policy

The policy covers Search Console Saved Filters but not this extension yet. Add this section before submitting:

> **Notra AEO Toolbar browser extension**
>
> The Notra AEO Toolbar for Chrome, Edge and Firefox works without a Notra account and sends no page content, browsing history or check results to Notra or to an AI model. When you click it, it reads the open page and requests files from that site, such as robots.txt and the page's HTML, to check them. It can also request addresses that the site's own files list, such as MCP server cards. The live test requests the page with the user agents of known crawlers. On robots.txt files and sitemaps, the extension runs by itself to explain bots, count pages and link addresses, and on a sitemap index it requests the sitemaps listed there.
>
> The extension keeps recent results in your browser's session storage, which is cleared when the browser closes. It keeps two display settings in local storage, and user agents you save in sync storage, which your browser can sync to your other devices through your browser account. After installation it opens a getting-started page on usenotra.com, which is covered by the website sections of this policy. You can delete this data by uninstalling the extension.

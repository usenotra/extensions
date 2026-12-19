// Functions injected into the inspected tab with scripting.executeScript. Each one must be
// self-contained: it is serialized and runs in the page's isolated world, so it can fetch
// same-origin URLs (robots.txt, the page itself) without extra host permissions.
(() => {
  // Reads the rendered page and fetches what a crawler would request: the raw HTML
  // (no cookies, no JavaScript), robots.txt and the site's AI and sitemap files.
  async function collectPage({ maxHtmlBytes, maxRobotsBytes, blockTags }) {
    const readCapped = async (response, limit) => {
      const reader = response.body?.getReader();
      if (!reader) {
        return { text: "", bytes: 0, truncated: false };
      }
      const chunks = [];
      let bytes = 0;
      let truncated = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        bytes += value.byteLength;
        chunks.push(value);
        if (bytes >= limit) {
          truncated = true;
          await reader.cancel().catch(() => {});
          break;
        }
      }
      const merged = new Uint8Array(Math.min(bytes, limit));
      let offset = 0;
      for (const chunk of chunks) {
        const room = merged.length - offset;
        if (room <= 0) {
          break;
        }
        merged.set(chunk.subarray(0, room), offset);
        offset += Math.min(chunk.byteLength, room);
      }
      return { text: new TextDecoder().decode(merged), bytes, truncated };
    };

    const get = async (url, limit) => {
      const started = performance.now();
      try {
        const response = await fetch(url, {
          credentials: "omit",
          cache: "no-store",
          redirect: "follow",
          headers: { accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8" },
        });
        const body = await readCapped(response, limit);
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          ok: true,
          status: response.status,
          url: response.url,
          redirected: response.redirected,
          headers,
          ...body,
          ms: Math.round(performance.now() - started),
        };
      } catch (error) {
        return { ok: false, error: String(error?.message ?? error), url };
      }
    };

    const pageUrl = location.href.split("#")[0];
    const origin = location.origin;
    const metas = [...document.querySelectorAll("meta[name]")].map((meta) => ({
      name: meta.getAttribute("name"),
      content: meta.getAttribute("content") ?? "",
    }));

    const rendered = {
      title: document.title,
      lang: document.documentElement.lang,
      // Same extraction as the raw HTML gets in analyze.js, so hidden menus and tabs count
      // on both sides and only JavaScript makes the difference.
      text: (() => {
        const clone = document.body?.cloneNode(true);
        if (!clone) {
          return "";
        }
        clone
          .querySelectorAll(
            "script, style, template, svg, iframe, object, canvas, noscript, link, meta",
          )
          .forEach((node) => node.remove());
        const blocks = new Set(blockTags);
        let out = "";
        const walk = (node) => {
          for (const child of node.childNodes) {
            if (child.nodeType === 3) {
              out += child.nodeValue;
            } else if (child.nodeType === 1) {
              const block = blocks.has(child.localName);
              out += block ? "\n" : "";
              walk(child);
              out += block ? "\n" : "";
            }
          }
        };
        walk(clone);
        return out.replace(/\s+/g, " ").slice(0, 400000);
      })(),
      metas,
      canonical: document.querySelector('link[rel~="canonical"]')?.href ?? "",
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim()).filter(Boolean),
      headings: document.querySelectorAll("h1, h2, h3, h4, h5, h6").length,
      links: document.querySelectorAll("a[href]").length,
      images: document.images.length,
      jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
    };

    const [raw, robots, llms, llmsFull, tdmrep, sitemap] = await Promise.all([
      get(pageUrl, maxHtmlBytes),
      get(`${origin}/robots.txt`, maxRobotsBytes),
      get(`${origin}/llms.txt`, 64 * 1024),
      get(`${origin}/llms-full.txt`, 4 * 1024),
      get(`${origin}/.well-known/tdmrep.json`, 16 * 1024),
      get(`${origin}/sitemap.xml`, 4 * 1024),
    ]);

    return { url: pageUrl, origin, rendered, raw, robots, llms, llmsFull, tdmrep, sitemap };
  }

  // Requests the page once per crawler. The extension's session rules swap the
  // User-Agent for each request, keyed by the probe parameter in its URL.
  async function probeCrawlers({ probes, limit }) {
    const stripText = (html) =>
      html
        .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;|&#160;/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const run = async ({ id, url }) => {
      const started = performance.now();
      try {
        const response = await fetch(url, {
          credentials: "omit",
          cache: "no-store",
          redirect: "follow",
        });
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let html = "";
        let bytes = 0;
        if (reader) {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            bytes += value.byteLength;
            if (html.length < limit) {
              html += decoder.decode(value, { stream: true });
            }
          }
        }
        const finalUrl = new URL(response.url);
        finalUrl.searchParams.delete("__notra_probe");
        return {
          id,
          ok: true,
          status: response.status,
          url: finalUrl.href,
          redirected: response.redirected,
          bytes,
          textLength: stripText(html).length,
          title: html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "",
          head: html.slice(0, 3000),
          mitigated: response.headers.get("cf-mitigated") ?? "",
          xRobotsTag: response.headers.get("x-robots-tag") ?? "",
          ms: Math.round(performance.now() - started),
        };
      } catch (error) {
        return { id, ok: false, error: String(error?.message ?? error) };
      }
    };

    const results = [];
    const queue = [...probes];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (queue.length) {
          results.push(await run(queue.shift()));
        }
      }),
    );
    return results;
  }

  globalThis.NotraCollect = { collectPage, probeCrawlers };
})();

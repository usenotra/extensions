import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { JSDOM } from "jsdom";
import { countSitemap, countSitemaps } from "../src/sitemap/count.ts";
import { indexedSitemaps, sitemapSize } from "../src/utils/sitemap.ts";

const urlset = (pages: number) =>
  `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${"<url><loc>https://example.com/</loc></url>".repeat(pages)}</urlset>`;
const page = "https://example.com/sitemap.xml";
const { signal } = new AbortController();

test("counts pages, not images, alternates or comments", () => {
  assert.deepEqual(sitemapSize(urlset(3)), { lists: "pages", count: 3 });
  assert.deepEqual(
    sitemapSize(
      `<s:urlset><!-- <s:url> --><s:url><s:loc>a</s:loc><image:image><image:loc>b</image:loc></image:image></s:url>\n<s:url\n></s:url></s:urlset>`,
    ),
    { lists: "pages", count: 2 },
  );
  assert.deepEqual(sitemapSize("<urlset/>"), { lists: "pages", count: 0 });
});

test("a nested index counts its sitemaps, and other files aren't sitemaps", () => {
  assert.deepEqual(
    sitemapSize("<sitemapindex><sitemap><loc>a</loc></sitemap><sitemap></sitemap></sitemapindex>"),
    { lists: "sitemaps", count: 2 },
  );
  assert.equal(sitemapSize("<!doctype html><title>Not found</title>"), null);
});

test("lists an index's sitemaps once each, without image locations", () => {
  const { window } = new JSDOM(
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc> https://example.com/a.xml </loc></sitemap><sitemap><loc><![CDATA[https://example.com/b.xml?x=1&y=2]]></loc></sitemap><sitemap><loc>https://example.com/a.xml</loc></sitemap><sitemap/></sitemapindex>`,
    { contentType: "application/xml" },
  );
  assert.deepEqual(indexedSitemaps(window.document.documentElement), [
    "https://example.com/a.xml",
    "https://example.com/b.xml?x=1&y=2",
  ]);
});

test("counts plain and gzipped files, and says why a file can't be counted", async (t) => {
  const answers: Record<string, () => Response> = {
    "https://example.com/plain.xml": () => new Response(urlset(2)),
    "https://example.com/packed.xml.gz": () => new Response(gzipSync(urlset(5))),
    "https://example.com/gone.xml": () => new Response("", { status: 404 }),
    "https://example.com/page.xml": () => new Response("<html></html>"),
  };
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    const answer = answers[url.href];
    if (!answer) {
      throw new TypeError("Failed to fetch");
    }
    return answer();
  });
  const count = (address: string) => countSitemap(address, page, signal);
  assert.deepEqual(await count("http://example.com/plain.xml"), {
    ok: true,
    lists: "pages",
    count: 2,
  });
  assert.deepEqual(await count("/packed.xml.gz"), { ok: true, lists: "pages", count: 5 });
  assert.deepEqual(await count("/gone.xml"), { ok: false, reason: "The site answered 404." });
  assert.deepEqual(await count("/page.xml"), { ok: false, reason: "The file isn't a sitemap." });
  assert.deepEqual(await count("https://cdn.example.net/a.xml"), {
    ok: false,
    reason: "The file is on cdn.example.net, which this page isn't allowed to read.",
  });
});

test("runs at most four requests at once and stops when it's turned off", async (t) => {
  let active = 0;
  let most = 0;
  t.mock.method(globalThis, "fetch", async () => {
    active += 1;
    most = Math.max(most, active);
    await new Promise((resolve) => setTimeout(resolve, 1));
    active -= 1;
    return new Response(urlset(1));
  });
  const addresses = Array.from({ length: 20 }, (_, index) => `/${index}.xml`);
  const controller = new AbortController();
  let counted = 0;
  await countSitemaps(addresses, page, controller.signal, () => {
    counted += 1;
    if (counted === 10) {
      controller.abort();
    }
  });
  assert.equal(most, 4);
  assert.equal(counted, 10);
});

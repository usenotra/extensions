import { parallelCounts, sitemapTimeoutMs } from "../constants/sitemap.ts";
import type { SitemapCount } from "../types/sitemap.ts";
import { sitemapSize } from "../utils/sitemap.ts";

// Many sites serve .xml.gz files as they are, without a header that makes the browser unpack them.
const readText = async (response: Response) => {
  const file = await response.blob();
  const start = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const gzipped = start[0] === 0x1f && start[1] === 0x8b;
  return gzipped
    ? new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).text()
    : file.text();
};

/** Fetches one sitemap and counts its pages. `page` is the index's own address. */
export const countSitemap = async (
  address: string,
  page: string,
  signal: AbortSignal,
): Promise<SitemapCount> => {
  const url = URL.parse(address, page);
  if (!url) {
    return { ok: false, reason: "The address isn't valid." };
  }
  const { host, protocol } = new URL(page);
  // An HTTPS page can't request http://, and old indexes often still list it for the same site.
  if (url.host === host && url.protocol === "http:") {
    url.protocol = protocol;
  }
  const timeout = AbortSignal.timeout(sitemapTimeoutMs);
  try {
    const response = await fetch(url, { signal: AbortSignal.any([signal, timeout]) });
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, reason: `The site answered ${response.status}.` };
    }
    const size = sitemapSize(await readText(response));
    return size ? { ok: true, ...size } : { ok: false, reason: "The file isn't a sitemap." };
  } catch {
    if (timeout.aborted) {
      return { ok: false, reason: "The site took too long to answer." };
    }
    return {
      ok: false,
      reason:
        url.host === host
          ? "The file couldn't be loaded."
          : `The file is on ${url.host}, which this page isn't allowed to read.`,
    };
  }
};

/** Counts the sitemaps a few at a time, in order, until `signal` stops it. */
export const countSitemaps = async (
  addresses: readonly string[],
  page: string,
  signal: AbortSignal,
  onCount: (address: string, count: SitemapCount) => void,
) => {
  const queue = addresses.values();
  const work = async () => {
    for (const address of queue) {
      const count = await countSitemap(address, page, signal);
      if (signal.aborted) {
        return;
      }
      onCount(address, count);
    }
  };
  await Promise.all(Array.from({ length: parallelCounts }, work));
};

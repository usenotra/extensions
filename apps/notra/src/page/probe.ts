import { probeConcurrency, requestTimeoutMs } from "../constants/limits.ts";
import type { ProbeOptions, ProbeRequest, ProbeResult } from "../types/page.ts";

const stripText = (html: string): string =>
  html
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const probe = async (
  { id, url }: ProbeRequest,
  limit: number,
  probeParam: string,
): Promise<ProbeResult> => {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(requestTimeoutMs),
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
        html += decoder.decode(value, { stream: true });
        // The verdict only needs the start of the page, so stop downloading once that's in.
        if (html.length >= limit) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    }
    const declared = Number(response.headers.get("content-length"));
    const finalUrl = new URL(response.url);
    finalUrl.searchParams.delete(probeParam);
    return {
      id,
      ok: true,
      status: response.status,
      url: finalUrl.href,
      redirected: response.redirected,
      bytes: declared > bytes ? declared : bytes,
      textLength: stripText(html).length,
      title: html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "",
      head: html.slice(0, 3000),
      mitigated: response.headers.get("cf-mitigated") ?? "",
      xRobotsTag: response.headers.get("x-robots-tag") ?? "",
      contentType: response.headers.get("content-type") ?? "",
      ms: Math.round(performance.now() - started),
    };
  } catch (error) {
    return { id, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

/**
 * Requests the page once per crawler. The extension's session rules swap the User-Agent of
 * each request, keyed by the probe parameter in its URL.
 */
export const probeCrawlers = async ({
  probes,
  limit,
  probeParam,
}: ProbeOptions): Promise<ProbeResult[]> => {
  const results: ProbeResult[] = [];
  const queue = [...probes];
  await Promise.all(
    Array.from({ length: probeConcurrency }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        results.push(await probe(next, limit, probeParam));
      }
    }),
  );
  return results;
};

import { requestTimeoutMs } from "../constants/limits.ts";
import type { FetchResult } from "../types/page.ts";

const readCapped = async (response: Response, limit: number) => {
  const reader = response.body?.getReader();
  if (!reader) {
    return { text: "", bytes: 0, truncated: false };
  }
  const chunks: Uint8Array[] = [];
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

// A redirect to another origin fails the page's CORS check and looks like a network error.
// A manual-redirect request tells the two apart without following the redirect.
const redirectsAway = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    return response.type === "opaqueredirect";
  } catch {
    return false;
  }
};

/** Fetches a same-origin URL the way a crawler would: no cookies, no cache, reading at most `limit` bytes. */
export const fetchCapped = async (url: string, limit: number): Promise<FetchResult> => {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      headers: { accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8" },
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    const body = await readCapped(response, limit);
    const headers: Record<string, string> = {};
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
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      url,
      redirectsAway: await redirectsAway(url),
    };
  }
};

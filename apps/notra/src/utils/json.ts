import type { FetchResult } from "../types/page.ts";

/** The parsed JSON body of a successful response, or null. */
export const jsonBody = (response: FetchResult): unknown => {
  if (!response.ok || response.status >= 400 || response.truncated) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(response.text);
    return value;
  } catch {
    return null;
  }
};

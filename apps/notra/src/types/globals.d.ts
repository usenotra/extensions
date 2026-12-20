import type { PageApi } from "./page.ts";

declare global {
  /** Firefox exposes the WebExtension API as `browser`; Chrome only as `chrome`. */
  var browser: typeof chrome | undefined;
  /** Set by the injected page script (page.js). */
  var __notraPage: PageApi | undefined;
}

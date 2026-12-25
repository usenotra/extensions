import type { PageApi } from "./page.ts";
import type { RobotsPageView } from "./robots-view.ts";

/** A tool from WebMCP's `document.modelContext.getTools()`. Fields are unknown until decoded. */
interface ModelContextTool {
  readonly name?: unknown;
  readonly title?: unknown;
  readonly description?: unknown;
  readonly inputSchema?: unknown;
  readonly annotations?: unknown;
}

/** WebMCP's consumer API, exposed in Chrome when WebMCP is turned on. */
interface ModelContext {
  getTools?(options?: { fromOrigins?: string[] }): Promise<Iterable<ModelContextTool>>;
}

declare global {
  /** Firefox exposes the WebExtension API as `browser`; Chrome only as `chrome`. */
  var browser: typeof chrome | undefined;
  /** Set by the injected page script (page.js). */
  var __notraPage: PageApi | undefined;
  /** Set by the robots.txt view (robots.js). */
  var __notraRobots: RobotsPageView | undefined;

  interface Document {
    readonly modelContext?: ModelContext;
  }
}

/** Query parameter that tags live-test requests so session rules can rewrite their headers. */
export const probeParam = "__notra_probe";
export const probeRuleBase = 1000;
export const probeTextLimit = 200_000;
export const probeConcurrency = 4;
/** Each request gives up on its own, so one stalled response doesn't sink the whole check. */
export const requestTimeoutMs = 15_000;
/** How long `document.modelContext.getTools()` gets before the tools count as unlisted. */
export const webmcpListTimeoutMs = 3000;

export const maxHtmlBytes = 5 * 1024 * 1024;
export const maxRobotsBytes = 500 * 1024;
export const maxMarkdownBytes = 1024 * 1024;
/** Enough of llms.txt to read its links, and of llms-full.txt to read its title. */
export const maxLlmsBytes = 64 * 1024;
/** Discovery files: an AI catalog, a Server Card, OAuth metadata. */
export const maxJsonBytes = 64 * 1024;
/** Server Cards fetched from an AI catalog. */
export const maxCatalogCards = 4;
/** llms.txt past this size is no longer a short index. */
export const llmsIndexWarnBytes = 50 * 1024;
export const renderedTextLimit = 400_000;

export const scanTimeout = "45 seconds";
export const liveTestTimeout = "90 seconds";

export const cacheKey = "notra.reports";
export const cacheVersion = 8;
export const maxCachedReports = 25;
export const cachedTextLimit = 200_000;
export const collapsedKey = "notra.collapsedCategories";

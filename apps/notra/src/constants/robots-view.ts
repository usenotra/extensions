/** Local storage: whether robots.txt files open in the Notra view. Off until someone turns it on. */
export const robotsViewKey = "notra.robotsView";
/** Local storage: set when the reader last picked Raw, so the next file opens that way. */
export const robotsRawKey = "notra.robotsRaw";
export const robotsScriptId = "notra-robots";

/** Origins to ask for, in the form `requestHostAccess` takes. Together they mean every website. */
export const allSites = ["https://*", "http://*"] as const;
export const robotsMatches = ["https://*/robots.txt*", "http://*/robots.txt*"] as const;

export const robotsScriptFile = "robots.js";
export const robotsStyleFile = "robots.css";

/** Fields that stand on their own, so they don't belong to the group above them. */
export const standaloneFields: ReadonlySet<string> = new Set(["sitemap", "schemamap", "host"]);

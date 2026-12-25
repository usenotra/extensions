/** Local storage: whether robots.txt files open in the Notra view. Off until someone turns it on. */
export const robotsViewKey = "notra.robotsView";
/** Local storage: set when the reader unticked "Explain bots", so the next file opens plain. */
export const robotsPlainKey = "notra.robotsPlain";
export const robotsScriptId = "notra-robots";

/** Origins to ask for, in the form `requestHostAccess` takes. Together they mean every website. */
export const allSites = ["https://*", "http://*"] as const;
export const robotsMatches = ["https://*/robots.txt*", "http://*/robots.txt*"] as const;

export const robotsScriptFile = "robots.js";
export const robotsStyleFile = "robots.css";

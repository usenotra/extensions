/** Sitemaps counted without asking. An index can list 50,000, so the rest wait for a click. */
export const autoCountLimit = 50;
export const parallelCounts = 4;
/** Sitemaps can be 50 MB, so they get longer than the other requests. */
export const sitemapTimeoutMs = 30_000;
/** The id of the hidden element Chrome's XML viewer moves the file's own elements to. */
export const chromeXmlSourceId = "webkit-xml-viewer-source-xml";

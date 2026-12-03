globalThis.GscUrl = (() => {
  const ORIGIN = "https://search.google.com";
  const PATH = /^(\/u\/\d+)?\/search-console(\/[^?#]*)?/;
  const REPORT_PATH = "/search-console/performance/search-analytics";

  const parse = (href) => {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    const match = url.origin === ORIGIN ? PATH.exec(url.pathname) : null;
    const resourceId = url.searchParams.get("resource_id");
    if (!match || !resourceId) {
      return null;
    }
    const rest = match[2] ?? "";
    const report = rest.startsWith("/performance/search-analytics/ai")
      ? "ai"
      : rest.startsWith("/performance/search-analytics")
        ? "search"
        : null;
    return { account: match[1] ?? "", resourceId, report, href: url.href };
  };

  const build = (context, dimension, filter) => {
    const sameReport = context.report === "search" && context.href;
    const url = sameReport
      ? new URL(context.href)
      : new URL(ORIGIN + context.account + REPORT_PATH);
    if (!sameReport) {
      url.searchParams.set("resource_id", context.resourceId);
    }
    url.searchParams.set(dimension, (filter.negate ? "_" : "~") + filter.expression);
    return url.href;
  };

  const propertyLabel = (resourceId) => resourceId.replace(/^sc-domain:/, "");

  const propertyHost = (resourceId) => {
    if (resourceId.startsWith("sc-domain:")) {
      return resourceId.slice("sc-domain:".length);
    }
    try {
      return new URL(resourceId).hostname;
    } catch {
      return null;
    }
  };

  const localFavicons =
    !globalThis.browser && typeof globalThis.chrome?.runtime?.getURL === "function";

  const faviconUrl = (resourceId) => {
    const host = propertyHost(resourceId);
    if (!host || !localFavicons) {
      return null;
    }
    const pageUrl = resourceId.startsWith("sc-domain:") ? `https://${host}/` : resourceId;
    return globalThis.chrome.runtime.getURL(
      `/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`,
    );
  };

  return { parse, build, propertyLabel, faviconUrl };
})();

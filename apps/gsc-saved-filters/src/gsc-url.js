globalThis.GscUrl = (() => {
  const ORIGIN = "https://search.google.com";
  const PATH = /^(\/u\/\d+)?\/search-console(\/[^?#]*)?/;
  const REPORT_PATHS = {
    search: "/search-console/performance/search-analytics",
    ai: "/search-console/performance/search-analytics/ai",
  };
  const REPORT_DIMENSIONS = {
    search: ["page", "query"],
    ai: ["page"],
  };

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

  const supports = (report, dimension) => REPORT_DIMENSIONS[report].includes(dimension);

  const build = (context, report, dimension, filter) => {
    const sameReport = context.report === report && context.href;
    const url = sameReport
      ? new URL(context.href)
      : new URL(ORIGIN + context.account + REPORT_PATHS[report]);
    if (!sameReport) {
      url.searchParams.set("resource_id", context.resourceId);
    }
    url.searchParams.set(dimension, (filter.negate ? "_" : "~") + filter.expression);
    return url.href;
  };

  const propertyLabel = (resourceId) => resourceId.replace(/^sc-domain:/, "");

  return { parse, build, supports, propertyLabel };
})();

(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const { crawlers, categories, probeParam, maxHtmlBytes, maxRobotsBytes } = globalThis.NOTRA;
  const { analyze, formatBytes, blockTags } = globalThis.NotraAnalyze;
  const { collectPage, probeCrawlers } = globalThis.NotraCollect;

  const main = document.getElementById("main");
  const siteBar = document.getElementById("site-bar");
  const tabsBar = document.getElementById("tabs");
  const status = document.getElementById("status");
  const rescanButton = document.getElementById("rescan");
  const copyButton = document.getElementById("copy-report");
  const probeRuleBase = 1000;

  const state = {
    tab: null,
    data: null,
    probes: null,
    report: null,
    view: "crawlers",
    expanded: new Set(),
    probing: false,
  };

  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) {
        continue;
      }
      if (key === "className") {
        node.className = value;
      } else if (key.startsWith("on")) {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === "html") {
        node.innerHTML = value;
      } else {
        node.setAttribute(key, value === true ? "" : value);
      }
    }
    node.append(
      ...children
        .flat()
        .filter((child) => child !== null && child !== undefined && child !== false),
    );
    return node;
  };

  const svg = (markup, className = "") => {
    const wrap = document.createElement("span");
    wrap.innerHTML = markup;
    const node = wrap.firstElementChild;
    if (className) {
      node.setAttribute("class", className);
    }
    return node;
  };

  const icons = {
    globe:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6Z"/></svg>',
  };

  const flash = (message) => {
    status.textContent = message;
    setTimeout(() => {
      if (status.textContent === message) {
        status.textContent = "";
      }
    }, 3000);
  };

  const showMessage = (text) => {
    siteBar.hidden = !state.tab?.url?.startsWith("http");
    tabsBar.hidden = true;
    main.replaceChildren(el("p", { className: "empty" }, text));
  };

  const renderSiteBar = () => {
    const url = new URL(state.tab.url);
    const favicon = state.tab.favIconUrl?.startsWith("http")
      ? el("img", { className: "site-favicon", src: state.tab.favIconUrl, alt: "" })
      : svg(icons.globe, "site-favicon");
    if (favicon.tagName === "IMG") {
      favicon.addEventListener(
        "error",
        () => favicon.replaceWith(svg(icons.globe, "site-favicon")),
        {
          once: true,
        },
      );
    }
    const path = url.pathname + url.search;
    siteBar.replaceChildren(
      favicon,
      el(
        "span",
        { className: "site-label", title: url.href },
        el("strong", {}, url.host),
        path === "/" ? "" : path,
      ),
    );
    siteBar.hidden = false;
  };

  const levelOrder = { block: 0, warn: 1, ok: 2 };

  const pill = (level, label) =>
    el("span", { className: `pill ${level === "ok" ? "" : level}` }, label);

  const statTile = (label, allowed, total, note) => {
    const ratio = total ? allowed / total : 0;
    const level = ratio === 1 ? "ok" : ratio >= 0.5 ? "warn" : "block";
    return el(
      "div",
      { className: "stat" },
      el("div", { className: "stat-label" }, label),
      el(
        "div",
        { className: "stat-value" },
        String(allowed),
        el("small", {}, ` / ${total} ${note}`),
      ),
      el(
        "div",
        { className: `meter ${level}` },
        el("span", { style: `width:${Math.round(ratio * 100)}%` }),
      ),
    );
  };

  const crawlerTable = (verdicts) => {
    const rows = [];
    for (const verdict of verdicts) {
      const { crawler } = verdict;
      const open = state.expanded.has(crawler.id);
      const row = el(
        "tr",
        {
          className: "crawler-row",
          tabindex: "0",
          "aria-expanded": String(open),
          onclick: () => toggle(crawler.id),
          onkeydown: (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              toggle(crawler.id);
            }
          },
        },
        el(
          "td",
          { className: "main" },
          el(
            "div",
            { className: "name" },
            el("span", { className: "name-text" }, crawler.name),
            crawler.tokenOnly ? el("span", { className: "tag" }, "token") : null,
          ),
          el("div", { className: "sub" }, crawler.operator),
        ),
        el("td", { className: "tools" }, pill(verdict.level, verdict.label)),
      );
      rows.push(row);
      if (open) {
        rows.push(
          el(
            "tr",
            { className: "details" },
            el(
              "td",
              { colspan: "2" },
              el(
                "ul",
                {},
                verdict.reasons.map((reason) => el("li", {}, reason)),
              ),
            ),
          ),
        );
      }
    }
    return el("table", {}, el("tbody", {}, rows));
  };

  const toggle = (id) => {
    if (state.expanded.has(id)) {
      state.expanded.delete(id);
    } else {
      state.expanded.add(id);
    }
    render();
  };

  const countOk = (list) => list.filter((v) => v.level !== "block").length;

  const renderCrawlers = () => {
    const { report } = state;
    const ai = report.summary.ai.filter((v) => !v.crawler.tokenOnly);
    const search = report.summary.search;
    const nodes = [
      el(
        "div",
        { className: "stats" },
        statTile("AI crawlers", countOk(ai), ai.length, "can reach"),
        statTile("Search engines", countOk(search), search.length, "can reach"),
      ),
    ];

    const { robots } = report.signals;
    if (!report.content.rawOk) {
      nodes.push(
        el(
          "p",
          { className: "callout block" },
          el("strong", {}, "This page doesn't load without your session. "),
          report.content.error
            ? `Fetching it failed: ${report.content.error}.`
            : `Without cookies the server answers ${report.content.status}, so crawlers can't read it.`,
        ),
      );
    } else if (robots.kind !== "ok") {
      nodes.push(
        el(
          "p",
          { className: `callout ${robots.disallowAll ? "block" : ""}` },
          el("strong", {}, `robots.txt: ${robots.label}. `),
          robots.detail,
        ),
      );
    }

    nodes.push(
      el(
        "div",
        { className: "probe" },
        el(
          "button",
          {
            type: "button",
            className: "block-button",
            id: "probe",
            disabled: state.probing,
            onclick: runProbe,
          },
          state.probing ? el("span", { className: "spinner" }) : svg(icons.bolt),
          state.probing
            ? "Requesting as each crawler…"
            : state.probes
              ? "Test again as crawlers"
              : "Test live as crawlers",
        ),
        el(
          "p",
          { className: "probe-note" },
          state.probes
            ? `Live results from ${new Date(state.probes.at).toLocaleTimeString()}. Requests came from your connection with each crawler's user agent, so firewalls that verify crawler IPs may answer differently.`
            : "Requests this page once with each crawler's user agent, from your connection, to catch firewalls and bot blocking that robots.txt doesn't show.",
        ),
      ),
    );

    for (const category of categories) {
      const list = report.verdicts
        .filter((v) => v.crawler.category === category.id)
        .sort((a, b) => levelOrder[a.level] - levelOrder[b.level]);
      const blocked = list.filter((v) => v.level === "block").length;
      nodes.push(
        el(
          "h2",
          {},
          category.label,
          el("span", { className: "section-note" }, blocked ? `${blocked} blocked` : "all allowed"),
        ),
        crawlerTable(list),
      );
    }
    return nodes;
  };

  const fact = (key, value, sub) =>
    el(
      "tr",
      {},
      el("td", { className: "key" }, key),
      el(
        "td",
        { className: "value" },
        value || el("span", { className: "sub" }, "None"),
        sub ? el("div", { className: "sub" }, sub) : null,
      ),
    );

  const renderContent = () => {
    const c = state.report.content;
    const nodes = [];
    if (!c.rawOk) {
      nodes.push(
        el(
          "p",
          { className: "callout block" },
          c.error
            ? `Couldn't fetch the raw HTML: ${c.error}`
            : `Without cookies the server answers ${c.status}.`,
        ),
      );
    }
    const pct = Math.round(c.coverage * 100);
    nodes.push(
      el(
        "div",
        { className: "stats" },
        el(
          "div",
          { className: "stat" },
          el("div", { className: "stat-label" }, "Words without JS"),
          el("div", { className: "stat-value" }, c.rawWords.toLocaleString()),
          el("div", { className: "sub" }, `${c.renderedWords.toLocaleString()} after JavaScript`),
        ),
        el(
          "div",
          { className: "stat" },
          el("div", { className: "stat-label" }, "Visible text in HTML"),
          el("div", { className: "stat-value" }, `${pct}%`),
          el(
            "div",
            { className: `meter ${pct >= 80 ? "ok" : pct >= 40 ? "warn" : "block"}` },
            el("span", { style: `width:${pct}%` }),
          ),
        ),
      ),
    );

    const nonRendering = crawlers.filter(
      (cr) => !cr.rendersJs && !cr.tokenOnly && cr.category !== "search",
    ).length;
    if (c.rawOk) {
      if (pct < 40) {
        nodes.push(
          el(
            "p",
            { className: "callout block" },
            el("strong", {}, "Most of this page needs JavaScript. "),
            `${nonRendering} of the AI crawlers here don't run it, so they only get the ${c.rawWords.toLocaleString()} words in the HTML.`,
          ),
        );
      } else if (pct < 80) {
        nodes.push(
          el(
            "p",
            { className: "callout" },
            el("strong", {}, "Some text only appears after JavaScript. "),
            "AI crawlers like GPTBot, ClaudeBot and PerplexityBot don't run it and miss that part.",
          ),
        );
      } else {
        nodes.push(
          el(
            "p",
            { className: "callout ok" },
            el("strong", {}, "The text is in the HTML. "),
            "Crawlers that don't run JavaScript read the same content you see.",
          ),
        );
      }
    }

    const titleDiff = c.renderedTitle && c.title !== c.renderedTitle.trim();
    const h1Diff = c.h1.join("|") !== c.renderedH1.join("|");
    nodes.push(
      el(
        "h2",
        {},
        "In the HTML",
        el("span", { className: "section-note" }, `${formatBytes(c.bytes)} · ${c.ms ?? "?"} ms`),
      ),
      el(
        "table",
        { className: "facts" },
        el(
          "tbody",
          {},
          fact(
            "Status",
            `${c.status ?? "failed"}${c.redirected ? ` → ${c.finalUrl}` : ""}`,
            c.truncated ? `Only the first ${formatBytes(maxHtmlBytes)} were read.` : "",
          ),
          fact(
            "Title",
            c.title,
            titleDiff
              ? el("span", { className: "diff" }, `After JavaScript: ${c.renderedTitle}`)
              : "",
          ),
          fact("Description", c.description),
          fact(
            "Canonical",
            c.canonical ? el("code", {}, c.canonical) : "",
            c.canonicalElsewhere ? el("span", { className: "diff" }, "Points to another URL") : "",
          ),
          fact(
            "H1",
            c.h1.length ? c.h1.slice(0, 3).join(" · ") : "",
            h1Diff
              ? el(
                  "span",
                  { className: "diff" },
                  `After JavaScript: ${c.renderedH1.slice(0, 3).join(" · ") || "none"}`,
                )
              : c.h1.length > 1
                ? `${c.h1.length} H1 tags`
                : "",
          ),
          fact(
            "Headings",
            `${c.headings}`,
            c.renderedHeadings !== c.headings ? `${c.renderedHeadings} after JavaScript` : "",
          ),
          fact(
            "Links",
            `${c.links} (${c.internalLinks} internal)`,
            c.renderedLinks !== c.links ? `${c.renderedLinks} after JavaScript` : "",
          ),
          fact(
            "Images",
            `${c.images}`,
            c.imagesMissingAlt ? `${c.imagesMissingAlt} without alt text` : "",
          ),
          fact(
            "Structured data",
            c.jsonLd.types.length ? c.jsonLd.types.join(", ") : "",
            c.jsonLd.invalid
              ? el(
                  "span",
                  { className: "diff" },
                  `${c.jsonLd.invalid} JSON-LD block(s) don't parse`,
                )
              : "",
          ),
          fact("Open Graph", c.openGraph ? "Yes" : "No"),
          fact("Language", c.lang),
        ),
      ),
    );

    const preview = c.text.slice(0, 6000);
    nodes.push(
      el(
        "h2",
        {},
        "What crawlers read",
        el("span", { className: "section-note" }, "No JavaScript"),
      ),
      el("pre", { className: "preview" }, preview || "No text in the HTML."),
      el(
        "div",
        { className: "row-actions" },
        el(
          "button",
          {
            type: "button",
            className: "link",
            onclick: async () => {
              await navigator.clipboard.writeText(c.text);
              flash("Copied the crawler's text.");
            },
          },
          "Copy text",
        ),
      ),
    );
    return nodes;
  };

  const renderSignals = () => {
    const s = state.report.signals;
    const yes = (present, label) => pill(present ? "ok" : "muted", label);
    const nodes = [
      el("h2", {}, "Site files"),
      el(
        "table",
        { className: "facts" },
        el(
          "tbody",
          {},
          fact(
            "robots.txt",
            pill(
              s.robots.kind === "ok" ? "ok" : s.robots.disallowAll ? "block" : "warn",
              s.robots.label,
            ),
            s.robots.kind === "ok"
              ? `${formatBytes(s.robots.bytes)}, ${s.robots.groups} group${s.robots.groups === 1 ? "" : "s"}${s.robots.unknown.length ? `, ${s.robots.unknown.length} unrecognised line${s.robots.unknown.length === 1 ? "" : "s"}` : ""}`
              : s.robots.detail,
          ),
          fact(
            "Content signals",
            s.robots.contentSignals.length
              ? el("code", {}, s.robots.contentSignals.join(" · "))
              : "",
            "Content-Signal lines in robots.txt say if content may be used for search, AI input or AI training.",
          ),
          fact("llms.txt", yes(s.llms.present, s.llms.label), s.llms.firstLine),
          fact("llms-full.txt", yes(s.llmsFull.present, s.llmsFull.label)),
          fact(
            "Sitemap",
            yes(s.sitemap.present || s.robots.sitemaps.length > 0, s.sitemap.label),
            s.robots.sitemaps.length
              ? s.robots.sitemaps.slice(0, 3).map((url) => el("div", {}, el("code", {}, url)))
              : "",
          ),
          s.robots.schemaMaps.length
            ? fact(
                "Schema map",
                s.robots.schemaMaps.map((url) => el("div", {}, el("code", {}, url))),
                "NLWeb schemamap line in robots.txt.",
              )
            : null,
          fact("TDM reservation", yes(s.tdmrep.present, s.tdmrep.label)),
          fact("Crawl-delay", s.robots.crawlDelays.join("; ")),
        ),
      ),
      el("h2", {}, "This page"),
      el(
        "table",
        { className: "facts" },
        el(
          "tbody",
          {},
          fact("X-Robots-Tag", s.xRobotsTag ? el("code", {}, s.xRobotsTag) : ""),
          fact(
            "Meta robots",
            s.metaRobots.length
              ? s.metaRobots.map((line) => el("div", {}, el("code", {}, line)))
              : "",
          ),
          fact(
            "data-nosnippet",
            state.report.content.dataNosnippet
              ? `${state.report.content.dataNosnippet} element(s)`
              : "",
          ),
          fact("Server", s.server),
        ),
      ),
    ];
    if (s.robots.text) {
      nodes.push(
        el(
          "h2",
          {},
          "robots.txt",
          el("span", { className: "section-note" }, formatBytes(s.robots.bytes)),
        ),
        el("pre", { className: "preview" }, s.robots.text.slice(0, 20000)),
        el(
          "div",
          { className: "row-actions" },
          el(
            "a",
            {
              className: "link",
              href: `${state.report.origin}/robots.txt`,
              target: "_blank",
              rel: "noopener",
            },
            "Open robots.txt",
          ),
        ),
      );
    }
    return nodes;
  };

  const render = () => {
    if (!state.report) {
      return;
    }
    tabsBar.hidden = false;
    for (const button of tabsBar.querySelectorAll("[role=tab]")) {
      const view = button.id.replace("tab-", "");
      button.setAttribute("aria-selected", String(view === state.view));
    }
    const blocked = state.report.verdicts.filter((v) => v.level === "block").length;
    const crawlersTab = document.getElementById("tab-crawlers");
    crawlersTab.replaceChildren(
      "Crawlers",
      blocked ? el("span", { className: "tab-count" }, String(blocked)) : "",
    );

    const scroll = document.body.scrollTop;
    const views = { crawlers: renderCrawlers, content: renderContent, signals: renderSignals };
    main.replaceChildren(
      el(
        "section",
        { id: `panel-${state.view}`, role: "tabpanel", "aria-labelledby": `tab-${state.view}` },
        views[state.view](),
      ),
    );
    document.body.scrollTop = scroll;
  };

  tabsBar.addEventListener("click", (event) => {
    const button = event.target.closest("[role=tab]");
    if (!button) {
      return;
    }
    state.view = button.id.replace("tab-", "");
    document.body.scrollTop = 0;
    render();
  });

  tabsBar.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    const tabs = [...tabsBar.querySelectorAll("[role=tab]")];
    const index = tabs.findIndex((tab) => tab.id === `tab-${state.view}`);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    state.view = next.id.replace("tab-", "");
    render();
    next.focus();
  });

  const inject = async (func, arg) => {
    const [result] = await api.scripting.executeScript({
      target: { tabId: state.tab.id },
      func,
      args: [arg],
    });
    if (result?.error) {
      throw new Error(result.error.message ?? String(result.error));
    }
    return result?.result;
  };

  const scan = async () => {
    rescanButton.disabled = true;
    copyButton.disabled = true;
    if (!state.report) {
      main.replaceChildren(el("p", { className: "empty" }, "Checking this page…"));
    }
    try {
      state.data = await inject(collectPage, { maxHtmlBytes, maxRobotsBytes, blockTags });
      state.report = analyze(state.data, state.probes);
      render();
      copyButton.disabled = false;
    } catch (error) {
      console.error(error);
      showMessage(
        /cannot be scripted|cannot access|extensions gallery|missing host permission/i.test(
          String(error?.message),
        )
          ? "The browser doesn't let extensions read this page."
          : `Couldn't check this page: ${error?.message ?? error}`,
      );
    } finally {
      rescanButton.disabled = false;
    }
  };

  const probeUrl = (id) => {
    const url = new URL(state.data.url);
    url.searchParams.set(probeParam, id);
    return url.href;
  };

  const runProbe = async () => {
    const origin = `${new URL(state.data.url).origin}/*`;
    // Rewriting the User-Agent header needs host access to the site. Ask for this site only;
    // the request has to be the first await so the click still counts as a user gesture.
    let granted = false;
    try {
      granted = await api.permissions.request({ origins: [origin] });
    } catch (error) {
      console.error(error);
    }
    if (!granted) {
      flash("Live tests need access to this site.");
      return;
    }

    state.probing = true;
    render();
    const probing = crawlers.filter((crawler) => crawler.ua);
    const ruleIds = probing.map((_, index) => probeRuleBase + index);
    try {
      const existing = await api.declarativeNetRequest.getSessionRules();
      await api.declarativeNetRequest.updateSessionRules({
        removeRuleIds: existing.map((rule) => rule.id),
        addRules: probing.map((crawler, index) => ({
          id: ruleIds[index],
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              { header: "user-agent", operation: "set", value: crawler.ua },
              {
                header: "accept",
                operation: "set",
                value: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              },
              { header: "sec-ch-ua", operation: "remove" },
              { header: "sec-ch-ua-mobile", operation: "remove" },
              { header: "sec-ch-ua-platform", operation: "remove" },
            ],
          },
          condition: {
            urlFilter: `${probeParam}=${crawler.id}|`,
            tabIds: [state.tab.id],
            resourceTypes: ["xmlhttprequest"],
          },
        })),
      });
      const results = await inject(probeCrawlers, {
        limit: 200000,
        probes: [
          { id: "baseline", url: probeUrl("baseline") },
          ...probing.map((crawler) => ({ id: crawler.id, url: probeUrl(crawler.id) })),
        ],
      });
      state.probes = { results, at: Date.now() };
      state.report = analyze(state.data, state.probes);
      const blocked = state.report.verdicts.filter(
        (v) => v.probe && v.level === "block" && v.robots.allowed,
      ).length;
      flash(
        blocked
          ? `${blocked} crawler${blocked === 1 ? " is" : "s are"} blocked by the server.`
          : "Live test done.",
      );
    } catch (error) {
      console.error(error);
      flash(`Live test failed: ${error?.message ?? error}`);
    } finally {
      await api.declarativeNetRequest
        .updateSessionRules({ removeRuleIds: ruleIds })
        .catch(() => {});
      state.probing = false;
      render();
    }
  };

  const reportText = () => {
    const { report } = state;
    const c = report.content;
    const lines = [
      `# Crawler access: ${report.url}`,
      "",
      `Checked ${new Date().toLocaleString()} with Notra.`,
      "",
    ];
    for (const category of categories) {
      lines.push(`## ${category.label}`);
      for (const v of report.verdicts.filter((item) => item.crawler.category === category.id)) {
        lines.push(`- ${v.crawler.name} (${v.crawler.operator}): ${v.label}`);
      }
      lines.push("");
    }
    lines.push(
      "## Content without JavaScript",
      `- Status: ${c.status ?? "failed"}`,
      `- Words: ${c.rawWords} in HTML, ${c.renderedWords} after JavaScript (${Math.round(c.coverage * 100)}% of visible text in HTML)`,
      `- Title: ${c.title || "none"}`,
      `- Canonical: ${c.canonical || "none"}`,
      `- H1: ${c.h1.join(" · ") || "none"}`,
      `- Structured data: ${c.jsonLd.types.join(", ") || "none"}`,
      "",
      "## Signals",
      `- robots.txt: ${report.signals.robots.label}`,
      `- llms.txt: ${report.signals.llms.label}`,
      `- Sitemap: ${report.signals.sitemap.label}`,
      `- Content signals: ${report.signals.robots.contentSignals.join(" · ") || "none"}`,
    );
    return lines.join("\n");
  };

  rescanButton.addEventListener("click", scan);
  copyButton.addEventListener("click", async () => {
    await navigator.clipboard.writeText(reportText());
    flash("Copied the report as Markdown.");
  });

  const init = async () => {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    state.tab = tab;
    if (!tab?.url || !/^https?:/.test(tab.url)) {
      showMessage("Open a website to see which crawlers can reach it.");
      return;
    }
    renderSiteBar();
    await scan();
  };

  init().catch((error) => {
    console.error(error);
    showMessage(`Couldn't start: ${error?.message ?? error}`);
  });
})();

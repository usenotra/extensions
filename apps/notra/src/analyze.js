// Turns what collect.js gathered into per-crawler verdicts, content metrics and site signals.
(() => {
  const { crawlers } = globalThis.NOTRA;
  const robotsTxt = globalThis.NotraRobots;

  const valueDirectives = new Set([
    "max-snippet",
    "max-image-preview",
    "max-video-preview",
    "unavailable_after",
  ]);

  const splitDirectives = (value) =>
    String(value)
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);

  // `X-Robots-Tag: googlebot: noindex, nofollow` scopes everything after the prefix to
  // that crawler until the next prefix. Returns { "*": [...], googlebot: [...] }.
  const parseXRobotsTag = (value) => {
    const scopes = {};
    let scope = "*";
    for (const part of splitDirectives(value ?? "")) {
      const match = part.match(/^([a-z0-9_-]+)\s*:\s*(.*)$/);
      let directive = part;
      if (match && !valueDirectives.has(match[1])) {
        scope = match[1];
        directive = match[2].trim();
      }
      if (directive) {
        (scopes[scope] ??= []).push(directive);
      }
    }
    return scopes;
  };

  // Meta tags: name="robots" applies to all, name="googlebot" (or any crawler token) to one.
  const parseMetaRobots = (metas) => {
    const scopes = {};
    for (const { name, content } of metas) {
      const key = name.trim().toLowerCase();
      const scope = key === "robots" ? "*" : key;
      if (scope === "*" || crawlers.some((crawler) => crawler.tokens.includes(scope))) {
        (scopes[scope] ??= []).push(...splitDirectives(content));
      }
    }
    return scopes;
  };

  const directivesFor = (scopes, tokens) => [
    ...(scopes["*"] ?? []),
    ...tokens.flatMap((token) => scopes[token] ?? []),
  ];

  const hasNoindex = (list) => list.includes("noindex") || list.includes("none");

  const segmenter =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "word" })
      : null;

  const words = (text) => {
    if (!segmenter) {
      return String(text).split(/\s+/).filter(Boolean);
    }
    const out = [];
    for (const { segment, isWordLike } of segmenter.segment(String(text))) {
      if (isWordLike) {
        out.push(segment);
      }
    }
    return out;
  };

  const blockTagList =
    "address article aside blockquote br dd details div dl dt figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table td th tr ul".split(
      " ",
    );
  const blockTags = new Set(blockTagList);

  // Text a non-rendering crawler can read from the HTML: everything but code and media.
  const extractText = (root) => {
    if (!root) {
      return "";
    }
    const clone = root.cloneNode(true);
    clone
      .querySelectorAll("script, style, template, svg, iframe, object, canvas, link, meta")
      .forEach((node) => node.remove());
    let out = "";
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) {
          out += child.nodeValue.replace(/\s+/g, " ");
        } else if (child.nodeType === 1) {
          const tag = child.localName;
          const block = blockTags.has(tag);
          if (block) {
            out += "\n";
          }
          walk(child);
          if (block) {
            out += "\n";
          }
        }
      }
    };
    walk(clone);
    return out
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  };

  const looksLikeHtml = (text) => /^\s*(<!doctype html|<html|<head|<body)/i.test(text);

  const jsonLdTypes = (doc) => {
    const types = new Set();
    const visit = (node) => {
      if (Array.isArray(node)) {
        node.forEach(visit);
      } else if (node && typeof node === "object") {
        const type = node["@type"];
        (Array.isArray(type) ? type : type ? [type] : []).forEach((t) => types.add(String(t)));
        if (node["@graph"]) {
          visit(node["@graph"]);
        }
      }
    };
    let invalid = 0;
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        visit(JSON.parse(script.textContent));
      } catch {
        invalid += 1;
      }
    }
    return { types: [...types], invalid };
  };

  const robotsState = (response) => {
    if (!response?.ok) {
      return {
        kind: "unreachable",
        label: "Unreachable",
        detail: "Crawlers treat an unreachable robots.txt as “disallow everything”.",
        disallowAll: true,
      };
    }
    const { status } = response;
    if (status === 429 || status >= 500) {
      return {
        kind: "error",
        label: `Server error ${status}`,
        detail: "Crawlers treat a failing robots.txt as “disallow everything” until it recovers.",
        disallowAll: true,
      };
    }
    if (status >= 400) {
      return {
        kind: "missing",
        label: `Not found (${status})`,
        detail: "Without a robots.txt, every crawler may crawl every URL.",
        allowAll: true,
      };
    }
    if (looksLikeHtml(response.text)) {
      return {
        kind: "html",
        label: "Returns an HTML page",
        detail: "/robots.txt serves HTML instead of plain text, so crawlers find no rules in it.",
        allowAll: true,
      };
    }
    return { kind: "ok", label: `Found (${status})` };
  };

  const isChallenge = (probe) =>
    probe.mitigated === "challenge" ||
    /<title>\s*(just a moment|attention required|access denied|verifying you are human|please wait)/i.test(
      probe.head ?? "",
    ) ||
    /cf-chl-|challenge-platform|_incapsula_|px-captcha|datadome/i.test(probe.head ?? "");

  const analyze = (data, probes = null) => {
    const parser = new DOMParser();
    const rawOk = data.raw.ok && data.raw.status < 400;
    const rawHtml = data.raw.ok ? data.raw.text : "";
    const doc = parser.parseFromString(rawHtml, "text/html");

    const robotsInfo = robotsState(data.robots);
    const robots = robotsInfo.kind === "ok" ? robotsTxt.parse(data.robots.text) : null;

    const rawMetas = [...doc.querySelectorAll("meta[name]")].map((meta) => ({
      name: meta.getAttribute("name"),
      content: meta.getAttribute("content") ?? "",
    }));
    const metaScopes = parseMetaRobots(rawMetas);
    const renderedMetaScopes = parseMetaRobots(data.rendered.metas);
    const headerScopes = parseXRobotsTag(data.raw.headers?.["x-robots-tag"]);

    const probeById = new Map((probes?.results ?? []).map((probe) => [probe.id, probe]));
    const baseline = probeById.get("baseline");

    const verdicts = crawlers.map((crawler) => {
      const robotsResult = robots
        ? robotsTxt.check(robots, crawler.tokens, data.url)
        : { allowed: !robotsInfo.disallowAll, agent: null, rule: null };
      const directives = [
        ...directivesFor(metaScopes, crawler.tokens),
        ...directivesFor(headerScopes, crawler.tokens),
      ];
      const renderedDirectives = directivesFor(renderedMetaScopes, crawler.tokens);
      const noindex = hasNoindex(directives);
      const jsNoindex = !noindex && crawler.rendersJs && hasNoindex(renderedDirectives);
      const noai = directives.includes("noai");
      const probe = probeById.get(crawler.id) ?? null;

      let level = "ok";
      let label = crawler.tokenOnly ? "Training allowed" : "Can crawl";
      const reasons = [];

      if (!robotsResult.allowed) {
        level = "block";
        label = crawler.tokenOnly ? "Opted out" : "Blocked by robots.txt";
      } else if (!crawler.tokenOnly && probe) {
        if (!probe.ok) {
          level = "block";
          label = "Request failed";
        } else if (isChallenge(probe)) {
          level = "block";
          label = "Gets a challenge page";
        } else if (probe.status >= 400) {
          level = "block";
          label = `Server returns ${probe.status}`;
        }
      }
      if (level === "ok" && !crawler.tokenOnly) {
        if (!rawOk) {
          level = "block";
          label = data.raw.ok ? `Page returns ${data.raw.status}` : "Page fetch failed";
        } else if (
          noindex &&
          crawler.category !== "ai-training" &&
          crawler.category !== "ai-agent"
        ) {
          level = "warn";
          label = "Crawlable, noindex";
        } else if (jsNoindex) {
          level = "warn";
          label = "noindex after JavaScript";
        } else if (noai && crawler.category === "ai-training") {
          level = "warn";
          label = "Crawlable, marked noai";
        } else if (
          probe?.ok &&
          baseline?.ok &&
          baseline.textLength > 200 &&
          probe.textLength < baseline.textLength * 0.5
        ) {
          level = "warn";
          label = "Gets less content";
        }
      }

      if (robotsResult.rule) {
        reasons.push(
          `robots.txt line ${robotsResult.rule.line}: ${robotsResult.rule.allow ? "Allow" : "Disallow"}: ${robotsResult.rule.path} (group “${robotsResult.agent}”)`,
        );
      } else if (robots) {
        reasons.push(
          robotsResult.agent
            ? `No rule matches this URL in the “${robotsResult.agent}” group.`
            : "robots.txt has no group for this crawler or for *.",
        );
      } else {
        reasons.push(robotsInfo.detail);
      }
      if (directives.length) {
        reasons.push(`Directives: ${[...new Set(directives)].join(", ")}`);
      }
      if (jsNoindex) {
        reasons.push("JavaScript adds a noindex meta tag after the page loads.");
      }
      if (probe?.ok) {
        reasons.push(
          `Live request: ${probe.status}, ${formatBytes(probe.bytes)}, ${probe.ms} ms${probe.redirected ? `, redirected to ${probe.url}` : ""}`,
        );
      } else if (probe) {
        reasons.push(`Live request failed: ${probe.error}`);
      }
      if (crawler.note) {
        reasons.push(crawler.note);
      }

      return { crawler, level, label, reasons, robots: robotsResult, probe };
    });

    const rawText = extractText(doc.body);
    const rawWords = words(rawText);
    const renderedWords = words(data.rendered.text);
    const vocabulary = (list) =>
      new Set(list.map((word) => word.toLowerCase()).filter((word) => word.length > 2));
    const renderedVocab = vocabulary(renderedWords);
    const rawVocab = vocabulary(rawWords);
    let shared = 0;
    renderedVocab.forEach((word) => {
      if (rawVocab.has(word)) {
        shared += 1;
      }
    });
    const coverage = renderedVocab.size ? shared / renderedVocab.size : rawVocab.size ? 1 : 0;

    const origin = data.origin;
    const anchors = [...doc.querySelectorAll("a[href]")];
    const internalLinks = anchors.filter((a) => {
      try {
        return new URL(a.getAttribute("href"), data.url).origin === origin;
      } catch {
        return false;
      }
    }).length;
    const images = [...doc.querySelectorAll("img")];
    const ld = jsonLdTypes(doc);
    const rawTitle = doc.querySelector("title")?.textContent.trim() ?? "";
    const canonicalHref = doc.querySelector('link[rel~="canonical"]')?.getAttribute("href") ?? "";
    let canonical = "";
    try {
      canonical = canonicalHref ? new URL(canonicalHref, data.url).href : "";
    } catch {
      canonical = canonicalHref;
    }

    const content = {
      rawOk,
      status: data.raw.status,
      error: data.raw.error,
      finalUrl: data.raw.url,
      redirected: data.raw.redirected,
      bytes: data.raw.bytes ?? 0,
      truncated: data.raw.truncated,
      ms: data.raw.ms,
      text: rawText,
      rawWords: rawWords.length,
      renderedWords: renderedWords.length,
      coverage,
      title: rawTitle,
      renderedTitle: data.rendered.title,
      description: doc.querySelector('meta[name="description" i]')?.getAttribute("content") ?? "",
      canonical,
      canonicalElsewhere: Boolean(canonical) && canonical.split("#")[0] !== data.url,
      renderedCanonical: data.rendered.canonical,
      lang: doc.documentElement.getAttribute("lang") ?? "",
      h1: [...doc.querySelectorAll("h1")].map((h) => h.textContent.trim()).filter(Boolean),
      renderedH1: data.rendered.h1,
      headings: doc.querySelectorAll("h1, h2, h3, h4, h5, h6").length,
      renderedHeadings: data.rendered.headings,
      links: anchors.length,
      internalLinks,
      renderedLinks: data.rendered.links,
      images: images.length,
      imagesMissingAlt: images.filter((img) => !img.hasAttribute("alt")).length,
      jsonLd: ld,
      openGraph: Boolean(doc.querySelector('meta[property^="og:"]')),
      noscript: doc.querySelectorAll("noscript").length,
      dataNosnippet: doc.querySelectorAll("[data-nosnippet]").length,
    };

    const plainFile = (response) => {
      if (!response?.ok) {
        return { present: false, label: "Not reachable" };
      }
      if (response.status >= 400) {
        return { present: false, label: `Not found (${response.status})` };
      }
      if (looksLikeHtml(response.text)) {
        return { present: false, label: "Serves an HTML page" };
      }
      const size = Number(response.headers?.["content-length"]) || response.bytes;
      return {
        present: true,
        label: `Found, ${formatBytes(size)}${response.truncated && !response.headers?.["content-length"] ? "+" : ""}`,
        firstLine:
          response.text
            .split("\n")
            .find((line) => line.trim())
            ?.trim() ?? "",
      };
    };

    const wildcardSignals = robots
      ? robots.groups.filter((group) => group.agents.includes("*")).flatMap((g) => g.contentSignals)
      : [];
    const allSignals = robots ? robots.groups.flatMap((g) => g.contentSignals) : [];
    const sitemapOk =
      data.sitemap?.ok &&
      data.sitemap.status < 400 &&
      /<(urlset|sitemapindex)\b/i.test(data.sitemap.text);

    const signals = {
      robots: {
        ...robotsInfo,
        bytes: data.robots.bytes ?? 0,
        groups: robots?.groups.length ?? 0,
        sitemaps: robots?.sitemaps ?? [],
        schemaMaps: robots?.schemaMaps ?? [],
        contentSignals: wildcardSignals.length ? wildcardSignals : allSignals,
        unknown: robots?.unknown ?? [],
        text: robotsInfo.kind === "ok" ? data.robots.text : "",
        crawlDelays: robots
          ? robots.groups
              .filter((g) => g.crawlDelay)
              .map((g) => `${g.agents.join(", ")}: ${g.crawlDelay}s`)
          : [],
      },
      llms: plainFile(data.llms),
      llmsFull: plainFile(data.llmsFull),
      sitemap: sitemapOk
        ? { present: true, label: "Found at /sitemap.xml" }
        : {
            present: false,
            label: robots?.sitemaps.length ? "Listed in robots.txt only" : "Not found",
          },
      tdmrep: (() => {
        const meta = rawMetas.find((m) => m.name.toLowerCase() === "tdm-reservation")?.content;
        const header = data.raw.headers?.["tdm-reservation"];
        const file =
          data.tdmrep?.ok && data.tdmrep.status < 400 && !looksLikeHtml(data.tdmrep.text);
        const reserved = [meta, header].some((value) => String(value).trim() === "1");
        if (reserved) {
          return { present: true, label: "Rights reserved (tdm-reservation: 1)" };
        }
        return file
          ? { present: true, label: "Policy at /.well-known/tdmrep.json" }
          : { present: false, label: "Not declared" };
      })(),
      xRobotsTag: data.raw.headers?.["x-robots-tag"] ?? "",
      metaRobots: rawMetas
        .filter((m) => m.name.toLowerCase() === "robots" || metaScopes[m.name.toLowerCase()])
        .map((m) => `${m.name}: ${m.content}`),
      server: data.raw.headers?.server ?? "",
    };

    const summary = {
      ai: verdicts.filter((v) => v.crawler.category !== "search"),
      search: verdicts.filter((v) => v.crawler.category === "search"),
    };

    return { url: data.url, origin, verdicts, content, signals, summary, probed: Boolean(probes) };
  };

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) {
      return "?";
    }
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
    }
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  globalThis.NotraAnalyze = {
    analyze,
    parseXRobotsTag,
    parseMetaRobots,
    extractText,
    words,
    formatBytes,
    isChallenge,
    blockTags: blockTagList,
  };
})();

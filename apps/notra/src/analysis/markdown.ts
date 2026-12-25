import { nextjsVaryField, nextjsVaryHint } from "../constants/markdown.ts";
import type { Level } from "../types/crawler.ts";
import type { FetchResult } from "../types/page.ts";
import type { MarkdownCheck, MarkdownInput, MarkdownReport } from "../types/report.ts";
import {
  comparable,
  frontmatterTitle,
  isHtmlDocument,
  isMarkdownType,
  linkTargets,
  markdownTitle,
  mediaType,
  sameTarget,
  toPagePath,
  varies,
} from "../utils/markdown.ts";

type Fetched = Extract<FetchResult, { ok: true }>;

const describe = (status: number, contentType: string | undefined) =>
  `${status} ${mediaType(contentType) || "no content-type"}`;

/** The response when it's a markdown document, else null. */
const asMarkdown = (response: FetchResult): Fetched | null =>
  response.ok &&
  response.status === 200 &&
  isMarkdownType(response.headers["content-type"]) &&
  !isHtmlDocument(response.text)
    ? response
    : null;

const check = (
  id: MarkdownCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): MarkdownCheck => ({ id, label, level, message });

/**
 * Agentside's markdown-for-agents checklist for one page (packages/agentside/src/check.ts in
 * github.com/usenotra/agentside). A site that serves no markdown at all gets warnings rather than
 * failures, and only the checks that still apply: it's optional, not broken.
 */
export const markdownReport = ({ data, pageHeading, agents }: MarkdownInput): MarkdownReport => {
  const { origin, raw, markdown, markdownAccept } = data;
  const path = new URL(data.url).pathname;
  const markdownPath = new URL(data.markdownUrl).pathname;

  const markdownBody = asMarkdown(markdown);
  const twin = markdownBody && comparable(markdownBody.text) !== "" ? markdownBody : null;
  const accepted = asMarkdown(markdownAccept);
  const tested = agents?.filter(({ probe }) => probe.ok) ?? [];
  const agentsWithMarkdown = tested.filter(
    ({ probe }) =>
      probe.ok &&
      probe.status === 200 &&
      isMarkdownType(probe.contentType) &&
      !isHtmlDocument(probe.head),
  );

  const html = raw.ok && raw.status === 200 ? raw : null;
  const linksToTwin =
    !!html &&
    (linkTargets(html.headers.link, "alternate").some((target) =>
      sameTarget(target, markdownPath, origin),
    ) ||
      [...html.text.matchAll(/<link\b[^>]*>/gi)].some(
        ([tag]) =>
          /\brel=["']?alternate\b/i.test(tag) &&
          /\btype=["']?text\/markdown\b/i.test(tag) &&
          sameTarget(/\bhref=["']?([^"'\s>]+)/i.exec(tag)?.[1] ?? "", markdownPath, origin),
      ));
  const negotiates = !!accepted || agentsWithMarkdown.length > 0;
  const served = !!twin || negotiates;
  // Broken markdown fails on a site that serves it; on one that doesn't, it's just missing.
  const missing: Level = served ? "block" : "warn";

  const checks: MarkdownCheck[] = [];

  if (!markdown.ok) {
    checks.push(
      check(
        "markdown",
        "Markdown version",
        missing,
        `Requesting ${markdownPath} failed: ${markdown.error}`,
      ),
    );
  } else if (!markdownBody) {
    const htmlBody = isHtmlDocument(markdown.text) ? " with an HTML document" : "";
    checks.push(
      check(
        "markdown",
        "Markdown version",
        missing,
        `${markdownPath} should return text/markdown but returns ${describe(markdown.status, markdown.headers["content-type"])}${htmlBody}`,
      ),
    );
  } else if (!twin) {
    checks.push(check("markdown", "Markdown version", "block", `${markdownPath} is empty`));
  } else {
    checks.push(check("markdown", "Markdown version", "ok", `${markdownPath} returns markdown`));
  }

  if (!markdownAccept.ok) {
    checks.push(
      check(
        "accept",
        "Accept: text/markdown",
        missing,
        `Requesting ${path} with Accept: text/markdown failed: ${markdownAccept.error}`,
      ),
    );
  } else if (!accepted) {
    checks.push(
      check(
        "accept",
        "Accept: text/markdown",
        missing,
        `Accept: text/markdown on ${path} should return markdown but returns ${describe(markdownAccept.status, markdownAccept.headers["content-type"])}`,
      ),
    );
  } else if (
    twin &&
    !twin.truncated &&
    !accepted.truncated &&
    comparable(accepted.text) !== comparable(twin.text)
  ) {
    checks.push(
      check(
        "accept",
        "Accept: text/markdown",
        "warn",
        `Accept: text/markdown on ${path} returns different markdown than ${markdownPath}`,
      ),
    );
  } else {
    checks.push(
      check(
        "accept",
        "Accept: text/markdown",
        "ok",
        `Accept: text/markdown on ${path} returns markdown`,
      ),
    );
  }

  if (!agents) {
    checks.push(
      check("agent", "AI crawlers", null, "Test live as crawlers to see what AI crawlers get."),
    );
  } else if (tested.length === 0) {
    checks.push(check("agent", "AI crawlers", null, "No AI crawler's live request went through."));
  } else if (agentsWithMarkdown.length === 0) {
    const [first] = tested;
    const got =
      first?.probe.ok === true
        ? describe(first.probe.status, first.probe.contentType)
        : "no response";
    checks.push(
      check(
        "agent",
        "AI crawlers",
        "warn",
        `AI crawlers get ${got} at ${path} instead of markdown`,
      ),
    );
  } else {
    const all = agentsWithMarkdown.length === tested.length;
    checks.push(
      check(
        "agent",
        "AI crawlers",
        "ok",
        all
          ? `All ${tested.length} AI crawlers get markdown at ${path}`
          : `${agentsWithMarkdown.length} of ${tested.length} AI crawlers get markdown at ${path}: ${agentsWithMarkdown.map(({ name }) => name).join(", ")}`,
      ),
    );
  }

  if (html && (served || linksToTwin)) {
    checks.push(
      linksToTwin
        ? check("alternate", "Alternate link", "ok", `The HTML links to ${markdownPath}`)
        : check(
            "alternate",
            "Alternate link",
            "warn",
            `The HTML has no Link rel="alternate" header or <link> tag pointing to ${markdownPath}`,
          ),
    );
  }

  if (twin) {
    const canonical = linkTargets(twin.headers.link, "canonical").some(
      (target) => sameTarget(target, path, origin) || sameTarget(target, toPagePath(path), origin),
    );
    checks.push(
      canonical
        ? check(
            "canonical",
            "Canonical link",
            "ok",
            `${markdownPath} points search engines at ${path}`,
          )
        : check(
            "canonical",
            "Canonical link",
            "warn",
            `${markdownPath} has no Link rel="canonical" header pointing to ${path}`,
          ),
    );
  }

  // Vary only matters when the same URL answers with markdown or HTML depending on the request.
  if (html && negotiates) {
    const vary = html.headers.vary;
    checks.push(
      !varies(vary, "Accept") && varies(vary, nextjsVaryField)
        ? {
            ...check(
              "vary",
              "Vary header",
              null,
              "The HTML is missing Vary: Accept because Next.js writes its own Vary header",
            ),
            status: "Info",
            hint: nextjsVaryHint,
          }
        : !varies(vary, "Accept")
          ? check(
              "vary",
              "Vary header",
              "block",
              `The HTML is missing Vary: Accept, so caches can serve markdown to browsers`,
            )
          : !varies(vary, "User-Agent")
            ? check(
                "vary",
                "Vary header",
                "warn",
                `The HTML is missing Vary: User-Agent, so caches can mix up agents and browsers`,
              )
            : check("vary", "Vary header", "ok", "The HTML varies on Accept and User-Agent"),
    );
  }

  if (html && twin) {
    const twinHeading = markdownTitle(twin.text) ?? frontmatterTitle(twin.text);
    checks.push(
      !pageHeading
        ? check("heading", "Heading", "warn", "The HTML has no <h1> or <title>")
        : !twinHeading
          ? check(
              "heading",
              "Heading",
              "warn",
              `${markdownPath} has no # heading or frontmatter title`,
            )
          : pageHeading !== twinHeading
            ? check(
                "heading",
                "Heading",
                "warn",
                `The HTML heading "${pageHeading}" differs from the markdown heading "${twinHeading}"`,
              )
            : check(
                "heading",
                "Heading",
                "ok",
                `The HTML and the markdown share the heading "${twinHeading}"`,
              ),
    );
  }

  const tokens = Number(twin?.headers["x-markdown-tokens"]);
  return {
    url: data.markdownUrl,
    served,
    tokens: Number.isFinite(tokens) && tokens > 0 ? tokens : null,
    checks,
  };
};

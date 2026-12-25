import { llmsIndexWarnBytes } from "../constants/limits.ts";
import type { Level } from "../types/crawler.ts";
import type { FetchResult, PageData } from "../types/page.ts";
import type { LlmsCheck, LlmsFileReport, LlmsReport } from "../types/report.ts";
import { formatBytes, formatTokens, plural } from "../utils/format.ts";
import { looksLikeHtml } from "../utils/html.ts";
import { estimateTokens, isMarkdownLink, listsPage, parseLlms } from "../utils/llms.ts";
import { mediaType } from "../utils/markdown.ts";

type Fetched = Extract<FetchResult, { ok: true }>;

const check = (
  id: LlmsCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): LlmsCheck => ({ id, label, level, message });

const textTypes = new Set(["text/plain", "text/markdown", "text/x-markdown"]);

/** The file when the site serves one, or the check that says why it doesn't. */
const fileCheck = (response: FetchResult, path: string): Fetched | LlmsCheck => {
  if (!response.ok) {
    return check(
      "file",
      "File",
      "warn",
      response.redirectsAway
        ? `${path} redirects to another site, which agents may not follow.`
        : `${path} couldn't be fetched (${response.error}).`,
    );
  }
  if (response.status >= 400) {
    return check(
      "file",
      "File",
      "warn",
      `The server has no file at ${path} and answers ${response.status}.`,
    );
  }
  if (looksLikeHtml(response.text)) {
    return check(
      "file",
      "File",
      "warn",
      `${path} returns an HTML page, often a catch-all page for missing files.`,
    );
  }
  return response;
};

const sizeOf = (file: Fetched) => {
  const declared = Number(file.headers["content-length"]);
  return { bytes: declared || file.bytes, known: Boolean(declared) || !file.truncated };
};

const foundMessage = (file: Fetched) => {
  const { bytes, known } = sizeOf(file);
  const more = known ? "" : "+";
  const moved = file.redirected
    ? ` and comes from a redirect to ${new URL(file.url).pathname}`
    : "";
  return `The file is ${formatBytes(bytes)}${more} or about ${formatTokens(estimateTokens(bytes))}${more} tokens${moved}.`;
};

const typeCheck = (file: Fetched) => {
  const type = mediaType(file.headers["content-type"]);
  return textTypes.has(type)
    ? check("type", "Content type", "ok", `The file is served as ${type}.`)
    : check(
        "type",
        "Content type",
        "warn",
        `The file is served ${type ? `as ${type}` : "without a content type"}, but agents need text/plain or text/markdown to read it as text.`,
      );
};

const indexReport = (data: PageData): LlmsReport["index"] => {
  const url = `${data.origin}/llms.txt`;
  const file = fileCheck(data.llms, "/llms.txt");
  if ("id" in file) {
    return { url, found: false, checks: [file], title: "", sections: [] };
  }
  const parsed = parseLlms(file.text);
  const links = parsed.sections.flatMap((section) => section.links);
  const markdownLinks = links.filter((link) => isMarkdownLink(link.url)).length;
  const isHome = new URL(data.url).pathname === "/";
  const listed = listsPage(
    links.map((link) => link.url),
    data.url,
  );
  const { bytes } = sizeOf(file);

  const checks: LlmsCheck[] = [
    check("file", "File", "ok", foundMessage(file)),
    typeCheck(file),
    parsed.title
      ? check("title", "Title", "ok", parsed.title)
      : check(
          "title",
          "Title",
          "block",
          "The file doesn't start with a # heading, where llmstxt.org asks for the site or project name.",
        ),
    parsed.summary
      ? check(
          "summary",
          "Summary",
          "ok",
          parsed.summary.length > 160 ? `${parsed.summary.slice(0, 157)}…` : parsed.summary,
        )
      : check(
          "summary",
          "Summary",
          "warn",
          "The title has no > blockquote after it, which agents use to learn what the site is about.",
        ),
    links.length === 0
      ? check(
          "links",
          "Links",
          "warn",
          "The file has no [title](url) links, so agents have no pages to go to next.",
        )
      : check(
          "links",
          "Links",
          parsed.invalidItems ? "warn" : "ok",
          [
            `The file has ${plural(links.length, "link")} in ${plural(parsed.sections.filter((section) => section.title).length, "section")}`,
            parsed.invalidItems
              ? `, but ${plural(parsed.invalidItems, "list item")} ${parsed.invalidItems === 1 ? "isn't a link" : "aren't links"} in [title](url) form`
              : "",
            ".",
          ].join(""),
        ),
  ];
  if (links.length) {
    checks.push(
      check(
        "markdown",
        "Markdown links",
        markdownLinks * 2 >= links.length ? "ok" : "warn",
        markdownLinks === links.length
          ? "Every link points to a markdown file."
          : `${markdownLinks} of ${links.length} links point to markdown files, and llmstxt.org suggests a .md version of each page.`,
      ),
    );
  }
  checks.push(
    isHome || listed
      ? check(
          "page",
          "This page",
          "ok",
          isHome && !listed
            ? "This is the home page llms.txt describes."
            : "llms.txt lists this page.",
        )
      : check(
          "page",
          "This page",
          "warn",
          "llms.txt doesn't list this page, so agents that start there won't find it.",
        ),
    file.truncated || bytes > llmsIndexWarnBytes
      ? check(
          "size",
          "Size",
          "warn",
          `The file is over ${formatBytes(llmsIndexWarnBytes)}, so keep llms.txt a short index and put the full text in llms-full.txt.`,
        )
      : check("size", "Size", "ok", "The file is short enough to read in one go."),
  );

  return {
    url,
    found: true,
    checks,
    title: parsed.title ?? "",
    sections: parsed.sections.map((section) => ({
      title: section.title,
      links: section.links.length,
    })),
  };
};

const fullReport = (data: PageData, indexFound: boolean): LlmsFileReport => {
  const url = `${data.origin}/llms-full.txt`;
  const file = fileCheck(data.llmsFull, "/llms-full.txt");
  if ("id" in file) {
    // Optional: worth a note next to an llms.txt, not a warning on its own.
    return { url, found: false, checks: [{ ...file, level: indexFound ? "warn" : null }] };
  }
  const { title } = parseLlms(file.text);
  return {
    url,
    found: true,
    checks: [
      check("file", "File", "ok", foundMessage(file)),
      typeCheck(file),
      title
        ? check("title", "Title", "ok", title)
        : check(
            "title",
            "Title",
            "warn",
            "The file doesn't start with a # heading that names the site or project.",
          ),
    ],
  };
};

/** llms.txt and llms-full.txt as llmstxt.org describes them, and whether llms.txt lists this page. */
export const llmsReport = (data: PageData): LlmsReport => {
  const index = indexReport(data);
  return { index, full: fullReport(data, index.found) };
};

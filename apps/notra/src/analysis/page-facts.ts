import {
  articlePathPattern,
  articleTypePattern,
  dateMetaNames,
  genericLinkPattern,
} from "../constants/checks.ts";
import type { PageFacts } from "../types/checks.ts";
import { navPaths, nodeTypes, parseJsonLd } from "../utils/html.ts";
import { extractText } from "../utils/text.ts";

const collapse = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** The name an agent reads for a link or button: its ARIA label, title, text or image alt. */
const accessibleName = (element: Element) =>
  collapse(
    [
      element.getAttribute("aria-label"),
      element.getAttribute("aria-labelledby") ? "labelled" : "",
      element.getAttribute("title"),
      element.textContent,
      element.querySelector("img[alt]")?.getAttribute("alt"),
    ]
      .filter(Boolean)
      .join(" "),
  );

const skippedInputTypes: ReadonlySet<string> = new Set([
  "hidden",
  "submit",
  "button",
  "reset",
  "image",
]);

const hasLabel = (input: Element, labelled: ReadonlySet<string>) =>
  Boolean(
    input.getAttribute("aria-label") ||
    input.getAttribute("aria-labelledby") ||
    input.getAttribute("title") ||
    input.getAttribute("placeholder") ||
    (input.id && labelled.has(input.id)) ||
    input.closest("label"),
  );

/** Reads what the Agent Ready checks need from the raw HTML. */
export const pageFacts = (doc: Document, url: string, origin: string): PageFacts => {
  const meta: Record<string, string> = {};
  for (const tag of doc.querySelectorAll("meta")) {
    const key = (tag.getAttribute("property") ?? tag.getAttribute("name") ?? "").toLowerCase();
    const content = tag.getAttribute("content")?.trim();
    if (key && content && !(key in meta)) {
      meta[key] = content;
    }
  }

  const anchors = [...doc.querySelectorAll("a[href]")];
  const labels = anchors.map(accessibleName).filter(Boolean);
  const controls = [...doc.querySelectorAll("a[href], button, [role=button]")];
  const javascriptLinks = anchors.filter((anchor) =>
    (anchor.getAttribute("href") ?? "").trim().toLowerCase().startsWith("javascript:"),
  ).length;
  const labelled = new Set(
    [...doc.querySelectorAll("label[for]")].map((label) => label.getAttribute("for") ?? ""),
  );
  const inputs = [...doc.querySelectorAll("input, select, textarea")].filter(
    (input) => !skippedInputTypes.has((input.getAttribute("type") ?? "").toLowerCase()),
  );
  const images = [...doc.querySelectorAll("img")];
  const internal = new Set(
    anchors.flatMap((anchor) => {
      try {
        const link = new URL(anchor.getAttribute("href") ?? "", url);
        return link.origin === origin ? [link.pathname.replace(/\/$/, "") || "/"] : [];
      } catch {
        return [];
      }
    }),
  );

  const jsonLd = parseJsonLd(doc);
  const types = jsonLd.nodes.flatMap(nodeTypes).join(" ");
  const h1 = [...doc.querySelectorAll("h1")].map((heading) => collapse(heading.textContent));

  return {
    title: collapse(doc.querySelector("title")?.textContent),
    h1,
    headingLevels: [...doc.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((heading) =>
      Number(heading.tagName.slice(1)),
    ),
    hasMain: Boolean(doc.querySelector("main, [role=main]")),
    hasNav: Boolean(doc.querySelector("nav, [role=navigation]")),
    textLength: doc.body ? extractText(doc.body).length : 0,
    navLinks: navPaths(doc, url),
    internalPaths: [...internal],
    labelledLinks: labels.length,
    genericLinks: labels.filter((label) =>
      genericLinkPattern.test(label.replace(/[^\p{L}\p{N} ]/gu, "").trim()),
    ),
    controls: controls.length,
    unnamedControls:
      controls.filter((control) => !accessibleName(control)).length + javascriptLinks,
    inputs: inputs.length,
    unlabeledInputs: inputs.filter((input) => !hasLabel(input, labelled)).length,
    images: images.length,
    imagesMissingAlt: images.filter((image) => !image.hasAttribute("alt")).length,
    articleLike:
      articleTypePattern.test(types) ||
      meta["og:type"] === "article" ||
      articlePathPattern.test(new URL(url).pathname),
    hasDate:
      jsonLd.nodes.some((node) => node.datePublished || node.dateModified || node.dateCreated) ||
      Boolean(doc.querySelector("time[datetime]")) ||
      dateMetaNames.some((name) => Boolean(meta[name])),
    jsonLdBlocks: jsonLd.blocks,
    jsonLdErrors: jsonLd.invalid,
    jsonLd: jsonLd.nodes,
    meta,
  };
};

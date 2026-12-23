// Finds a page's main content and writes it as markdown for the content grader. The popup runs it
// on the raw HTML, which is what gets graded, and the page script on the rendered page, to compare.
// Navigation, footers, cookie banners, sidebars and hidden elements are left out.

import {
  boilerplatePattern,
  boilerplateRoles,
  bylinePattern,
  maxBylineChars,
  extractBlockTags,
  extractSkippedTags,
  maxGradeChars,
  minExtractChars,
} from "../constants/grade.ts";
import type { ExtractRoot, ExtractedContent } from "../types/grade.ts";

const headingLevels: Readonly<Record<string, number>> = {
  H1: 1,
  H2: 2,
  H3: 3,
  H4: 4,
  H5: 5,
  H6: 6,
};

const inlineHiddenPattern = /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i;

// React streams late content into <div hidden id="S:0"> and moves it into place with JavaScript.
// A crawler that only reads the HTML still finds the text there.
const isStreamed = (element: Element) => element.id.startsWith("S:");

const isHidden = (element: Element) => element.hasAttribute("hidden") && !isStreamed(element);

/** The rendered page knows what's visible; HTML that was only parsed has just its own markup. */
const isVisible = (element: Element) => {
  if (!element.ownerDocument.defaultView) {
    return !isHidden(element) && !inlineHiddenPattern.test(element.getAttribute("style") ?? "");
  }
  return typeof element.checkVisibility === "function"
    ? element.checkVisibility({ visibilityProperty: true })
    : getComputedStyle(element).display !== "none";
};

const squashedLength = (element: Element) => (element.textContent ?? "").replace(/\s+/g, "").length;

/** Characters of text, without the scripts and styles that `textContent` includes. */
const textLength = (element: Element) =>
  [...element.querySelectorAll("script, style, noscript")].reduce(
    (length, code) => length - squashedLength(code),
    squashedLength(element),
  );

/** A link around headings or paragraphs points at another page, like a related post's card. */
const isCard = (element: Element) =>
  element.tagName === "A" && element.querySelector("h2, h3, h4, h5, h6, p, div") !== null;

/** Text length without the cards, which can outweigh a short post. */
const ownLength = (element: Element) =>
  [...element.querySelectorAll("a")]
    .filter(isCard)
    .reduce((length, card) => length - textLength(card), textLength(element));

/** Page chrome and hidden elements, which the extraction skips with everything inside them. */
const isSkipped = (element: Element): boolean => {
  // Tooltip words in a sentence and accordion headings are buttons too, and they're content.
  const proseButton =
    element.tagName === "BUTTON" && element.parentElement?.matches("p, li, h2, h3, h4, h5, h6");
  if (extractSkippedTags.has(element.tagName) && !proseButton) {
    return true;
  }
  if (isHidden(element) || element.getAttribute("aria-hidden") === "true") {
    return true;
  }
  const role = element.getAttribute("role");
  if (role && boilerplateRoles.has(role)) {
    return true;
  }
  if (isCard(element)) {
    return true;
  }
  // A header is chrome unless it holds the title, as an article's own header does.
  if (element.tagName === "HEADER" && !element.querySelector("h1")) {
    return true;
  }
  const names = `${element.id} ${element.getAttribute("class") ?? ""} ${element.getAttribute("aria-label") ?? ""}`;
  if (boilerplatePattern.test(names) && !element.querySelector("h1")) {
    return true;
  }
  // Bylines and dates: a short block named like one, or a short block around a <time>.
  if (
    !element.querySelector("h1, h2, h3") &&
    (bylinePattern.test(names) || element.querySelector("time")) &&
    textLength(element) < maxBylineChars
  ) {
    return true;
  }
  return !isVisible(element);
};

const describe = (element: Element) => {
  const tag = element.tagName.toLowerCase();
  if (element.id) {
    return `${tag}#${element.id}`;
  }
  // Utility classes like Tailwind's say nothing about the element, so only a plain name is shown.
  const named = (element.getAttribute("class") ?? "")
    .trim()
    .split(/\s+/)
    .find((name) => /^[a-z][a-z0-9_-]*$/i.test(name) && name.length > 3);
  return named ? `${tag}.${named}` : tag;
};

/**
 * The element with the most paragraph text, readability-style: each paragraph counts in full for
 * its parent and half for its grandparent, so a post body beats the page that wraps it.
 */
const densest = (scope: Element): Element | null => {
  const scores = new Map<Element, number>();
  for (const paragraph of scope.querySelectorAll("p, pre, li, td")) {
    const length = (paragraph.textContent ?? "").trim().length;
    if (length < 25 || paragraph.closest("nav, footer, aside, header, form, noscript, a")) {
      continue;
    }
    const parent = paragraph.parentElement;
    const grandparent = parent?.parentElement;
    if (parent) {
      scores.set(parent, (scores.get(parent) ?? 0) + length);
    }
    if (grandparent) {
      scores.set(grandparent, (scores.get(grandparent) ?? 0) + length / 2);
    }
  }
  let best: Element | null = null;
  let bestScore = 0;
  for (const [element, score] of scores) {
    if (score > bestScore) {
      best = element;
      bestScore = score;
    }
  }
  return best;
};

/**
 * The block inside `element` that holds nearly all of its text, such as a post body inside a
 * <main> that also lists related posts; else `element` itself.
 */
const narrow = (element: Element): Element => {
  const dense = densest(element);
  const container = dense && element.contains(dense) ? dense : null;
  return container && container !== element && ownLength(container) >= ownLength(element) * 0.7
    ? container
    : element;
};

/** Where the main content is: the largest article, else <main>, else the densest block. */
const findRoot = (doc: Document): { root: ExtractRoot; element: Element } => {
  const pageText = textLength(doc.body);
  const articles = [...doc.querySelectorAll("article")]
    .filter(isVisible)
    .sort((left, right) => textLength(right) - textLength(left));
  const article = articles[0];
  // On a blog index every post card is an article; only one that holds most of the page counts.
  if (
    article &&
    textLength(article) >= minExtractChars &&
    (articles.length === 1 || textLength(article) >= pageText * 0.4)
  ) {
    return { root: "article", element: narrow(article) };
  }
  const main = doc.querySelector("main, [role=main]");
  if (main && isVisible(main) && textLength(main) >= minExtractChars) {
    return { root: "main", element: narrow(main) };
  }
  const dense = densest(doc.body);
  if (dense && textLength(dense) >= minExtractChars) {
    return { root: "densest", element: dense };
  }
  return { root: "body", element: doc.body };
};

const absoluteHttp = (href: string, base: string): string | null => {
  try {
    const url = new URL(href, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Inline text with links kept as markdown links; nested lists are left to the caller. */
const inline = (node: Node, base: string, links: boolean): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (!(node instanceof Element) || isSkipped(node)) {
    return "";
  }
  if (node.tagName === "UL" || node.tagName === "OL") {
    return "";
  }
  if (node.tagName === "BR") {
    return " ";
  }
  const text = [...node.childNodes].map((child) => inline(child, base, links)).join("");
  const spaced = extractBlockTags.has(node.tagName) || node.tagName in headingLevels;
  if (links && node.tagName === "A") {
    const label = squash(text);
    const href = absoluteHttp(node.getAttribute("href") ?? "", base);
    return label && href ? `[${label}](${href})` : text;
  }
  if (node.tagName === "CODE" && node.parentElement?.tagName !== "PRE") {
    return `\`${text}\``;
  }
  return spaced ? ` ${text} ` : text;
};

const tableRows = (table: HTMLTableElement, base: string): string[] => {
  const rows = [...table.rows]
    .filter((row) => !isSkipped(row))
    .map((row) =>
      [...row.cells].map((cell) => squash(inline(cell, base, true)).replace(/\|/g, "\\|")),
    )
    .filter((cells) => cells.some(Boolean));
  if (!rows.length) {
    return [];
  }
  const width = Math.max(...rows.map((cells) => cells.length));
  const line = (cells: readonly string[]) =>
    `| ${[...cells, ...Array.from({ length: width - cells.length }, () => "")].join(" | ")} |`;
  return [
    line(rows[0] ?? []),
    line(Array.from({ length: width }, () => "---")),
    ...rows.slice(1).map(line),
  ];
};

/** The content under `root` as markdown blocks: headings, paragraphs, lists, tables and code. */
const toMarkdown = (root: Element, base: string): string => {
  const blocks: string[] = [];
  let paragraph = "";
  const flush = () => {
    const text = squash(paragraph);
    if (text) {
      blocks.push(text);
    }
    paragraph = "";
  };
  const list = (element: Element, depth: number) => {
    let index = 1;
    for (const item of element.children) {
      if (item.tagName !== "LI" || isSkipped(item)) {
        continue;
      }
      const marker = element.tagName === "OL" ? `${index}.` : "-";
      index += 1;
      const text = squash(inline(item, base, true));
      if (text) {
        blocks.push(`${"  ".repeat(depth)}${marker} ${text}`);
      }
      for (const nested of item.querySelectorAll(
        ":scope > ul, :scope > ol, :scope > * > ul, :scope > * > ol",
      )) {
        list(nested, depth + 1);
      }
    }
  };
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      paragraph += node.textContent ?? "";
      return;
    }
    if (!(node instanceof Element) || isSkipped(node)) {
      return;
    }
    const level = headingLevels[node.tagName];
    if (level) {
      flush();
      const text = squash(inline(node, base, false));
      if (text) {
        blocks.push(`${"#".repeat(level)} ${text}`);
      }
      return;
    }
    if (node.tagName === "UL" || node.tagName === "OL") {
      flush();
      list(node, 0);
      return;
    }
    if (node instanceof HTMLTableElement) {
      flush();
      const rows = tableRows(node, base);
      if (rows.length) {
        blocks.push(rows.join("\n"));
      }
      return;
    }
    if (node.tagName === "PRE") {
      flush();
      const code = (node.textContent ?? "").replace(/\n+$/, "");
      if (code.trim()) {
        blocks.push(`\`\`\`\n${code}\n\`\`\``);
      }
      return;
    }
    if (node.tagName === "A") {
      paragraph += inline(node, base, true);
      return;
    }
    if (node.tagName === "BR") {
      paragraph += " ";
      return;
    }
    if (node.tagName === "CODE") {
      paragraph += inline(node, base, true);
      return;
    }
    const block = extractBlockTags.has(node.tagName);
    if (block) {
      flush();
    }
    for (const child of node.childNodes) {
      walk(child);
    }
    if (block) {
      flush();
    }
  };
  walk(root);
  flush();
  // List items are joined line by line so each list stays one block, as markdown writes it.
  const isItem = (block: string) => /^\s*(?:-|\d+\.) /.test(block);
  return blocks
    .map((block, index) =>
      index === 0
        ? block
        : `${isItem(block) && isItem(blocks[index - 1] ?? "") ? "\n" : "\n\n"}${block}`,
    )
    .join("")
    .slice(0, maxGradeChars);
};

/** The main content of a document, rendered in a tab or only parsed. */
export const extractContent = (doc: Document, base: string): ExtractedContent => {
  const { root, element } = findRoot(doc);
  const title =
    squash(element.querySelector("h1")?.textContent ?? "") ||
    squash(doc.querySelector("h1")?.textContent ?? "") ||
    doc.title;
  const text = toMarkdown(element, base);
  // A short label above the title, such as the docs section, isn't the page's opening.
  const start = text.search(/^# /m);
  const body = start > 0 && start < maxBylineChars ? text.slice(start) : text;
  // Docs and blog templates often put the title above the article; the grade reads from it.
  const markdown = element.querySelector("h1") || !title ? body : `# ${title}\n\n${body}`.trim();
  return { markdown, title, root, element: describe(element) };
};

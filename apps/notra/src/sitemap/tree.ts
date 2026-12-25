import { el } from "../popup/dom.ts";

const tag = (text: string) => el("span", { className: "html-tag" }, text);
const line = (...parts: (Node | string)[]) => el("div", { className: "line" }, ...parts);

/** The elements as the indented tree Chrome's XML viewer shows, with the same class names. */
const branch = (element: Element): HTMLElement[] => {
  const attributes = [...element.attributes].map(({ name, value }) => ` ${name}="${value}"`);
  const start = `<${element.nodeName}${attributes.join("")}`;
  const end = `</${element.nodeName}>`;
  const text = element.textContent?.trim() ?? "";
  if (!element.childElementCount) {
    return text
      ? [line(tag(`${start}>`), el("span", {}, text), tag(end))]
      : [line(tag(`${start}/>`))];
  }
  return [
    line(tag(`${start}>`)),
    el("div", { className: "opened" }, [...element.children].flatMap(branch)),
    line(tag(end)),
  ];
};

/**
 * Puts the file on the page as a plain tree and returns the new body. It's for pages where the
 * file's own elements are still the document: Firefox hides its tree from extensions, and Chrome has
 * none for a file with a stylesheet or xhtml:link elements.
 */
export const showTree = (root: Element): HTMLElement => {
  const body = el("body", {}, el("div", { className: "pretty-print" }, branch(root)));
  for (const node of [...document.childNodes]) {
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
      node.remove();
    }
  }
  root.replaceWith(
    el("html", { className: "notra-tree" }, el("head", {}, el("title", {}, location.href)), body),
  );
  return body;
};

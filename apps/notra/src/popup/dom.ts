type Child = Node | string | null | undefined | false | readonly Child[];
type Props = Record<string, string | boolean | null | undefined | ((event: never) => void)>;

// An XML document, such as a sitemap, would create elements that aren't HTML.
const htmlDocument = /^(?:text|application)\/xml$|^application\/(?!xhtml).+\+xml$/.test(
  globalThis.document?.contentType,
)
  ? document.implementation.createHTMLDocument("")
  : null;

/** Creates an element. `on*` props become listeners, false/null/undefined props are skipped. */
export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const node = (htmlDocument ?? document).createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) {
      continue;
    }
    if (typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    } else if (key === "className") {
      node.className = String(value);
    } else {
      node.setAttribute(key, value === true ? "" : value);
    }
  }
  const flat = (children as Child[]).flat(Infinity as 1) as Child[];
  node.append(
    ...(flat.filter((child) => child !== null && child !== undefined && child !== false) as (
      | Node
      | string
    )[]),
  );
  return node;
};

/** Parses one of our own inline SVG icons. They're all decorative, so screen readers skip them. */
export const svg = (markup: string, className = ""): Element => {
  // Not innerHTML, which Mozilla's add-on validator warns about.
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  const node = document.importNode(parsed.body.firstElementChild!, true);
  node.setAttribute("aria-hidden", "true");
  node.setAttribute("focusable", "false");
  if (className) {
    node.setAttribute("class", className);
  }
  return node;
};

/** Screen reader text for links that open in a new tab. */
export const newTabHint = () =>
  el("span", { className: "visually-hidden" }, " (opens in a new tab)");

/**
 * Text with Markdown code spans rendered as inline code, as verdict reasons write robots.txt
 * lines. Like Markdown, a span closes only at a backtick run as long as the one that opened it,
 * and a run with no partner stays plain text.
 */
export const withCode = (text: string): (string | HTMLElement)[] => {
  const out: (string | HTMLElement)[] = [];
  const opener = /`+/g;
  let plainFrom = 0;
  for (let open = opener.exec(text); open; open = opener.exec(text)) {
    const fence = open[0];
    const closer = new RegExp(`(?<!\`)${fence}(?!\`)`, "g");
    closer.lastIndex = open.index + fence.length;
    const close = closer.exec(text);
    if (!close) {
      continue;
    }
    let code = text.slice(open.index + fence.length, close.index);
    if (code.length > 2 && code.startsWith(" ") && code.endsWith(" ") && code.trim()) {
      code = code.slice(1, -1);
    }
    out.push(text.slice(plainFrom, open.index), el("code", {}, code));
    plainFrom = close.index + fence.length;
    opener.lastIndex = plainFrom;
  }
  out.push(text.slice(plainFrom));
  return out.filter((part) => part !== "");
};

export type { Child };

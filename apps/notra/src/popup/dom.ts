type Child = Node | string | null | undefined | false | readonly Child[];
type Props = Record<string, string | boolean | null | undefined | ((event: never) => void)>;

/** Creates an element. `on*` props become listeners, false/null/undefined props are skipped. */
export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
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
  const wrap = document.createElement("span");
  wrap.innerHTML = markup;
  const node = wrap.firstElementChild!;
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

/** Text with `backtick` spans rendered as inline code, as verdict reasons write robots.txt lines. */
export const withCode = (text: string): (string | HTMLElement)[] =>
  text.split("`").map((part, index) => (index % 2 ? el("code", {}, part) : part));

export type { Child };

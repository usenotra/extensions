import type { Level } from "../../types/crawler.ts";
import type { Check, Verdict } from "../../types/report.ts";
import { icons } from "../../constants/icons.ts";
import { el, newTabHint, svg, type Child } from "../dom.ts";

export const levelOrder: Record<Level, number> = { block: 0, warn: 1, ok: 2 };

/** Status badge: crawler verdicts, file states and group counts all use it. */
export const pill = (level: Level | "muted", label: string, title?: string, size?: "count") =>
  el(
    "span",
    { className: ["pill", level === "ok" ? "" : level, size].filter(Boolean).join(" "), title },
    label,
  );

/** A framed card: a muted frame with a 2px rim around a lifted body (a table or a block). */
export const frame = (body: HTMLElement) => {
  if (body.tagName !== "TABLE") {
    body.classList.add("frame-body");
  }
  return el("div", { className: "frame" }, body);
};

const viewportGap = 8;

/**
 * Places a hint's tooltip for the space around it: above the icon when it fits under the sticky
 * header, else below, and shifted sideways so it stays inside the content column.
 */
const placeHint = (wrap: HTMLElement, tooltip: HTMLElement) => {
  wrap.classList.remove("hint-below");
  wrap.style.removeProperty("--hint-shift");
  const anchor = wrap.getBoundingClientRect();
  const header = document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
  const { offsetWidth: width, offsetHeight: height } = tooltip;
  wrap.classList.toggle("hint-below", anchor.top - height - viewportGap - 6 < header);
  // Stay inside the content column, clear of the sidebar.
  const column = wrap.closest(".content")?.getBoundingClientRect();
  const left = (column?.left ?? 0) + viewportGap;
  const right = (column?.right ?? document.documentElement.clientWidth) - viewportGap;
  const centre = anchor.left + anchor.width / 2;
  const shift = Math.max(left - (centre - width / 2), 0) - Math.max(centre + width / 2 - right, 0);
  // Keep the arrow on the tooltip's rounded body.
  const limit = Math.max(width / 2 - 14, 0);
  wrap.style.setProperty("--hint-shift", `${Math.max(-limit, Math.min(limit, shift))}px`);
};

/**
 * Gives `wrap` a tooltip placed like the hints: it opens on hover and keyboard focus of `wrap`
 * (which needs the has-tooltip class), and Escape hides it until the pointer or focus leaves.
 */
export const attachTooltip = (wrap: HTMLElement, tooltip: HTMLElement) => {
  wrap.append(tooltip);
  const place = () => placeHint(wrap, tooltip);
  wrap.addEventListener("mouseenter", place);
  wrap.addEventListener("focusin", place);
  wrap.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      wrap.classList.add("hint-dismissed");
    }
  });
  const reset = () => wrap.classList.remove("hint-dismissed");
  wrap.addEventListener("mouseleave", reset);
  wrap.addEventListener("focusout", reset);
};

/**
 * A muted info icon that explains the label before it in a tooltip, like the dashboard's hint
 * tooltips. It opens on hover and keyboard focus, stays open while hovered, and Escape hides it.
 */
export const infoHint = (id: string, label: string, text: string) => {
  const wrap = el(
    "span",
    { className: "hint" },
    el(
      "button",
      {
        type: "button",
        className: "hint-trigger",
        "aria-label": label,
        "aria-describedby": id,
        "data-focus": id,
      },
      svg(icons.info),
    ),
  );
  attachTooltip(wrap, el("span", { className: "hint-tooltip", role: "tooltip", id }, text));
  return wrap;
};

/**
 * A section heading, with an optional info tooltip after the title. Context goes in the short
 * tooltip, never in a note beside the heading.
 */
export const sectionHead = (title: string, hint?: HTMLElement) =>
  el(
    "h2",
    { className: "section-head" },
    hint ? el("span", { className: "section-title" }, title, hint) : title,
  );

export const meterLevel = (ratio: number): Level =>
  ratio >= 0.8 ? "ok" : ratio >= 0.4 ? "warn" : "block";

export const statTile = (label: string, allowed: number, total: number, note: string) => {
  const ratio = total ? allowed / total : 0;
  const level = ratio === 1 ? "ok" : ratio >= 0.5 ? "warn" : "block";
  return el(
    "div",
    { className: "stat" },
    el("div", { className: "stat-label" }, label),
    el("div", { className: "stat-value" }, String(allowed), el("small", {}, ` / ${total} ${note}`)),
    el(
      "div",
      { className: `meter ${level}`, "aria-hidden": "true" },
      el("span", { style: `width:${Math.round(ratio * 100)}%` }),
    ),
  );
};

export const fact = (key: string, value: Child, sub?: Child) =>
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

export const codeList = (lines: readonly string[]) =>
  lines.map((line) => el("div", {}, el("code", {}, line)));

export const countReachable = (verdicts: readonly Verdict[]) =>
  verdicts.filter((verdict) => verdict.level !== "block").length;

const checkLabels: Record<Level, string> = { ok: "Pass", warn: "Warning", block: "Fail" };

/** A row with its label and details on the left and a status badge on the right. */
export const statusRow = (label: Child, badge: Child, ...details: readonly Child[]) =>
  el(
    "tr",
    {},
    el(
      "td",
      { className: "status-row", colspan: "2" },
      el(
        "div",
        { className: "status-layout" },
        el(
          "div",
          { className: "status-text" },
          el("div", { className: "status-label" }, label),
          details.map((detail) => (detail ? el("div", { className: "sub" }, detail) : null)),
        ),
        badge,
      ),
    ),
  );

/** A checklist row: the check's label and message, and a Pass / Warning / Fail / Not tested pill. */
export const checkRow = <Id extends string>(item: Check<Id>, message: Child = item.message) =>
  statusRow(
    [
      item.label,
      item.hint ? infoHint(`check-${item.id}-hint`, `About ${item.label}`, item.hint) : null,
    ],
    pill(
      item.level ?? "muted",
      item.level ? checkLabels[item.level] : (item.status ?? "Not tested"),
    ),
    message,
  );

/** A framed checklist table. */
export const checkTable = (rows: readonly HTMLElement[]) =>
  frame(el("table", { className: "facts" }, el("tbody", {}, rows)));

/** A section heading with its buttons at the right end of the row. */
export const sectionBar = (heading: HTMLElement, ...actions: readonly Child[]) =>
  actions.some(Boolean)
    ? el("div", { className: "section-bar" }, heading, el("div", { className: "actions" }, actions))
    : heading;

/** A framed, scrollable block of text, focusable so the keyboard can scroll it. */
export const previewCard = (label: string, content: Child) =>
  frame(el("pre", { className: "preview", tabindex: "0", "aria-label": label }, content));

/** A ghost button that opens `href` in a new tab, with an arrow that says so. */
export const openLink = (href: string, label: string) =>
  el(
    "a",
    { className: "button ghost sm", href, target: "_blank", rel: "noopener" },
    label,
    svg(icons.newTab),
    newTabHint(),
  );

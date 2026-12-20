import { viewIcons, viewIntros } from "../../constants/empty.ts";
import { icons } from "../../constants/icons.ts";
import type { EmptyKind, EmptyState, PopupActions, View } from "../../types/popup.ts";
import { el, svg } from "../dom.ts";

const notes: Readonly<Record<EmptyKind, { icon: string; text: string }>> = {
  "no-site": { icon: icons.browser, text: "Open a website, then click Notra again." },
  restricted: { icon: icons.lock, text: "The browser doesn't let extensions read this page." },
  error: { icon: icons.alert, text: "Couldn't check this page." },
};

// Faded rows behind the icon, hinting at what the tab fills in once there's a page.
const ghostRow = (width: string) =>
  el(
    "div",
    { className: "empty-ghost-row" },
    el("span", { className: "empty-ghost-dot" }),
    el("span", { className: "empty-ghost-line", style: `width:${width}` }),
    el("span", { className: "empty-ghost-pill" }),
  );

export const renderEmpty = (view: View, empty: EmptyState, actions: PopupActions) => {
  const intro = viewIntros[view];
  const note = notes[empty.kind];
  return el(
    "div",
    { className: `empty-state ${empty.kind}` },
    el(
      "div",
      { className: "empty-art", "aria-hidden": "true" },
      el("div", { className: "empty-ghost" }, ghostRow("62%"), ghostRow("48%"), ghostRow("70%")),
      el("span", { className: "empty-icon" }, svg(viewIcons[view])),
    ),
    el("h2", { className: "empty-title" }, intro.title),
    el("p", { className: "empty-body" }, intro.body),
    el(
      "p",
      { className: "empty-note" },
      svg(note.icon),
      el(
        "span",
        {},
        note.text,
        empty.detail ? el("span", { className: "empty-detail" }, ` ${empty.detail}`) : "",
      ),
    ),
    empty.kind === "error"
      ? el(
          "button",
          {
            type: "button",
            className: "button primary sm",
            "data-focus": "retry",
            onclick: () => actions.retry(),
          },
          svg(icons.refresh),
          "Try again",
        )
      : "",
  );
};

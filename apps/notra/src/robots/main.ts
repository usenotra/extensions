// Entry for robots.js, which runs on robots.txt files: a bar that switches between the raw file and
// a view that explains each bot. The browser injects it when the setting is on, and the popup
// injects it for one page otherwise.
import { robotsRawKey } from "../constants/robots-view.ts";
import { el } from "../popup/dom.ts";
import type { RobotsPageView } from "../types/robots-view.ts";
import { isRobotsUrl } from "../utils/robots-page.ts";
import { annotateRaw } from "./raw.ts";
import { renderRobots } from "./view.ts";

const api = globalThis.browser ?? chrome;

/** The element browsers put a plain-text file in, or null when the page is something else. */
const rawFile = (): HTMLElement | null =>
  isRobotsUrl(location.href) && document.contentType === "text/plain"
    ? document.querySelector<HTMLElement>("body > pre")
    : null;

const setUp = (file: HTMLElement): RobotsPageView => {
  // Set once the popup asked for the view, which beats the remembered choice.
  let shown = false;
  const { summary, view } = renderRobots(file.textContent ?? "");
  const tooltip = annotateRaw(file);
  const choose = (pretty: boolean) => {
    document.documentElement.classList.toggle("nr-pretty", pretty);
    tooltip.hidden = true;
    // Only the visible view stays on the page: logos in both share gradient ids, and a gradient in
    // a hidden element doesn't paint.
    if (pretty) {
      file.before(view);
    } else {
      view.remove();
    }
    file.hidden = pretty;
    rawButton.setAttribute("aria-pressed", String(!pretty));
    prettyButton.setAttribute("aria-pressed", String(pretty));
  };
  const button = (label: string, pretty: boolean) =>
    el(
      "button",
      {
        type: "button",
        onclick: () => {
          choose(pretty);
          void api.storage.local.set({ [robotsRawKey]: !pretty });
        },
      },
      label,
    );
  const rawButton = button("Raw", false);
  const prettyButton = button("Pretty", true);
  document.documentElement.classList.add("notra-robots");
  document.body.prepend(
    el(
      "header",
      { className: "nr-bar" },
      el("strong", {}, "Notra"),
      el("span", { className: "nr-summary" }, summary),
      el(
        "div",
        { className: "nr-switch", role: "group", "aria-label": "How to show this file" },
        rawButton,
        prettyButton,
      ),
    ),
  );
  document.body.append(tooltip);
  choose(true);
  void api.storage.local.get(robotsRawKey).then((stored) => {
    if (stored[robotsRawKey] === true && !shown) {
      choose(false);
    }
  });
  return {
    show: () => {
      shown = true;
      choose(true);
      return true;
    },
  };
};

if (!globalThis.__notraRobots) {
  const file = rawFile();
  globalThis.__notraRobots = file ? setUp(file) : { show: () => false };
}

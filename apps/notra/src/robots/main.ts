// Entry for robots.js, which runs on robots.txt files: the browser's plain-text page with a logo
// beside each bot name and details on hover, and a checkbox that turns them off. The browser
// injects it when the setting is on, and the popup injects it for one page otherwise.
import { robotsPlainKey } from "../constants/robots-view.ts";
import { el } from "../popup/dom.ts";
import type { RobotsPageView } from "../types/robots-view.ts";
import { isRobotsUrl } from "../utils/robots-page.ts";
import { annotateRobots } from "./annotate.ts";

const api = globalThis.browser ?? chrome;

/** The element browsers put a plain-text file in, or null when the page is something else. */
const plainFile = (): HTMLElement | null =>
  isRobotsUrl(location.href) && document.contentType === "text/plain"
    ? document.querySelector<HTMLElement>("body > pre")
    : null;

const setUp = (file: HTMLElement): RobotsPageView => {
  // Set once the popup asked for the view, which beats the remembered choice.
  let shown = false;
  const text = file.textContent ?? "";
  const { content, tooltip, hide } = annotateRobots(text);
  const checkbox = el("input", { type: "checkbox" });
  const explain = (on: boolean) => {
    checkbox.checked = on;
    hide();
    file.replaceChildren(...(on ? content : [text]));
  };
  checkbox.addEventListener("change", () => {
    explain(checkbox.checked);
    void api.storage.local.set({ [robotsPlainKey]: !checkbox.checked });
  });
  document.documentElement.classList.add("notra-robots");
  document.body.prepend(el("label", { className: "nr-bar" }, "Explain bots", checkbox));
  document.body.append(tooltip);
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hide();
    }
  });
  explain(true);
  void api.storage.local.get(robotsPlainKey).then((stored) => {
    if (stored[robotsPlainKey] === true && !shown) {
      explain(false);
    }
  });
  return {
    show: () => {
      shown = true;
      explain(true);
      return true;
    },
  };
};

if (!globalThis.__notraRobots) {
  const file = plainFile();
  globalThis.__notraRobots = file ? setUp(file) : { show: () => false };
}

import { icons } from "../../constants/icons.ts";
import { el, svg } from "../dom.ts";
import { attachTooltip } from "./common.ts";

export const siteStatus = el("span", { className: "site-status", role: "status" });

export const setRefreshing = (refreshing: boolean) => {
  siteStatus.replaceChildren(
    refreshing ? el("span", { className: "spinner", "aria-hidden": "true" }) : "",
    refreshing ? el("span", { className: "visually-hidden" }, "Updating") : "",
  );
  siteStatus.title = refreshing ? "Updating the cached result" : "";
};

const globe = () => svg(icons.globe, "site-favicon");

export const renderSiteBar = (bar: HTMLElement, tab: chrome.tabs.Tab) => {
  const url = new URL(tab.url!);
  let favicon: Element = globe();
  // Only a favicon on the same site loads, so the popup doesn't contact anyone else.
  if (tab.favIconUrl && new URL(tab.favIconUrl, url).origin === url.origin) {
    const image = el("img", { className: "site-favicon", src: tab.favIconUrl, alt: "" });
    image.addEventListener("error", () => image.replaceWith(globe()), { once: true });
    favicon = image;
  }
  const path = url.pathname + url.search;
  bar.replaceChildren(
    favicon,
    el("span", { className: "site-label" }, el("strong", {}, url.host), path === "/" ? "" : path),
    siteStatus,
  );
  // The full address in a tooltip, since the label cuts long paths off. Focusable, so keyboard
  // users can read it too.
  bar.classList.add("has-tooltip");
  bar.tabIndex = 0;
  bar.setAttribute("aria-describedby", "site-url");
  attachTooltip(
    bar,
    el(
      "span",
      { className: "hint-tooltip url-tooltip", role: "tooltip", id: "site-url" },
      url.href,
    ),
  );
  bar.hidden = false;
};

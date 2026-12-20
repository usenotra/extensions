import { icons } from "../../constants/icons.ts";
import { el, svg } from "../dom.ts";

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
    el(
      "span",
      { className: "site-label", title: url.href },
      el("strong", {}, url.host),
      path === "/" ? "" : path,
    ),
    siteStatus,
  );
  bar.hidden = false;
};

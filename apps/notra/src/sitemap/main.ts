// Entry for sitemap.js, which the browser runs on addresses that look like a sitemap. When the file
// is a sitemap index, it shows how many pages each sitemap has, with a checkbox that turns it off. The addresses in any
// sitemap become links.
import { countPagesKey } from "../constants/file-views.ts";
import { autoCountLimit, chromeXmlSourceId } from "../constants/sitemap.ts";
import { toggleBar } from "../file-views/toggle-bar.ts";
import { el } from "../popup/dom.ts";
import type { SitemapCount } from "../types/sitemap.ts";
import { indexedSitemaps } from "../utils/sitemap.ts";
import { countSitemaps } from "./count.ts";
import { linkAddresses, shownAddress } from "./links.ts";
import { showTree } from "./tree.ts";

const amount = (count: number, word: string) =>
  `${count.toLocaleString("en")} ${word}${count === 1 ? "" : "s"}`;

const label = (count: SitemapCount) =>
  count.ok ? amount(count.count, count.lists === "pages" ? "page" : "sitemap") : "Not counted";

/** The parts of the tree that are the file's text, not its tags. */
const treeTexts = (body: HTMLElement) =>
  body.querySelectorAll(".pretty-print .line > span:not(.html-tag)");

/** The tree's line for each sitemap address. */
const addressLines = (body: HTMLElement, addresses: readonly string[]) => {
  const wanted = new Set(addresses);
  const lines = new Map<string, Element[]>();
  for (const text of treeTexts(body)) {
    const address = shownAddress(text);
    if (text.parentElement && wanted.has(address)) {
      lines.set(address, [...(lines.get(address) ?? []), text.parentElement]);
    }
  }
  return lines;
};

const setUp = (body: HTMLElement, addresses: readonly string[]) => {
  const lines = addressLines(body, addresses);
  const counts = new Map<string, SitemapCount>();
  let wanted = addresses.slice(0, autoCountLimit);
  let running = new AbortController();

  const summary = el("span", { role: "status" });
  const rest = el("button", { type: "button", hidden: true }, "Count the rest");

  const summarize = () => {
    // An index inside the index has pages of its own, which aren't in the total.
    const sizes = [...counts.values()].flatMap((count) =>
      count.ok && count.lists === "pages" ? [count.count] : [],
    );
    const pages = sizes.reduce((sum, count) => sum + count, 0);
    const busy = counts.size < wanted.length;
    // The page total comes last, so nothing moves when it gains a digit, and figure spaces, which
    // are as wide as a digit, keep the first number's place.
    const all = amount(addresses.length, "sitemap");
    const counted = sizes.length
      .toLocaleString("en")
      .padStart(addresses.length.toLocaleString("en").length, "\u2007");
    summary.textContent = `${busy ? "Counting" : "Counted"} ${counted} of ${all}, ${amount(pages, "page")}`;
    rest.hidden = busy || wanted.length === addresses.length;
  };

  const show = (address: string, count: SitemapCount) => {
    counts.set(address, count);
    for (const line of lines.get(address) ?? []) {
      line.append(
        el(
          "span",
          {
            className: count.ok ? "ns-count" : "ns-count failed",
            title: count.ok ? null : count.reason,
          },
          label(count),
        ),
      );
    }
    summarize();
  };

  const start = () => {
    running = new AbortController();
    summarize();
    const waiting = wanted.filter((address) => !counts.has(address));
    void countSitemaps(waiting, location.href, running.signal, show);
  };

  rest.addEventListener("click", () => {
    wanted = [...addresses];
    start();
  });
  const bar = toggleBar("Count pages", countPagesKey, (on) => {
    running.abort();
    body.classList.toggle("ns-off", !on);
    if (on) {
      start();
    }
  });
  bar.append(el("span", { className: "ns-summary" }, summary, rest));
  body.prepend(bar);
};

const hasStylesheet = () =>
  [...document.childNodes].some(({ nodeName }) => nodeName === "xml-stylesheet");

const open = () => {
  const viewer = document.getElementById(chromeXmlSourceId);
  const root = viewer ? viewer.firstElementChild : document.documentElement;
  if (!root) {
    return;
  }
  const addresses = indexedSitemaps(root);
  if (addresses.length) {
    const body = viewer ? document.body : showTree(root);
    setUp(body, addresses);
    linkAddresses(treeTexts(body));
  } else if (root.localName === "urlset") {
    // A page list only gets links. With a site's own stylesheet its elements are what's on screen,
    // so they're linked in place. Chrome shows no tree, only running text, when a sitemap has
    // xhtml:link language versions.
    if (!viewer && hasStylesheet()) {
      linkAddresses(root.querySelectorAll("*"));
    } else {
      linkAddresses(treeTexts(viewer ? document.body : showTree(root)));
    }
  }
};

// Chrome's XML viewer draws its tree when the page has loaded.
if (document.readyState === "complete") {
  open();
} else {
  addEventListener("load", open, { once: true });
}

import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("");

// The extraction runs in the popup and the page, where these are globals.
Object.assign(globalThis, {
  DOMParser: window.DOMParser,
  Element: window.Element,
  HTMLTableElement: window.HTMLTableElement,
  Node: window.Node,
});

/** A saved page from test/html, parsed the way the popup parses the raw HTML. */
export const parseHtml = (html: string): Document =>
  new window.DOMParser().parseFromString(html, "text/html");

export const sampleHtml = (name: string): string =>
  readFileSync(new URL(`./html/${name}.html`, import.meta.url), "utf8");

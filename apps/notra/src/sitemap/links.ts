import { el } from "../popup/dom.ts";

/** The address an element shows, without the CDATA marks Chrome's tree prints around some. */
export const shownAddress = (element: Element) =>
  (element.textContent ?? "").replace(/^<!\[CDATA\[|\]\]>$/g, "").trim();

/** Turns the elements that hold nothing but a web address into links that open in a new tab. */
export const linkAddresses = (elements: Iterable<Element>) => {
  for (const element of elements) {
    const address = shownAddress(element);
    const url = /^https?:\/\/\S+$/i.test(address) ? URL.parse(address) : null;
    if (url && !element.childElementCount) {
      element.replaceChildren(
        el(
          "a",
          {
            className: "ns-link",
            href: url.href,
            target: "_blank",
            rel: "noopener noreferrer",
          },
          element.textContent,
        ),
      );
    }
  }
};

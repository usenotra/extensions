/** Elements that start a new line when text is extracted from a page. */
export const blockTags: readonly string[] = [
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "dd",
  "details",
  "div",
  "dl",
  "dt",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "td",
  "th",
  "tr",
  "ul",
];

/** Elements a crawler can't read as text. */
export const nonTextSelector = "script, style, template, svg, iframe, object, canvas, link, meta";

export const acceptHtml = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

/** Robots directives that take a value, so `max-snippet: 20` isn't read as a crawler scope. */
export const valueDirectives: ReadonlySet<string> = new Set([
  "max-snippet",
  "max-image-preview",
  "max-video-preview",
  "unavailable_after",
]);

// The getting-started page on usenotra.com that opens once, right after install.
// The site has a German version under /de; every other language gets English.
export const welcomeUrl = (uiLanguage: string) => {
  const locale = uiLanguage.toLowerCase().startsWith("de") ? "/de" : "";
  return `https://www.usenotra.com${locale}/extension/welcome?utm_source=extension&utm_medium=install`;
};

/** Chrome's WebMCP guide, linked when a page offers no tools. */
export const webmcpDocs = "https://developer.chrome.com/docs/ai/webmcp";

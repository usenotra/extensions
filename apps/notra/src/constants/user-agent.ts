/** Saved user agents live in storage.sync, one key each, like the saved filters of the Search Console extension. */
export const userAgentPrefix = "ua:";
/** The user agent applied to a tab, in session storage: it goes when the browser closes, like the rule. */
export const activeUserAgentPrefix = "notra.userAgent.";
/** Below the live test's rules, so a live test in a switched tab still sends each crawler's own user agent. */
export const userAgentRulePriority = 1;
export const probeRulePriority = 2;
export const maxSavedUserAgents = 50;

/** Every request type a page makes, so scripts and fetches see the same user agent as the page. */
export const userAgentResourceTypes = [
  "main_frame",
  "sub_frame",
  "stylesheet",
  "script",
  "image",
  "font",
  "object",
  "xmlhttprequest",
  "ping",
  "media",
  "websocket",
  "other",
] as const satisfies readonly `${chrome.declarativeNetRequest.ResourceType}`[];

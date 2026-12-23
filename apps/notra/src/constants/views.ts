/** The popup's tabs, in sidebar order. */
export const views = [
  "crawlers",
  "signals",
  "content",
  "grade",
  "markdown",
  "llms",
  "tools",
  "user-agent",
] as const;

export const defaultView = "crawlers";

/** Session storage key for the tab the popup was last on. */
export const lastViewKey = "notra.lastView";

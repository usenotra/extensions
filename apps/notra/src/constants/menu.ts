/** The context menu item on links: tests the link against the page's robots.txt. */
export const checkLinkMenuId = "notra-check-link";

/** Session storage key prefix for the link the popup should test, one per tab. */
export const pendingLinkPrefix = "notra-pending-link:";

/** A pending link older than this was left by a popup that never opened, so it's ignored. */
export const pendingLinkMaxAge = 60_000;

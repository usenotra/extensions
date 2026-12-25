/** Whether a URL is a site's robots.txt file. */
export const isRobotsUrl = (url: string | undefined): boolean =>
  URL.parse(url ?? "")?.pathname === "/robots.txt";

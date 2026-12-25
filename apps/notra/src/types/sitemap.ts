/** What a sitemap file lists: pages, or more sitemaps when it's an index itself. */
export interface SitemapSize {
  readonly lists: "pages" | "sitemaps";
  readonly count: number;
}

export type SitemapCount =
  | ({ readonly ok: true } & SitemapSize)
  | { readonly ok: false; readonly reason: string };

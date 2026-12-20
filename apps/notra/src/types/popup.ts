import type { CategoryId } from "./crawler.ts";
import type { LiveTest, PageData } from "./page.ts";
import type { Report } from "./report.ts";

export interface PopupState {
  tab: chrome.tabs.Tab | null;
  data: PageData | null;
  liveTest: LiveTest | null;
  report: Report | null;
  /** When the shown report was made; older than now for a cached one. */
  checkedAt: number | null;
  expanded: Set<string>;
  collapsed: Set<CategoryId>;
  testing: boolean;
  /** Set when a live test's headers weren't applied: the next run asks for site access. */
  askAccess: boolean;
}

/** What views can do; implemented in popup/main.ts. */
export interface PopupActions {
  render(): void;
  toggleRow(id: string): void;
  toggleCategory(id: CategoryId): void;
  runLiveTest(): void;
  flash(message: string): void;
  copy(text: string, message: string): void;
}

export interface CachedReport {
  readonly report: Report;
  readonly liveTest: LiveTest | null;
  readonly at: number;
}

export type PageMethod = "collectPage" | "probeCrawlers";

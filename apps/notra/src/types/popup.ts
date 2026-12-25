import type { views } from "../constants/views.ts";
import type { CategoryId } from "./crawler.ts";
import type { LiveTest, PageData } from "./page.ts";
import type { Report } from "./report.ts";
import type { ActiveUserAgent, SavedUserAgent, UserAgentChoice } from "./user-agent.ts";

export type View = (typeof views)[number];

/** Why there's no report to show: no website open, a page the browser protects, or a failed check. */
export type EmptyKind = "no-site" | "restricted" | "error";

export interface EmptyState {
  readonly kind: EmptyKind;
  /** The error, for kind "error". */
  readonly detail?: string;
}

/** What a tab checks, shown on its empty state. */
export interface ViewIntro {
  readonly title: string;
  readonly body: string;
}

export interface PopupState {
  tab: chrome.tabs.Tab | null;
  data: PageData | null;
  liveTest: LiveTest | null;
  report: Report | null;
  /** When the shown report was made; older than now for a cached one. */
  checkedAt: number | null;
  view: View;
  expanded: Set<string>;
  collapsed: Set<CategoryId>;
  testing: boolean;
  /** Set when a live test's headers weren't applied: the next run asks for site access. */
  askAccess: boolean;
  /** Focus the path tester after the next render (the context menu opened the popup). */
  focusPathTester: boolean;
  userAgents: SavedUserAgent[];
  /** The user agent this tab is switched to, or null for the browser's own. */
  activeUserAgent: ActiveUserAgent | null;
  /** The first check is running: tabs show their skeleton until it lands. */
  loading: boolean;
  /** Set instead of a report when there's nothing to check. */
  empty: EmptyState | null;
  /** robots.txt files open in the Notra view. */
  robotsView: boolean;
}

/** A link the context menu asked the popup to test. */
export interface PendingLink {
  readonly url: string;
  readonly at: number;
}

/** What views can do; implemented in popup/main.ts. */
export interface PopupActions {
  render(): void;
  toggleRow(id: string): void;
  toggleCategory(id: CategoryId): void;
  runLiveTest(): void;
  flash(message: string): void;
  copy(text: string, message: string): void;
  applyUserAgent(choice: UserAgentChoice): void;
  stopUserAgent(): void;
  saveUserAgent(choice: UserAgentChoice): void;
  removeUserAgent(id: string): void;
  retry(): void;
  toggleRobotsView(): void;
  openRobotsView(): void;
}

export interface CachedReport {
  readonly report: Report;
  readonly liveTest: LiveTest | null;
  readonly at: number;
}

export type PageMethod = "collectPage" | "probeCrawlers";

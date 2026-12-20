/** A user agent the user saved, synced across their browsers. */
export interface SavedUserAgent {
  readonly id: string;
  readonly name: string;
  readonly ua: string;
  readonly updatedAt: number;
}

/** The user agent a tab is switched to. */
export interface ActiveUserAgent {
  readonly ruleId: number;
  readonly name: string;
  readonly ua: string;
  readonly origin: string;
  readonly at: number;
}

/** A user agent to switch to: a crawler from the list or a saved one. */
export interface UserAgentChoice {
  readonly name: string;
  readonly ua: string;
}

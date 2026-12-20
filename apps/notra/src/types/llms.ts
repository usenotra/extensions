/** One `- [title](url): notes` item of an llms.txt file. */
export interface LlmsLink {
  readonly title: string;
  readonly url: string;
  readonly notes: string;
}

/** An `## H2` section of an llms.txt file and its links. Links before the first H2 have no title. */
export interface LlmsSection {
  readonly title: string;
  readonly links: LlmsLink[];
}

/** An llms.txt file read the way llmstxt.org describes it. */
export interface ParsedLlms {
  /** The `# H1` it must start with, or null. */
  readonly title: string | null;
  /** The `> blockquote` right after the title, or null. */
  readonly summary: string | null;
  readonly sections: LlmsSection[];
  /** List items that aren't `[title](url)` links, so agents can't follow them. */
  readonly invalidItems: number;
}

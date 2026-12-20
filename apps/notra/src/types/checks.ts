import type { FetchResult } from "./page.ts";

/** A JSON-LD node, with any `@graph` flattened out. */
export type JsonLdNode = Readonly<Record<string, unknown>>;

/** What the page checks read from the raw HTML, extracted once so the checks stay pure. */
export interface PageFacts {
  readonly title: string;
  readonly h1: readonly string[];
  /** Heading levels in document order, 1 to 6. */
  readonly headingLevels: readonly number[];
  readonly hasMain: boolean;
  readonly hasNav: boolean;
  readonly textLength: number;
  /** Same-origin paths linked from `<nav>`, `<header>` or `role=navigation`. */
  readonly navLinks: readonly string[];
  /** Distinct same-origin paths linked from the page. */
  readonly internalPaths: readonly string[];
  readonly labelledLinks: number;
  readonly genericLinks: readonly string[];
  readonly controls: number;
  readonly unnamedControls: number;
  readonly inputs: number;
  readonly unlabeledInputs: number;
  readonly images: number;
  readonly imagesMissingAlt: number;
  readonly articleLike: boolean;
  readonly hasDate: boolean;
  readonly jsonLdBlocks: number;
  readonly jsonLdErrors: number;
  readonly jsonLd: readonly JsonLdNode[];
  /** `<meta property|name>` values, keys lowercased, first one wins. */
  readonly meta: Readonly<Record<string, string>>;
}

export type AgentFileId = "api-catalog" | "a2a" | "agent-skills" | "auth-md" | "ard" | "ucp";

export interface AgentFileDefinition {
  readonly id: AgentFileId;
  readonly label: string;
  readonly paths: readonly string[];
  readonly accept: string;
  /** How a response is judged real: valid JSON, an A2A card, or a text file with content. */
  readonly format: "json" | "agent-card" | "text";
}

/** The responses for one agent file, one per path. */
export interface AgentFileFetch {
  readonly id: AgentFileId;
  readonly results: readonly FetchResult[];
}

export interface AgentFileState {
  readonly id: AgentFileId;
  readonly label: string;
  readonly found: boolean;
  /** Where it was found, or the first path tried. */
  readonly path: string;
}

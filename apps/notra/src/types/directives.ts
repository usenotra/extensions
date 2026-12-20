/** Robots directives keyed by scope: "*" for everyone, or a crawler token. */
export type DirectiveScopes = Record<string, string[]>;

export interface MetaTag {
  readonly name: string;
  readonly content: string;
}

export interface SnippetLimit {
  readonly none: boolean;
  readonly max: number | null;
}

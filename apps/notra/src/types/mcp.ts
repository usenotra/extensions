/** A remote MCP endpoint a site advertises. */
export interface McpRemote {
  /** `streamable-http` or the deprecated `sse`. */
  readonly type: string;
  readonly url: string;
  readonly protocolVersions: string[];
}

/** Where a server was found. */
export type McpSource = "catalog" | "card" | "legacy" | "llms";

/** An MCP server the site advertises. */
export interface McpServer {
  readonly name: string;
  readonly title: string;
  readonly version: string;
  readonly description: string;
  readonly websiteUrl: string;
  readonly remotes: McpRemote[];
  readonly source: McpSource;
  /** Where the card or link came from. */
  readonly from: string;
}

export interface McpFileState {
  readonly found: boolean;
  readonly label: string;
}

export interface McpReport {
  readonly servers: McpServer[];
  /** `/.well-known/ai-catalog.json` (SEP-2127). */
  readonly catalog: McpFileState;
  /** `/mcp/server-card`, the card next to the conventional `/mcp` endpoint. */
  readonly card: McpFileState;
  /** `/.well-known/mcp.json`, from an earlier proposal. */
  readonly legacy: McpFileState;
  /** `/.well-known/oauth-protected-resource` (RFC 9728). */
  readonly oauth: McpFileState & { readonly resource: string; readonly authServers: string[] };
  /** MCP links in llms.txt. */
  readonly llmsLinks: string[];
}

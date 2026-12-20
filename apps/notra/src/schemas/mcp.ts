import { Schema } from "effect";

/** `/.well-known/ai-catalog.json`, where SEP-2127 lists a site's MCP Server Cards. */
export const AiCatalog = Schema.Struct({
  entries: Schema.Array(Schema.Unknown),
});

/** One catalog entry: a card inline in `data`, or at `url`. */
export const AiCatalogEntry = Schema.Struct({
  identifier: Schema.optional(Schema.String),
  type: Schema.optional(Schema.String),
  url: Schema.optional(Schema.String),
  data: Schema.optional(Schema.Unknown),
});

/** A remote endpoint of a Server Card. */
export const ServerCardRemote = Schema.Struct({
  type: Schema.String,
  url: Schema.String,
  supportedProtocolVersions: Schema.optional(Schema.Array(Schema.String)),
});

/** An MCP Server Card (github.com/modelcontextprotocol/experimental-ext-server-card). */
export const ServerCard = Schema.Struct({
  name: Schema.String,
  version: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  title: Schema.optional(Schema.String),
  websiteUrl: Schema.optional(Schema.String),
  remotes: Schema.optional(Schema.Array(Schema.Unknown)),
});

/** RFC 9728 OAuth Protected Resource Metadata, which MCP servers must publish. */
export const ProtectedResource = Schema.Struct({
  resource: Schema.String,
  authorization_servers: Schema.optional(Schema.Array(Schema.String)),
  scopes_supported: Schema.optional(Schema.Array(Schema.String)),
});

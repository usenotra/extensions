import { Option, Schema } from "effect";
import { maxCatalogCards } from "../constants/limits.ts";
import {
  AiCatalog,
  AiCatalogEntry,
  ProtectedResource,
  ServerCard,
  ServerCardRemote,
} from "../schemas/mcp.ts";
import type { McpFileState, McpReport, McpServer, McpSource } from "../types/mcp.ts";
import type { FetchResult, PageData } from "../types/page.ts";
import { looksLikeHtml } from "../utils/html.ts";
import { jsonBody } from "../utils/json.ts";
import { parseLlms } from "../utils/llms.ts";

const serverCardType = "application/mcp-server-card+json";

const decodeCatalog = Schema.decodeUnknownOption(AiCatalog);
const decodeEntry = Schema.decodeUnknownOption(AiCatalogEntry);
const decodeCard = Schema.decodeUnknownOption(ServerCard);
const decodeRemote = Schema.decodeUnknownOption(ServerCardRemote);
const decodeResource = Schema.decodeUnknownOption(ProtectedResource);

/** The MCP Server Card entries of an AI catalog. */
const cardEntries = (catalog: FetchResult) =>
  Option.match(decodeCatalog(jsonBody(catalog)), {
    onNone: () => [],
    onSome: ({ entries }) =>
      entries.flatMap((raw) =>
        Option.match(decodeEntry(raw), {
          onNone: () => [],
          onSome: (entry) => (entry.type?.split(";")[0]?.trim() === serverCardType ? [entry] : []),
        }),
      ),
  });

/** Server Card URLs an AI catalog links to, resolved against the site, for the popup to fetch. */
export const catalogCardUrls = (data: PageData): string[] =>
  cardEntries(data.aiCatalog)
    .flatMap((entry) => {
      if (entry.data !== undefined || !entry.url) {
        return [];
      }
      try {
        const url = new URL(entry.url, data.origin);
        return url.protocol === "https:" || url.protocol === "http:" ? [url.href] : [];
      } catch {
        return [];
      }
    })
    .slice(0, maxCatalogCards);

const toServer = (raw: unknown, source: McpSource, from: string): McpServer[] =>
  Option.match(decodeCard(raw), {
    onNone: () => [],
    onSome: (card) => [
      {
        name: card.name,
        title: card.title ?? "",
        version: card.version ?? "",
        description: card.description ?? "",
        websiteUrl: card.websiteUrl ?? "",
        remotes: (card.remotes ?? []).flatMap((remote) =>
          Option.match(decodeRemote(remote), {
            onNone: () => [],
            onSome: (item) => [
              {
                type: item.type,
                url: item.url,
                protocolVersions: [...(item.supportedProtocolVersions ?? [])],
              },
            ],
          }),
        ),
        source,
        from,
      },
    ],
  });

const fileState = (response: FetchResult, found: boolean, foundLabel: string): McpFileState => {
  if (found) {
    return { found, label: foundLabel };
  }
  if (!response.ok) {
    return { found, label: "Not reachable" };
  }
  if (response.status >= 400) {
    return { found, label: `Not found (${response.status})` };
  }
  return {
    found,
    label: looksLikeHtml(response.text) ? "Serves an HTML page" : "Not valid JSON for this file",
  };
};

const mcpLink = /(^|[/.])mcp([/.?#]|$)|\/sse(\/|$)/i;

/** The MCP server a site advertises, from SEP-2127's catalog, Server Cards, OAuth metadata and llms.txt. */
export const mcpReport = (data: PageData): McpReport => {
  const entries = cardEntries(data.aiCatalog);
  const catalogUrl = `${data.origin}/.well-known/ai-catalog.json`;
  const inline = entries.flatMap((entry) =>
    entry.data === undefined ? [] : toServer(entry.data, "catalog", catalogUrl),
  );
  const linked = data.catalogCards.flatMap((response) =>
    toServer(jsonBody(response), "catalog", response.url),
  );
  const card = toServer(jsonBody(data.mcpCard), "card", `${data.origin}/mcp/server-card`);
  const legacy = toServer(
    jsonBody(data.mcpLegacy),
    "legacy",
    `${data.origin}/.well-known/mcp.json`,
  );
  const legacyJson = jsonBody(data.mcpLegacy) !== null;
  const resource = Option.getOrUndefined(decodeResource(jsonBody(data.oauthResource)));

  const llmsLinks =
    data.llms.ok && data.llms.status < 400 && !looksLikeHtml(data.llms.text)
      ? parseLlms(data.llms.text)
          .sections.flatMap((section) => section.links)
          .filter((link) => mcpLink.test(link.url) || /\bMCP\b/.test(link.title))
          .map((link) => link.url)
      : [];

  // One server can be listed in several places; the first (most standard) one wins.
  const seen = new Set<string>();
  const servers = [...inline, ...linked, ...card, ...legacy].filter((server) => {
    if (seen.has(server.name)) {
      return false;
    }
    seen.add(server.name);
    return true;
  });

  return {
    servers,
    catalog: fileState(
      data.aiCatalog,
      entries.length > 0,
      `Lists ${entries.length} MCP server${entries.length === 1 ? "" : "s"}`,
    ),
    card: fileState(data.mcpCard, card.length > 0, "Found"),
    legacy: fileState(
      data.mcpLegacy,
      legacyJson,
      legacy.length ? "Found (older proposal)" : "Found, not a Server Card",
    ),
    oauth: {
      ...fileState(data.oauthResource, Boolean(resource), "Found"),
      resource: resource?.resource ?? "",
      authServers: [...(resource?.authorization_servers ?? [])],
    },
    llmsLinks: [...new Set(llmsLinks)].slice(0, 5),
  };
};

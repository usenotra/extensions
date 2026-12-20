import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogCardUrls, mcpReport } from "../src/analysis/mcp.ts";
import { agentTools } from "../src/analysis/webmcp.ts";
import { fetched, origin, page } from "./fixtures.ts";

const json = (value: unknown) =>
  fetched(200, JSON.stringify(value), { "content-type": "application/json" });

test("agentTools checks form tools and decodes script tools", () => {
  const { tools, checks } = agentTools(
    page({
      formTools: [
        {
          name: "search_products",
          description: "Searches the product catalogue by keyword.",
          autosubmit: true,
          method: "get",
          params: [
            {
              name: "q",
              type: "string",
              required: true,
              description: "",
              label: "Search",
              options: [],
            },
          ],
        },
        {
          name: "book table",
          description: "Book",
          autosubmit: true,
          method: "post",
          params: [],
        },
      ],
      modelContext: {
        supported: true,
        error: null,
        tools: [
          // Chrome lists form tools too; the form's details win.
          { name: "search_products", description: "x", inputSchema: null },
          {
            name: "add_to_cart",
            title: null,
            description: "Adds a product to the shopping cart.",
            inputSchema: {
              type: "object",
              properties: {
                sku: { type: "string", description: "The product's SKU." },
                quantity: { type: ["integer", "null"] },
              },
              required: ["sku"],
            },
            annotations: { readOnlyHint: false },
          },
          { notATool: true },
        ],
      },
    }),
  );
  assert.deepEqual(
    tools.map((tool) => [tool.name, tool.kind, tool.level]),
    [
      ["search_products", "form", "ok"],
      ["book table", "form", "block"],
      ["add_to_cart", "script", "warn"],
    ],
  );
  const cart = tools[2];
  assert.deepEqual(cart?.params, [
    { name: "sku", type: "string", required: true, description: "The product's SKU." },
    { name: "quantity", type: "integer | null", required: false, description: "" },
  ]);
  const level = (id: string) => checks.find((item) => item.id === id)?.level;
  assert.equal(level("support"), "ok");
  assert.equal(level("names"), "block");
  assert.equal(level("descriptions"), "warn");
  assert.equal(level("params"), "warn");
  assert.equal(level("autosubmit"), "warn");
});

test("agentTools notes a browser that can't list script tools", () => {
  const { tools, checks } = agentTools(page({}));
  assert.equal(tools.length, 0);
  assert.deepEqual(
    checks.map((item) => [item.id, item.level]),
    [["support", null]],
  );
});

test("mcpReport reads an AI catalog, Server Cards and OAuth metadata", () => {
  const card = {
    name: "com.a/docs",
    version: "1.2.0",
    description: "Search A's docs.",
    remotes: [
      {
        type: "streamable-http",
        url: "https://a.com/mcp",
        supportedProtocolVersions: ["2026-07-28"],
      },
      { url: "missing type" },
    ],
  };
  const data = page({
    aiCatalog: json({
      specVersion: "1.0",
      entries: [
        { identifier: "urn:air:a:docs", type: "application/mcp-server-card+json", data: card },
        {
          identifier: "urn:air:a:api",
          type: "application/mcp-server-card+json",
          url: "/api/server-card",
        },
        { identifier: "urn:air:a:agent", type: "application/a2a-agent-card+json", url: "/agent" },
      ],
    }),
    oauthResource: json({
      resource: "https://a.com/mcp",
      authorization_servers: ["https://auth.a.com"],
    }),
    llms: fetched(200, "# A\n\n## Tools\n\n- [MCP server](https://a.com/mcp)\n- [Docs](/docs)\n", {
      "content-type": "text/plain",
    }),
  });
  assert.deepEqual(catalogCardUrls(data), [`${origin}/api/server-card`]);

  const report = mcpReport({
    ...data,
    catalogCards: [
      json({ name: "com.a/api", remotes: [{ type: "sse", url: "https://a.com/sse" }] }),
    ],
  });
  assert.deepEqual(
    report.servers.map((server) => [server.name, server.remotes.map((remote) => remote.url)]),
    [
      ["com.a/docs", ["https://a.com/mcp"]],
      ["com.a/api", ["https://a.com/sse"]],
    ],
  );
  assert.equal(report.catalog.found, true);
  assert.equal(report.catalog.label, "Lists 2 MCP servers");
  assert.equal(report.oauth.resource, "https://a.com/mcp");
  assert.deepEqual(report.llmsLinks, ["https://a.com/mcp"]);
  assert.equal(report.card.found, false);
});

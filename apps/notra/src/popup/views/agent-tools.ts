import { webmcpDocs } from "../../constants/links.ts";
import type { McpFileState, McpServer } from "../../types/mcp.ts";
import type { Report } from "../../types/report.ts";
import type { AgentTool } from "../../types/webmcp.ts";
import { el, newTabHint } from "../dom.ts";
import {
  checkRow,
  checkTable,
  codeList,
  fact,
  frame,
  infoHint,
  pill,
  sectionHead,
  statusRow,
} from "./common.ts";

const kindLabels: Record<AgentTool["kind"], string> = { form: "Form tool", script: "Script tool" };
const levelLabels = { ok: "Pass", warn: "Warning", block: "Fail" } as const;

const toolCard = (tool: AgentTool) =>
  frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        fact(
          kindLabels[tool.kind],
          [
            el("code", {}, tool.name || "(no name)"),
            " ",
            pill(tool.level, levelLabels[tool.level]),
            tool.readOnly === true ? [" ", pill("muted", "Read-only")] : null,
            tool.autosubmit ? [" ", pill("muted", "Auto-submits")] : null,
          ],
          [tool.title, tool.description || "This tool has no description."]
            .filter(Boolean)
            .join(": "),
        ),
        tool.params.map((param) =>
          fact(
            param.name,
            [el("code", {}, param.type), param.required ? [" ", pill("muted", "Required")] : null],
            param.description || "This parameter has no description.",
          ),
        ),
        tool.issues.length
          ? fact(
              "Issues",
              tool.issues.map((issue) => el("div", {}, issue)),
            )
          : null,
      ),
    ),
  );

const webmcpSection = (report: Report) => {
  const { tools, checks } = report.agentTools;
  return [
    sectionHead(
      "WebMCP tools",
      infoHint(
        "webmcp-hint",
        "About WebMCP tools",
        "These are the actions this page offers AI agents in the browser.",
      ),
    ),
    checkTable(checks.map((item) => checkRow(item))),
    tools.map(toolCard),
    tools.length
      ? null
      : el(
          "p",
          { className: "sub" },
          "This page offers no WebMCP tools. ",
          el(
            "a",
            { href: webmcpDocs, target: "_blank", rel: "noopener" },
            "How WebMCP works",
            newTabHint(),
          ),
        ),
  ];
};

const fileRow = (label: string, state: McpFileState, sub?: string) =>
  statusRow(label, pill(state.found ? "ok" : "muted", state.label), sub);

const serverCard = (server: McpServer) =>
  frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        fact(
          "Server",
          [
            el("code", {}, server.name),
            server.version ? el("span", { className: "sub" }, ` v${server.version}`) : null,
          ],
          [server.title, server.description].filter(Boolean).join(": "),
        ),
        server.remotes.length
          ? server.remotes.map((remote) =>
              fact(
                remote.type === "sse" ? "SSE (deprecated)" : "Endpoint",
                el("code", {}, remote.url),
                remote.protocolVersions.length
                  ? `Protocol ${remote.protocolVersions.join(", ")}`
                  : undefined,
              ),
            )
          : fact("Endpoint", "", "The card lists no remote endpoint."),
        fact("Listed at", el("code", {}, server.from)),
      ),
    ),
  );

const mcpSection = (report: Report) => {
  const { mcp } = report.agentTools;
  return [
    sectionHead(
      "MCP server",
      infoHint(
        "mcp-hint",
        "About the MCP server check",
        "This is the MCP server the site advertises, and Notra doesn't connect to it.",
      ),
    ),
    frame(
      el(
        "table",
        { className: "facts" },
        el(
          "tbody",
          {},
          fileRow("AI catalog", mcp.catalog, "/.well-known/ai-catalog.json"),
          fileRow("Server Card", mcp.card, "/mcp/server-card"),
          fileRow("mcp.json", mcp.legacy, "/.well-known/mcp.json"),
          fileRow(
            "OAuth metadata",
            mcp.oauth,
            mcp.oauth.found
              ? [
                  `Resource ${mcp.oauth.resource}`,
                  mcp.oauth.authServers.length
                    ? `, signs in with ${mcp.oauth.authServers.join(", ")}`
                    : "",
                ].join("")
              : "/.well-known/oauth-protected-resource",
          ),
          statusRow(
            "llms.txt",
            mcp.llmsLinks.length ? null : pill("muted", "None"),
            mcp.llmsLinks.length ? codeList(mcp.llmsLinks) : "",
            mcp.llmsLinks.length ? "These links in llms.txt look like MCP endpoints." : undefined,
          ),
        ),
      ),
    ),
    mcp.servers.map(serverCard),
  ];
};

const filesSection = (report: Report) => [
  sectionHead(
    "Agent files",
    infoHint(
      "agent-files-hint",
      "About agent files",
      "Agents look for these discovery files, and most sites only need some of them.",
    ),
  ),
  frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        report.agentTools.files.map((file) =>
          statusRow(
            file.label,
            pill(file.found ? "ok" : "muted", file.found ? "Found" : "Not found"),
            file.path,
          ),
        ),
      ),
    ),
  ),
];

/** The WebMCP tools this page offers agents, the MCP server and the agent files the site serves. */
export const renderAgentTools = (report: Report) => [
  webmcpSection(report),
  mcpSection(report),
  filesSection(report),
];

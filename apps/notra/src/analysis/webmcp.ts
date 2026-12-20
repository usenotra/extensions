import { Option, Schema } from "effect";
import type { Level } from "../types/crawler.ts";
import type { PageData } from "../types/page.ts";
import type { AgentToolCheck } from "../types/report.ts";
import type { AgentTool, AgentToolParam, FormTool } from "../types/webmcp.ts";
import { ModelContextTool, ToolInputProperty, ToolInputSchema } from "../schemas/webmcp.ts";
import { joinList, plural } from "../utils/format.ts";

/** WebMCP's rule for tool names: 1 to 128 ASCII letters, digits, `_`, `-` and `.`. */
const validName = /^[A-Za-z0-9_.-]{1,128}$/;
/** Shorter than this, a description rarely says what the tool does and what it needs. */
const minDescription = 20;

const decodeTool = Schema.decodeUnknownOption(ModelContextTool);
const decodeInput = Schema.decodeUnknownOption(ToolInputSchema);
const decodeProperty = Schema.decodeUnknownOption(ToolInputProperty);

const check = (
  id: AgentToolCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): AgentToolCheck => ({ id, label, level, message });

const schemaParams = (input: unknown): AgentToolParam[] =>
  Option.match(decodeInput(input), {
    onNone: () => [],
    onSome: ({ properties = {}, required = [] }) =>
      Object.entries(properties).map(([name, value]) => {
        const property = Option.getOrUndefined(decodeProperty(value));
        const type = property?.type;
        return {
          name,
          type: (typeof type === "string" ? type : type?.join(" | ")) ?? "any",
          required: required.includes(name),
          description: property?.description?.trim() ?? "",
        };
      }),
  });

const toolIssues = (tool: Omit<AgentTool, "level" | "issues">, duplicate: boolean) => {
  const issues: { level: Level; text: string }[] = [];
  if (!validName.test(tool.name)) {
    issues.push({
      level: "block",
      text: "The name must be 1 to 128 letters, digits, _, - or . characters.",
    });
  }
  if (duplicate) {
    issues.push({ level: "block", text: "Another tool has the same name." });
  }
  if (!tool.description) {
    issues.push({
      level: "block",
      text: "The tool has no description, so agents can't tell what it does.",
    });
  } else if (tool.description.length < minDescription) {
    issues.push({ level: "warn", text: "The description is very short." });
  }
  const undescribed = tool.params.filter((param) => !param.description);
  if (undescribed.length) {
    issues.push({
      level: "warn",
      text: `${joinList(undescribed.map((param) => param.name))} ${undescribed.length === 1 ? "has" : "have"} no description.`,
    });
  }
  if (tool.autosubmit && tool.readOnly !== true) {
    issues.push({
      level: "warn",
      text: "Agents can send this form without the user clicking.",
    });
  }
  return issues;
};

const fromForm = (form: FormTool): Omit<AgentTool, "level" | "issues"> => ({
  name: form.name,
  title: "",
  description: form.description,
  kind: "form",
  params: form.params.map((param) => ({
    name: param.name,
    type: param.options.length ? `${param.type} (${param.options.length} options)` : param.type,
    required: param.required,
    // Agents may fall back to the label when there's no toolparamdescription.
    description: param.description || param.label,
  })),
  autosubmit: form.autosubmit,
  // A GET form only reads, such as a search.
  readOnly: form.method === "get" ? true : null,
});

/** The page's WebMCP tools, from its forms and from what the browser lists, with their checks. */
export const agentTools = (data: PageData): { tools: AgentTool[]; checks: AgentToolCheck[] } => {
  const forms = data.formTools.map(fromForm);
  const formNames = new Set(forms.map((tool) => tool.name));
  // The browser lists form tools too; those keep the details read from the form.
  const scripts = data.modelContext.tools.flatMap((raw) =>
    Option.match(decodeTool(raw), {
      onNone: () => [],
      onSome: (tool) =>
        formNames.has(tool.name)
          ? []
          : [
              {
                name: tool.name,
                title: tool.title ?? "",
                description: tool.description?.trim() ?? "",
                kind: "script" as const,
                params: schemaParams(tool.inputSchema),
                autosubmit: false,
                readOnly: tool.annotations?.readOnlyHint ?? null,
              },
            ],
    }),
  );
  const all = [...forms, ...scripts];
  const counts = new Map<string, number>();
  for (const tool of all) {
    counts.set(tool.name, (counts.get(tool.name) ?? 0) + 1);
  }
  const tools: AgentTool[] = all.map((tool) => {
    const issues = toolIssues(tool, (counts.get(tool.name) ?? 0) > 1);
    const level: Level = issues.some((issue) => issue.level === "block")
      ? "block"
      : issues.length
        ? "warn"
        : "ok";
    return { ...tool, level, issues: issues.map((issue) => issue.text) };
  });

  const { supported, error } = data.modelContext;
  const checks: AgentToolCheck[] = [
    !supported
      ? check(
          "support",
          "Script tools",
          null,
          "This browser doesn't list WebMCP tools, so only form tools are shown. In Chrome, turn on WebMCP for testing in chrome://flags to list tools registered from scripts.",
        )
      : error
        ? check("support", "Script tools", "warn", `The browser couldn't list them: ${error}`)
        : check(
            "support",
            "Script tools",
            "ok",
            scripts.length
              ? `Scripts register ${plural(scripts.length, "tool")}.`
              : "Scripts register no tools.",
          ),
  ];
  if (tools.length === 0) {
    return { tools, checks };
  }
  const badNames = tools.filter(
    (tool) => !validName.test(tool.name) || (counts.get(tool.name) ?? 0) > 1,
  );
  const noDescription = tools.filter((tool) => tool.description.length < minDescription);
  const params = tools.flatMap((tool) => tool.params);
  const undescribed = params.filter((param) => !param.description);
  const autosubmit = tools.filter((tool) => tool.autosubmit);
  const risky = autosubmit.filter((tool) => tool.readOnly !== true);
  checks.push(
    badNames.length
      ? check(
          "names",
          "Names",
          "block",
          `${joinList(badNames.map((tool) => tool.name || "(empty)"))} ${badNames.length === 1 ? "needs" : "need"} a unique name made of letters, digits, _, - or . characters.`,
        )
      : check("names", "Names", "ok", "Every name is valid and unique."),
    noDescription.length
      ? check(
          "descriptions",
          "Descriptions",
          noDescription.some((tool) => !tool.description) ? "block" : "warn",
          `${joinList(noDescription.map((tool) => tool.name || "(empty)"))} ${noDescription.length === 1 ? "has" : "have"} no clear description.`,
        )
      : check("descriptions", "Descriptions", "ok", "Every tool says what it does."),
    params.length === 0
      ? check("params", "Parameters", "ok", "No tool takes input.")
      : undescribed.length
        ? check(
            "params",
            "Parameters",
            "warn",
            `${undescribed.length} of ${plural(params.length, "parameter")} have no description or label.`,
          )
        : check("params", "Parameters", "ok", "Every parameter has a description."),
  );
  if (autosubmit.length) {
    checks.push(
      risky.length
        ? check(
            "autosubmit",
            "Auto-submit",
            "warn",
            `An agent can submit ${joinList(risky.map((tool) => tool.name))} without a click, so keep toolautosubmit for forms that only read, such as search.`,
          )
        : check("autosubmit", "Auto-submit", "ok", "Only read-only forms submit on their own."),
    );
  }
  return { tools, checks };
};

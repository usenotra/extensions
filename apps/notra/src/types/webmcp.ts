import type { Level } from "./crawler.ts";

/** One input of a `<form toolname>`, as WebMCP's declarative API exposes it. */
export interface FormToolParam {
  readonly name: string;
  /** The JSON type Chrome derives: string, number or boolean. */
  readonly type: string;
  readonly required: boolean;
  /** The `toolparamdescription` attribute. */
  readonly description: string;
  /** The control's label or aria-label, which agents may fall back to. */
  readonly label: string;
  /** Allowed values of a select or radio group. */
  readonly options: string[];
}

/** A `<form toolname>` on the rendered page. */
export interface FormTool {
  readonly name: string;
  readonly description: string;
  /** `toolautosubmit`: the agent can submit the form without the user clicking. */
  readonly autosubmit: boolean;
  readonly method: string;
  readonly params: FormToolParam[];
}

/** What `document.modelContext.getTools()` returned, as plain data. */
export interface ModelContextScan {
  /** Whether this browser exposes `document.modelContext` (Chrome with WebMCP turned on). */
  readonly supported: boolean;
  /** Each tool's fields, decoded in the popup. */
  readonly tools: unknown[];
  readonly error: string | null;
}

export interface AgentToolParam {
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  readonly description: string;
}

/** A WebMCP tool the page offers, from a form or a script. */
export interface AgentTool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly kind: "form" | "script";
  readonly params: AgentToolParam[];
  readonly autosubmit: boolean;
  /** The readOnlyHint annotation of a script tool, or null when it has none. */
  readonly readOnly: boolean | null;
  readonly level: Level;
  readonly issues: string[];
}

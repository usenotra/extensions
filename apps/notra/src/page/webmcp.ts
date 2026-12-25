import { webmcpListTimeoutMs } from "../constants/limits.ts";
import type { FormTool, FormToolParam, ModelContextScan } from "../types/webmcp.ts";

const skippedTypes = new Set(["hidden", "submit", "button", "reset", "image"]);

// The JSON type Chrome's loose implementation and the WebMCP polyfill derive from a control.
const paramType = (control: Element): string => {
  if (control instanceof HTMLInputElement) {
    if (control.type === "number" || control.type === "range") {
      return "number";
    }
    return control.type === "checkbox" ? "boolean" : "string";
  }
  return "string";
};

const labelOf = (control: Element): string => {
  const aria = control.getAttribute("aria-label")?.trim();
  if (aria) {
    return aria;
  }
  const labels =
    control instanceof HTMLInputElement ||
    control instanceof HTMLSelectElement ||
    control instanceof HTMLTextAreaElement
      ? [...(control.labels ?? [])]
      : [];
  return labels
    .map((label) => label.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter(Boolean)
    .join(" ");
};

const optionsOf = (control: Element, form: HTMLFormElement, name: string): string[] => {
  if (control instanceof HTMLSelectElement) {
    return [...control.options].map((option) => option.value);
  }
  if (control instanceof HTMLInputElement && control.type === "radio") {
    return [...form.elements].flatMap((item) =>
      item instanceof HTMLInputElement && item.type === "radio" && item.name === name
        ? [item.value]
        : [],
    );
  }
  return [];
};

const formParams = (form: HTMLFormElement): FormToolParam[] => {
  const params = new Map<string, FormToolParam>();
  for (const control of form.elements) {
    const name = control.getAttribute("name") ?? "";
    const type = control.getAttribute("type")?.toLowerCase() ?? "";
    if (!name || params.has(name) || control instanceof HTMLButtonElement) {
      continue;
    }
    if (control instanceof HTMLFieldSetElement || control instanceof HTMLOutputElement) {
      continue;
    }
    if (control instanceof HTMLInputElement && skippedTypes.has(type)) {
      continue;
    }
    params.set(name, {
      name,
      type: paramType(control),
      required: control.hasAttribute("required"),
      description: control.getAttribute("toolparamdescription")?.trim() ?? "",
      label: labelOf(control),
      options: optionsOf(control, form, name),
    });
  }
  return [...params.values()];
};

/** The page's `<form toolname>` elements: WebMCP's declarative tools. */
export const collectFormTools = (): FormTool[] =>
  [...document.querySelectorAll("form[toolname]")].flatMap((form) =>
    form instanceof HTMLFormElement
      ? [
          {
            name: form.getAttribute("toolname")?.trim() ?? "",
            description: form.getAttribute("tooldescription")?.trim() ?? "",
            autosubmit: form.hasAttribute("toolautosubmit"),
            method: form.method,
            params: formParams(form),
          },
        ]
      : [],
  );

// Tool objects hold a WindowProxy (`source`), which can't be sent to the popup; JSON keeps the data.
const plain = (value: unknown): unknown => {
  if (value === undefined) {
    return null;
  }
  try {
    const copy: unknown = JSON.parse(JSON.stringify(value));
    return copy;
  } catch {
    return null;
  }
};

// Chrome before 155 returns inputSchema as a JSON string.
const schemaOf = (value: unknown): unknown => {
  if (typeof value !== "string") {
    return plain(value);
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  } catch {
    return null;
  }
};

/**
 * Tools the page registered with WebMCP, from `document.modelContext.getTools()`. Chrome only
 * exposes it with WebMCP turned on (the origin trial, or "WebMCP for testing" in chrome://flags).
 * It lists form tools too, and works in the extension's isolated world.
 */
export const listModelContextTools = async (): Promise<ModelContextScan> => {
  const context = document.modelContext;
  if (!context || typeof context.getTools !== "function") {
    return { supported: false, tools: [], error: null };
  }
  try {
    const tools = await Promise.race([
      context.getTools(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("getTools() didn't answer")), webmcpListTimeoutMs),
      ),
    ]);
    return {
      supported: true,
      tools: [...tools].map((tool) => ({
        name: plain(tool.name),
        title: plain(tool.title),
        description: plain(tool.description),
        inputSchema: schemaOf(tool.inputSchema),
        annotations: plain(tool.annotations),
      })),
      error: null,
    };
  } catch (error) {
    return {
      supported: true,
      tools: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

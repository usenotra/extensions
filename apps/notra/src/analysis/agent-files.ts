import { Predicate } from "effect";
import { agentFiles as definitions, authMdMinChars } from "../constants/checks.ts";
import type { AgentFileDefinition, AgentFileState } from "../types/checks.ts";
import type { FetchResult, PageData } from "../types/page.ts";
import { looksLikeHtml } from "../utils/html.ts";
import { jsonBody } from "../utils/json.ts";

const isReal = (format: AgentFileDefinition["format"], response: FetchResult): boolean => {
  if (format === "text") {
    return (
      response.ok &&
      response.status < 400 &&
      !looksLikeHtml(response.text) &&
      response.text.trim().length > authMdMinChars
    );
  }
  const body = jsonBody(response);
  if (!Predicate.isObject(body)) {
    return false;
  }
  return format === "json" || Boolean(body.name || body.skills || body.url);
};

/** Which agent discovery files the site serves, and where. */
export const agentFileStates = (data: PageData): AgentFileState[] =>
  definitions.map((definition) => {
    const results = data.agentFiles.find((file) => file.id === definition.id)?.results ?? [];
    const index = results.findIndex((response) => isReal(definition.format, response));
    return {
      id: definition.id,
      label: definition.label,
      found: index >= 0,
      path: definition.paths[Math.max(index, 0)] ?? "",
    };
  });

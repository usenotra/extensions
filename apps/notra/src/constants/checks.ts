import type { AgentFileDefinition } from "../types/checks.ts";

/** Link labels that don't say where the link goes. */
export const genericLinkPattern =
  /^(learn more|read more|click here|here|more|details|see more|view more|continue|continue reading|find out more|more info|link|this|go|explore|discover more|see details)$/i;

/** A title or H1 that reads like an error page. */
export const softNotFoundPattern =
  /(\b404\b|page not found|not found|page (does not|doesn't|could not|can't) (exist|be found)|no longer (exists|available)|nothing (was )?found here)/i;

/** Paths that usually hold articles. */
export const articlePathPattern =
  /\/(blog|news|articles?|posts?|stories|changelog|guides?|insights|journal|press)\//i;

export const articleTypePattern = /Article|BlogPosting|NewsArticle|TechArticle|Report/;

export const loginPathPattern =
  /\/(login|signin|sign-in|log-in|auth|sso|account\/login|users\/sign_in)(\/|\?|$)/i;

export const organizationTypePattern =
  /^(Organization|Corporation|LocalBusiness|OnlineBusiness|OnlineStore|NGO)$/;

/** Meta tags that date a page. */
export const dateMetaNames = [
  "article:published_time",
  "article:modified_time",
  "og:updated_time",
  "date",
  "last-modified",
  "dc.date",
] as const;

export const openGraphTags = ["og:title", "og:description", "og:image", "og:type"] as const;

/** Types that every site has, so they don't say what kind of page this is. */
export const genericSchemaTypes: ReadonlySet<string> = new Set([
  "WebSite",
  "WebPage",
  "Organization",
  "BreadcrumbList",
  "ListItem",
  "SiteNavigationElement",
  "ImageObject",
  "SearchAction",
  "EntryPoint",
  "PostalAddress",
  "ContactPoint",
  "Person",
  "Brand",
]);

/** robots.txt directives outside RFC 9309 that crawlers still understand, so they're not errors. */
export const robotsExtensions: ReadonlySet<string> = new Set([
  "host",
  "clean-param",
  "request-rate",
  "visit-time",
  "noindex",
]);

/** Share of links that need a descriptive label to pass. */
export const descriptiveLinkTarget = 0.9;
/** Below this much text, a 200 page counts as empty. */
export const emptyPageChars = 50;
/** A real error page is short; long pages that mention "not found" are articles about it. */
export const softNotFoundMaxChars = 4000;
/** Shortest Markdown body that counts as an error message for agents. */
export const markdownErrorMinChars = 20;
/** Shortest auth.md that says something. */
export const authMdMinChars = 50;

/** Discovery files for agents, tried in order at each path. */
export const agentFiles: readonly AgentFileDefinition[] = [
  {
    id: "api-catalog",
    label: "API catalog",
    paths: ["/.well-known/api-catalog"],
    accept: "application/linkset+json, application/json",
    format: "json",
  },
  {
    id: "a2a",
    label: "A2A agent card",
    paths: ["/.well-known/agent-card.json", "/.well-known/agent.json"],
    accept: "application/json",
    format: "agent-card",
  },
  {
    id: "agent-skills",
    label: "Agent skills",
    paths: ["/.well-known/agent-skills/index.json", "/.well-known/skills/index.json"],
    accept: "application/json",
    format: "json",
  },
  {
    id: "auth-md",
    label: "auth.md",
    paths: ["/auth.md", "/.well-known/auth.md"],
    accept: "text/markdown, text/plain",
    format: "text",
  },
  {
    id: "ard",
    label: "Agent resources",
    paths: ["/.well-known/ard.json", "/.well-known/ard"],
    accept: "application/json",
    format: "json",
  },
  {
    id: "ucp",
    label: "Commerce profile",
    paths: ["/.well-known/ucp"],
    accept: "application/json",
    format: "json",
  },
];

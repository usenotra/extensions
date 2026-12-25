/**
 * Request headers for the markdown checks, the same ones Agentside's checker sends
 * (github.com/usenotra/agentside, packages/agentside/src/check.ts).
 */
export const markdownTwinAccept = "text/markdown, text/plain;q=0.9, */*;q=0.1";
export const markdownOnlyAccept = "text/markdown";

/**
 * Next.js lists this request header in the Vary of every App Router page, so it shows that Next.js
 * wrote the header. Unlike `X-Powered-By` and `/_next/` paths, sites can't turn it off.
 */
export const nextjsVaryField = "next-router-state-tree";

/**
 * Since 15.5, Next.js sets Vary on App Router pages with `setHeader`, which drops the values from
 * next.config, a proxy or middleware (github.com/vercel/next.js/issues/85999).
 */
export const nextjsVaryHint =
  "Since version 15.5, Next.js replaces the Vary header you set on a page. A proxy or CDN in front of the app can add Accept back.";

export const markdownTypes: readonly string[] = ["text/markdown", "text/x-markdown"];

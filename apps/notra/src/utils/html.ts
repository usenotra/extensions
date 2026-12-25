import { Predicate } from "effect";
import type { JsonLdNode } from "../types/checks.ts";

export const looksLikeHtml = (text: string): boolean =>
  /^\s*(<!doctype html|<html|<head|<body)/i.test(text);

/** Every node in a JSON-LD value: arrays and `@graph` are flattened, nested nodes are kept. */
export const jsonLdNodes = (value: unknown): JsonLdNode[] => {
  if (Array.isArray(value)) {
    return value.flatMap(jsonLdNodes);
  }
  if (!Predicate.isObject(value)) {
    return [];
  }
  // Nested nodes (an Article's author, a Product's offers) count as nodes too.
  const children = Object.entries(value)
    .filter(([key]) => key !== "@context" && key !== "@type")
    .flatMap(([, child]) => jsonLdNodes(child));
  return [value, ...children];
};

/** A node's `@type` values. */
export const nodeTypes = (node: JsonLdNode): string[] => {
  const type = node["@type"];
  if (typeof type === "string") {
    return [type];
  }
  return Array.isArray(type) ? type.filter((value) => typeof value === "string") : [];
};

/** The parsed JSON-LD blocks of a document, and how many don't parse. */
export const parseJsonLd = (
  doc: Document,
): { nodes: JsonLdNode[]; blocks: number; invalid: number } => {
  const scripts = [...doc.querySelectorAll('script[type="application/ld+json"]')];
  let invalid = 0;
  const nodes = scripts.flatMap((script) => {
    try {
      const value: unknown = JSON.parse(script.textContent ?? "");
      return jsonLdNodes(value);
    } catch {
      invalid += 1;
      return [];
    }
  });
  return { nodes, blocks: scripts.length, invalid };
};

/** Schema.org types declared in a document's JSON-LD, plus how many blocks don't parse. */
export const jsonLdTypes = (doc: Document): { types: string[]; invalid: number } => {
  const { nodes, invalid } = parseJsonLd(doc);
  return { types: [...new Set(nodes.flatMap(nodeTypes))], invalid };
};

/** Same-origin paths linked from the page's navigation, without trailing slashes. */
export const navPaths = (doc: Document, pageUrl: string): string[] => {
  const { origin } = new URL(pageUrl);
  const paths = [
    ...doc.querySelectorAll("nav a[href], header a[href], [role=navigation] a[href]"),
  ].flatMap((anchor) => {
    try {
      const url = new URL(anchor.getAttribute("href") ?? "", pageUrl);
      return url.origin === origin ? [url.pathname.replace(/\/$/, "") || "/"] : [];
    } catch {
      return [];
    }
  });
  return [...new Set(paths)];
};

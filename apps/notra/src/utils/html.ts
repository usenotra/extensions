import { Predicate } from "effect";

export const looksLikeHtml = (text: string): boolean =>
  /^\s*(<!doctype html|<html|<head|<body)/i.test(text);

/** Schema.org types declared in a document's JSON-LD, plus how many blocks don't parse. */
export const jsonLdTypes = (doc: Document): { types: string[]; invalid: number } => {
  const types = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!Predicate.isObject(node)) {
      return;
    }
    const record = node as Record<string, unknown>;
    const type = record["@type"];
    for (const value of Array.isArray(type) ? type : type === undefined ? [] : [type]) {
      types.add(String(value));
    }
    // Nested nodes (an Article's author, a Product's offers) declare types too.
    for (const [key, value] of Object.entries(record)) {
      if (key !== "@context" && key !== "@type") {
        visit(value);
      }
    }
  };
  let invalid = 0;
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      visit(JSON.parse(script.textContent ?? ""));
    } catch {
      invalid += 1;
    }
  }
  return { types: [...types], invalid };
};

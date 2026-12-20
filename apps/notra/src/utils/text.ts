import { blockTags, nonTextSelector } from "../constants/html.ts";

const blockSet = new Set(blockTags);

const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : null;

/** Splits text into words, CJK included. */
export const words = (text: string): string[] => {
  if (!segmenter) {
    return text.split(/\s+/).filter(Boolean);
  }
  const out: string[] = [];
  for (const { segment, isWordLike } of segmenter.segment(text)) {
    if (isWordLike) {
      out.push(segment);
    }
  }
  return out;
};

/**
 * Text a non-rendering crawler can read under `root`: everything but code and media, one line
 * per block element. `extraSelector` removes more (the rendered page drops <noscript>).
 */
export const extractText = (root: Element | null | undefined, extraSelector = ""): string => {
  if (!root) {
    return "";
  }
  const clone = root.cloneNode(true) as Element;
  clone
    .querySelectorAll(extraSelector ? `${nonTextSelector}, ${extraSelector}` : nonTextSelector)
    .forEach((node) => node.remove());
  let out = "";
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        out += (child.nodeValue ?? "").replace(/\s+/g, " ");
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const block = blockSet.has((child as Element).localName);
        out += block ? "\n" : "";
        walk(child);
        out += block ? "\n" : "";
      }
    }
  };
  walk(clone);
  return out
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
};

// Chinese, Japanese and Korean words are mostly one or two characters, so the length rule that
// skips "a", "of" and "to" only applies to other scripts.
const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Share of `rendered`'s vocabulary (words over 2 letters, any CJK word) that also appears in `raw`. */
export const vocabularyCoverage = (raw: readonly string[], rendered: readonly string[]): number => {
  const vocabulary = (list: readonly string[]) =>
    new Set(
      list.map((word) => word.toLowerCase()).filter((word) => word.length > 2 || cjk.test(word)),
    );
  const renderedVocab = vocabulary(rendered);
  const rawVocab = vocabulary(raw);
  // With no visible words there's nothing the HTML could be missing.
  if (!renderedVocab.size) {
    return 1;
  }
  let shared = 0;
  for (const word of renderedVocab) {
    if (rawVocab.has(word)) {
      shared += 1;
    }
  }
  return shared / renderedVocab.size;
};

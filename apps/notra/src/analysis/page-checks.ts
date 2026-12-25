import { descriptiveLinkTarget } from "../constants/checks.ts";
import type { Level } from "../types/crawler.ts";
import type { PageFacts } from "../types/checks.ts";
import type { PageCheck } from "../types/report.ts";
import { joinList, percent, plural } from "../utils/format.ts";
import { scoreLevel } from "../utils/score.ts";

const check = (
  id: PageCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): PageCheck => ({ id, label, level, message });

const headingSkips = (levels: readonly number[]) =>
  levels.filter((level, index) => index > 0 && level > (levels[index - 1] ?? 1) + 1).length;

const structure = (facts: PageFacts): PageCheck => {
  const issues: string[] = [];
  let score = 4;
  if (facts.h1.length === 0) {
    issues.push("no H1");
    score -= 1.5;
  } else if (facts.h1.length > 1) {
    issues.push(`${facts.h1.length} H1s`);
    score -= 0.5;
  }
  const skips = headingSkips(facts.headingLevels);
  if (skips) {
    issues.push(plural(skips, "skipped heading level"));
    score -= Math.min(1, skips * 0.25);
  }
  if (!facts.hasMain) {
    issues.push("no <main> landmark");
    score -= 1;
  }
  if (!facts.hasNav) {
    issues.push("no <nav> landmark");
    score -= 0.5;
  }
  return issues.length
    ? check(
        "structure",
        "Document structure",
        scoreLevel(score, 4),
        `The page has ${joinList(issues)}.`,
      )
    : check(
        "structure",
        "Document structure",
        "ok",
        "The page has one H1, no skipped heading levels, and both <main> and <nav> landmarks.",
      );
};

const links = (facts: PageFacts): PageCheck => {
  if (!facts.labelledLinks) {
    return check("links", "Link text", null, "The page has no links with text to check.");
  }
  const share = 1 - facts.genericLinks.length / facts.labelledLinks;
  const summary = `${percent(share)} of ${plural(facts.labelledLinks, "link")} say where they go`;
  if (share >= descriptiveLinkTarget) {
    return check("links", "Link text", "ok", `${summary}.`);
  }
  const examples = [...new Set(facts.genericLinks.map((label) => `"${label}"`))].slice(0, 3);
  return check(
    "links",
    "Link text",
    scoreLevel(share, 1),
    `${summary}, but labels like ${joinList(examples)} are vague.`,
  );
};

/** Whether the navigation a browser shows is also in the HTML crawlers get. */
const navigation = (facts: PageFacts, renderedNav: readonly string[]): PageCheck => {
  const label = "Navigation without JavaScript";
  const raw = new Set([...facts.navLinks, ...facts.internalPaths]);
  if (!renderedNav.length) {
    if (facts.navLinks.length >= 3) {
      return check(
        "nav",
        label,
        "ok",
        `The HTML has ${plural(facts.navLinks.length, "navigation link")}.`,
      );
    }
    return facts.internalPaths.length >= 5
      ? check(
          "nav",
          label,
          "warn",
          `The HTML has ${plural(facts.internalPaths.length, "internal link")}, but none of them are in <nav> or <header>.`,
        )
      : facts.internalPaths.length
        ? check(
            "nav",
            label,
            "block",
            `The HTML has only ${plural(facts.internalPaths.length, "internal link")}, so crawlers can't move around the site.`,
          )
        : check("nav", label, null, "The page links to no other pages on the site.");
  }
  const missing = renderedNav.filter((path) => !raw.has(path));
  const share = 1 - missing.length / renderedNav.length;
  const summary = `${renderedNav.length - missing.length} of ${plural(renderedNav.length, "navigation link")} are in the HTML`;
  return share >= 0.9
    ? check("nav", label, "ok", `${summary}.`)
    : check(
        "nav",
        label,
        scoreLevel(share, 1),
        `${summary}, and JavaScript adds the rest, such as ${joinList(missing.slice(0, 4))}.`,
      );
};

const controls = (facts: PageFacts): PageCheck => {
  const label = "Labelled controls";
  const parts = [
    {
      total: facts.controls,
      missing: facts.unnamedControls,
      issue: "links or buttons have no name",
    },
    { total: facts.inputs, missing: facts.unlabeledInputs, issue: "form fields have no label" },
    { total: facts.images, missing: facts.imagesMissingAlt, issue: "images have no alt attribute" },
  ].filter((part) => part.total > 0);
  if (!parts.length) {
    return check("controls", label, null, "The HTML has no links, buttons or form fields.");
  }
  const score =
    parts.reduce((sum, part) => sum + Math.max(0, 1 - part.missing / part.total), 0) / parts.length;
  const issues = parts
    .filter((part) => part.missing > 0)
    .map((part) => `${Math.min(part.missing, part.total)} of ${part.total} ${part.issue}`);
  if (!issues.length) {
    return check(
      "controls",
      label,
      "ok",
      "Every link, button and field has a name, and every image has alt text.",
    );
  }
  return check(
    "controls",
    label,
    score >= 0.95 ? "warn" : scoreLevel(score, 1),
    `${joinList(issues)}.`,
  );
};

const dates = (facts: PageFacts): PageCheck => {
  const label = "Article date";
  if (!facts.articleLike) {
    return check("dates", label, null, "This doesn't look like an article.");
  }
  return facts.hasDate
    ? check("dates", label, "ok", "The article publishes a date.")
    : check(
        "dates",
        label,
        "block",
        "The article has no date, so add datePublished to the JSON-LD, an article:published_time tag or a <time datetime> element.",
      );
};

/** Agent Ready's checks on the page's own HTML. */
export const pageChecks = (facts: PageFacts, renderedNav: readonly string[]): PageCheck[] => [
  structure(facts),
  links(facts),
  navigation(facts, renderedNav),
  controls(facts),
  dates(facts),
];

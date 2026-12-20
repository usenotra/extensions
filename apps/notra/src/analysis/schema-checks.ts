import { genericSchemaTypes, openGraphTags, organizationTypePattern } from "../constants/checks.ts";
import type { Level } from "../types/crawler.ts";
import type { JsonLdNode, PageFacts } from "../types/checks.ts";
import type { SchemaCheck } from "../types/report.ts";
import { joinList, plural } from "../utils/format.ts";
import { nodeTypes } from "../utils/html.ts";
import { scoreLevel } from "../utils/score.ts";

const check = (
  id: SchemaCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): SchemaCheck => ({ id, label, level, message });

const isOrganization = (node: JsonLdNode) =>
  nodeTypes(node).some((type) => organizationTypePattern.test(type));

const jsonLd = (facts: PageFacts): SchemaCheck => {
  const label = "JSON-LD";
  const { jsonLdBlocks: blocks, jsonLdErrors: errors } = facts;
  if (!blocks) {
    return check("json-ld", label, "block", "The page has no JSON-LD.");
  }
  const types = [...new Set(facts.jsonLd.flatMap(nodeTypes))];
  if (!errors) {
    return check(
      "json-ld",
      label,
      "ok",
      `${blocks === 1 ? "The JSON-LD block parses" : `${blocks === 2 ? "Both" : `All ${blocks}`} JSON-LD blocks parse`}${types.length ? ` and ${blocks === 1 ? "declares" : "declare"} ${joinList(types.slice(0, 5))}` : ""}.`,
    );
  }
  return check(
    "json-ld",
    label,
    errors === blocks ? "block" : "warn",
    `${errors} of ${plural(blocks, "JSON-LD block")} ${errors === 1 ? "doesn't" : "don't"} parse, and engines ignore a broken block entirely.`,
  );
};

const pageType = (facts: PageFacts, isHome: boolean): SchemaCheck => {
  const label = "Page type";
  const specific = [
    ...new Set(facts.jsonLd.flatMap(nodeTypes).filter((type) => !genericSchemaTypes.has(type))),
  ];
  if (specific.length) {
    return check(
      "page-type",
      label,
      "ok",
      `The JSON-LD declares ${joinList(specific.slice(0, 4))}.`,
    );
  }
  if (isHome) {
    return check("page-type", label, null, "Home pages don't need a content type.");
  }
  return check(
    "page-type",
    label,
    facts.jsonLd.length ? "warn" : "block",
    "The page declares no content type, such as Article, Product, FAQPage or SoftwareApplication.",
  );
};

/** Whether the brand is one entity other nodes point at, with links to its profiles. */
const entity = (facts: PageFacts): SchemaCheck => {
  const label = "Brand entity";
  const organization = facts.jsonLd.find(isOrganization);
  if (!organization) {
    return check(
      "entity",
      label,
      "block",
      "The page has no Organization node to describe the brand, which many sites only put on their home page.",
    );
  }
  const id = typeof organization["@id"] === "string" ? organization["@id"] : "";
  // A reference is a node that holds nothing but the @id.
  const referenced =
    Boolean(id) &&
    facts.jsonLd.some(
      (node) => node !== organization && node["@id"] === id && Object.keys(node).length === 1,
    );
  const sameAs = Array.isArray(organization.sameAs)
    ? organization.sameAs.length
    : organization.sameAs
      ? 1
      : 0;
  const missing = [
    id ? "" : "an @id on the Organization",
    !id || referenced ? "" : "a node that references that @id",
    sameAs ? "" : "sameAs profile links",
  ].filter(Boolean);
  return missing.length
    ? check(
        "entity",
        label,
        scoreLevel(3 - missing.length, 3),
        `The JSON-LD is missing ${joinList(missing)}.`,
      )
    : check(
        "entity",
        label,
        "ok",
        `Other nodes reference the Organization's @id, and sameAs lists ${plural(sameAs, "profile")}.`,
      );
};

const organization = (facts: PageFacts): SchemaCheck => {
  const label = "Organization details";
  const node = facts.jsonLd.find(isOrganization);
  if (!node) {
    return check("organization", label, null, "The page has no Organization node.");
  }
  const missing = [
    node.contactPoint || node.email || node.telephone ? "" : "contactPoint",
    node.address ? "" : "address",
    node.logo ? "" : "logo",
    node.sameAs ? "" : "sameAs",
  ].filter(Boolean);
  return missing.length
    ? check(
        "organization",
        label,
        scoreLevel(4 - missing.length, 4),
        `The Organization node is missing ${joinList(missing)}.`,
      )
    : check("organization", label, "ok", "Contact details, address, logo and sameAs are all set.");
};

const openGraph = (facts: PageFacts): SchemaCheck => {
  const missing = openGraphTags.filter((tag) => !facts.meta[tag]);
  return missing.length
    ? check(
        "open-graph",
        "Open Graph",
        scoreLevel(openGraphTags.length - missing.length, openGraphTags.length),
        `The page is missing ${joinList(missing)}.`,
      )
    : check("open-graph", "Open Graph", "ok", `${joinList(openGraphTags)} are set.`);
};

/** Agent Ready's structured data checks. */
export const schemaChecks = (facts: PageFacts, url: string): SchemaCheck[] => [
  jsonLd(facts),
  pageType(facts, new URL(url).pathname === "/"),
  entity(facts),
  organization(facts),
  openGraph(facts),
];

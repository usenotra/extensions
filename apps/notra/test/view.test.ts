import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { views } from "../src/constants/views.ts";
import { isView } from "../src/utils/view.ts";

test("the stored view is only used when it's a tab the popup still has", () => {
  assert.equal(isView("markdown"), true);
  assert.equal(isView("removed-tab"), false);
  assert.equal(isView(undefined), false);
});

test("the sidebar has one tab per view, in the same order", () => {
  const html = readFileSync(new URL("../public/popup.html", import.meta.url), "utf8");
  const tabs = [...html.matchAll(/id="tab-([a-z-]+)"/g)].map(([, id]) => id);
  assert.deepEqual(tabs, [...views]);
});

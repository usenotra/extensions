import { test } from "node:test";
import assert from "node:assert/strict";
import { pendingLinkMaxAge } from "../src/constants/menu.ts";
import { isFreshPendingLink } from "../src/utils/pending-link.ts";

test("accepts a recent link from the context menu", () => {
  assert.equal(isFreshPendingLink({ url: "https://a.com/x", at: 1_000 }, 2_000), true);
});

test("ignores stale or malformed values", () => {
  assert.equal(isFreshPendingLink({ url: "https://a.com/x", at: 0 }, pendingLinkMaxAge + 1), false);
  assert.equal(isFreshPendingLink({ url: 1, at: 0 }, 0), false);
  assert.equal(isFreshPendingLink(null, 0), false);
  assert.equal(isFreshPendingLink("https://a.com/x", 0), false);
});

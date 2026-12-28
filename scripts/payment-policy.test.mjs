import test from "node:test";
import assert from "node:assert/strict";
import { classify, expired } from "../src/app/api/razorpay/policy.ts";

const list = (...statuses) => ({
  count: statuses.length,
  items: statuses.map((status, i) => ({ id: "p" + i, order_id: "o", status })),
});
test("five minutes from DB creation, inclusive", () => {
  assert.equal(expired(new Date(0).toISOString(), 299999), false);
  assert.equal(expired(new Date(0).toISOString(), 300000), true);
  assert.equal(expired("bad", 300001), false);
});
for (const [statuses, expected] of [
  [[], "expired"],
  [["failed"], "failed"],
  [["created"], "pending"],
  [["failed", "authorized"], "authorized"],
  [["failed", "created"], "pending"],
  [["failed", "captured"], "captured"],
  [["authorized", "captured"], "captured"],
  [["refunded"], "pending"],
  [["unknown"], "pending"],
])
  test("after five minutes: " + (statuses.join(",") || "no attempts"), () => {
    assert.equal(classify(list(...statuses), "o", true), expected);
  });
test("empty before deadline stays pending", () =>
  assert.equal(classify(list(), "o", false), "pending"));
test("never fail on incomplete or foreign provider records", () => {
  assert.throws(() => classify({}, "o", true));
  assert.throws(() => classify({ ...list("failed"), count: 2 }, "o", true));
  assert.throws(() => classify(list("failed"), "another", true));
});

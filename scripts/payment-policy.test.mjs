import test from "node:test";
import assert from "node:assert/strict";
import { classify, expired, remainingSeconds } from "../src/app/api/razorpay/policy.ts";

const list = (...statuses) => ({
  count: statuses.length,
  items: statuses.map((status, i) => ({ id: "p" + i, order_id: "o", status })),
});
test("two minutes from DB creation, inclusive", () => {
  assert.equal(expired(new Date(0).toISOString(), 119999), false);
  assert.equal(expired(new Date(0).toISOString(), 120000), true);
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
  test("after two minutes: " + (statuses.join(",") || "no attempts"), () => {
    assert.equal(classify(list(...statuses), "o", true), expected);
  });
test("empty before deadline reuses the existing intent", () =>
  assert.equal(classify(list(), "o", false), "unattempted"));
test("never fail on incomplete or foreign provider records", () => {
  assert.throws(() => classify({}, "o", true));
  assert.throws(() => classify({ ...list("failed"), count: 2 }, "o", true));
  assert.throws(() => classify(list("failed"), "another", true));
});

test("a retry never extends the original window", () => {
  const start = new Date(0).toISOString();
  assert.equal(remainingSeconds(start,0),120);
  assert.equal(remainingSeconds(start,93000),27);
  assert.equal(remainingSeconds(start,120000),0);
  assert.equal(remainingSeconds(start,124000),0);
  assert.throws(() => remainingSeconds("invalid"));
});
test("an unresolved debit cannot be retried inside the window", () => {
  assert.equal(classify(list("created"),"o",false),"pending");
  assert.equal(classify(list("failed","created"),"o",false),"pending");
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  inspectCustomerSession,
  missingCustomerRole,
} from "../src/app/api/auth/customer-session.ts";
function check(
  role,
  stored = role,
  id = "customer",
  email = "test@example.com",
  sub = id,
) {
  const payload = Buffer.from(JSON.stringify({ role, sub })).toString(
    "base64url",
  );
  return inspectCustomerSession(
    {
      access_token: "fixture." + payload + ".test",
      user: { id, email, role: stored },
    },
    "customer",
    "test@example.com",
  );
}
test("ordinary customer", () => assert.equal(check("authenticated"), "ready"));
test("legacy record must agree with session", () => {
  assert.equal(check("user"), "legacy");
  assert.equal(check("user", "authenticated"), "reject");
});
test("deny a different customer or email", () => {
  assert.equal(check("user", "user", "other"), "reject");
  assert.equal(
    check("user", "user", "customer", "other@example.com"),
    "reject",
  );
  assert.equal(
    check("user", "user", "customer", "test@example.com", "other"),
    "reject",
  );
});
test("never convert another role", () => {
  for (const role of ["anon", "service_role", "staff", "manager", "", null])
    assert.equal(check(role), "reject");
});
test("a failed profile query alone never triggers repair", () => {
  assert.equal(
    missingCustomerRole({
      code: "42704",
      message: 'role "user" does not exist',
    }),
    true,
  );
  assert.equal(
    missingCustomerRole({
      code: "42501",
      message: 'role "user" does not exist',
    }),
    false,
  );
  assert.equal(
    missingCustomerRole({
      code: "42704",
      message: 'role "staff" does not exist',
    }),
    false,
  );
  assert.equal(missingCustomerRole(null), false);
});

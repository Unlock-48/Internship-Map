import assert from "node:assert/strict";
import test from "node:test";
import { authorizeInternalApi, consumeInternalApiRateLimit, isInternalApiKeyValid } from "../src/lib/internal-api-auth";
import { internalCompanySchema, internalCompanySearchSchema, normalizeCompanyDomain } from "../src/lib/internal-company";

test("internal company input accepts safe records and rejects unsafe or oversized values", () => {
  const valid = internalCompanySchema.safeParse({
    name: "Example Company",
    website: "https://www.example.com/jobs",
    roles: ["Backend"]
  });
  assert.equal(valid.success, true);
  assert.equal(internalCompanySchema.safeParse({ name: "Example", website: "javascript:alert(1)" }).success, false);
  assert.equal(internalCompanySchema.safeParse({ name: "Example", website: "https://example.com", notes: "<b>text</b>" }).success, false);
  assert.equal(internalCompanySchema.safeParse({ name: "Example", website: "https://example.com", roles: Array(11).fill("Developer") }).success, false);
  assert.equal(internalCompanySearchSchema.safeParse(" ").success, false);
  assert.equal(normalizeCompanyDomain("https://www.Example.com/jobs"), "example.com");
});

test("internal API keys are compared safely and missing configuration is denied", () => {
  assert.equal(isInternalApiKeyValid("expected-key", "expected-key"), true);
  assert.equal(isInternalApiKeyValid("wrong", "expected-key"), false);
  assert.equal(isInternalApiKeyValid(null, "expected-key"), false);
  assert.deepEqual(authorizeInternalApi("key", undefined), {
    ok: false,
    status: 503,
    error: "Internal API is not configured"
  });
  assert.equal(authorizeInternalApi("wrong", "expected-key").status, 401);
});

test("internal API rate limit allows 30 requests per minute and resets at the window boundary", () => {
  const key = "test-rate-limit-key";
  for (let request = 0; request < 30; request += 1) {
    assert.equal(consumeInternalApiRateLimit(key, 1_000), true);
  }
  assert.equal(consumeInternalApiRateLimit(key, 1_000), false);
  assert.equal(consumeInternalApiRateLimit(key, 61_000), true);
});

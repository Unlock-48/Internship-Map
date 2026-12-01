import assert from "node:assert/strict";
import test from "node:test";
import { InternshipApiClient } from "../dist/api-client.js";
import { addCompanyInput, searchCompanyInput } from "../dist/schemas.js";

test("company tools validate required fields and safe website protocols", () => {
  assert.equal(searchCompanyInput.safeParse({ query: "Acme" }).success, true);
  assert.equal(searchCompanyInput.safeParse({ query: " " }).success, false);
  assert.equal(addCompanyInput.safeParse({ name: "Acme Co", website: "https://acme.example" }).success, true);
  assert.equal(addCompanyInput.safeParse({ name: "Acme Co", website: "javascript:alert(1)" }).success, false);
  assert.equal(addCompanyInput.safeParse({ name: "Acme Co", website: "https://acme.example", notes: "<script>x</script>" }).success, false);
  assert.equal(addCompanyInput.safeParse({ name: "A", website: "https://acme.example" }).success, false);
  assert.equal(addCompanyInput.safeParse({ name: "A".repeat(151), website: "https://acme.example" }).success, false);
});

test("API client sends scoped key and returns successful JSON", async () => {
  let requestUrl;
  let requestOptions;
  const api = new InternshipApiClient("https://internships.example", "scoped-test-key", async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  });

  assert.deepEqual(await api.searchCompanies("Acme"), { data: [] });
  assert.equal(new URL(requestUrl).searchParams.get("q"), "Acme");
  assert.equal(requestOptions.headers["x-api-key"], "scoped-test-key");
  assert.equal(requestOptions.signal.aborted, false);
});

test("API client surfaces HTTP errors and enforces the request timeout", async () => {
  const failedApi = new InternshipApiClient("https://internships.example", "key", async () =>
    new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }));
  await assert.rejects(failedApi.searchCompanies("Acme"), /401.*Unauthorized/);

  const timeoutApi = new InternshipApiClient("https://internships.example", "key", (_url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
  await assert.rejects(timeoutApi.searchCompanies("Acme"), /timed out after 8 seconds/);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const {marker, sanitizeFeedback, similarity} = require("./process-feedback");

test("redacts common personal data and credentials", () => {
  const value = sanitizeFeedback(
    "Email me@example.com or call 0412 345 678; access_token=abc123",
  );
  assert.equal(value.includes("example.com"), false);
  assert.equal(value.includes("0412"), false);
  assert.equal(value.includes("abc123"), false);
});

test("keeps stable hidden markers", () => {
  assert.equal(marker("abc"), "report-feedback-id:abc");
});

test("finds strongly overlapping feedback", () => {
  assert.ok(similarity("map does not load after login", "Map does not load after login on iPhone") >= 0.72);
});

test("accepts the inclusive 72-hour window and rejects unknown or future dates", () => {
  const {withinReportWindow} = require("./process-feedback");
  const now = Date.parse("2026-12-13T00:00:00Z");
  for (const delta of [0, -72 * 3600000, -1]) {
    assert.ok(withinReportWindow(new Date(now + delta).toISOString(), now));
  }
  for (const time of [null, "Unknown", "2026-12-09T23:59:59.999Z", "2026-12-13T00:00:00.001Z"]) {
    assert.equal(withinReportWindow(time, now), false);
  }
});

test("checks closed and open issues beyond the first thousand", async (t) => {
  const {listIssues} = require("./process-feedback");
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    calls++;
    assert.ok(url.includes("state=all"));
    return {ok: true, json: async () => calls <= 10 ? Array(100).fill({}) : [{number: 218}]};
  });
  const issues = await listIssues();
  assert.equal(issues.at(-1).number, 218);
  assert.equal(calls, 11);
});

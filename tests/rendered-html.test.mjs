import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/") {
  const base = process.env.MATHTRACE_TEST_URL ?? "http://localhost:3000";
  return fetch(new URL(path, base), { headers: { accept: "text/html" } });
}

test("server renders the MathTrace application shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>MathTrace<\/title>/i);
  assert.match(html, /Preparing today’s trace/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

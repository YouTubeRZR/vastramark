// XSS regression tests against the real code in index.html. Run: node --test tests/xss.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const block = html.slice(html.indexOf("const LOOKALIKE"), html.indexOf("const lsGet"));
const clean = new Function(block + "return clean;")();

for (const attack of ['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', "');alert(1);//", "&#39;);alert(1);//", "&apos;+alert(1)+&apos;", "`${alert(1)}`", "a\\"])
  test(`neutralises ${attack}`, () => assert.doesNotMatch(clean(attack), /[<>"'`\\]|&#?\w+;/));
for (const url of ["javascript:alert(1)", "  JAVASCRIPT:alert(1)", "data:text/html,x", "data:image/svg+xml,x", "vbscript:x"])
  test(`blocks ${url}`, () => assert.equal(clean(url), ""));
test("keeps normal values", () => {
  for (const ok of ["https://images.unsplash.com/a.jpg?w=800&q=80", "data:image/png;base64,AAAA", "assets/zodiac/Front.png", "M.A.R.K Court Low", "#ff0000", "Tom & Jerry"])
    assert.equal(clean(ok), ok);
});
test("cleans nested data", () => assert.deepEqual(clean({ a: [{ name: "<b>" }], n: 5 }), { a: [{ name: "‹b›" }], n: 5 }));
test("page keeps its Content Security Policy", () => {
  for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) assert.ok(html.includes(rule), rule);
  assert.ok(!html.includes("'unsafe-eval'"));
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<script"));
});

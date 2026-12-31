// Injection checks. Run: node --test tests/injection.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const URL_ = "https://fnhvdukteoneifuwmwnc.supabase.co/rest/v1";
const KEY = "sb_publishable_x8RrkWEnVkNDEMCeEI9DHA_LQ1CODKj"; // public by design
const attacks = ["' or '1'='1", "'; drop table products; --", "x),or=(id.gt.0", "1 union select 1"];

for (const attack of attacks) {
  test(`search treats it as text: ${attack}`, async () => {
    const res = await fetch(`${URL_}/products?select=id&name=eq.${encodeURIComponent(attack)}`, { headers: { apikey: KEY } });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), []);
  });
  test(`private table stays closed: ${attack}`, async () => {
    const res = await fetch(`${URL_}/orders?ref=eq.${encodeURIComponent(attack)}`, { headers: { apikey: KEY } });
    assert.ok([401, 403].includes(res.status), `got ${res.status}`);
  });
}
test("the page builds no filter strings from variables", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /\.(or|filter|textSearch)\(\s*`[^`]*\$\{/);
  assert.doesNotMatch(html, /rest\/v1[^'"`\s]*\$\{/);
});

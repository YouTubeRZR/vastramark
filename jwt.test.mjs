// Token checks against the live project. Run: node --test tests/jwt.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const URL_ = "https://fnhvdukteoneifuwmwnc.supabase.co";
const KEY = "sb_publishable_x8RrkWEnVkNDEMCeEI9DHA_LQ1CODKj"; // public by design
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const claims = { iss: URL_ + "/auth/v1", aud: "authenticated", role: "authenticated", sub: "00000000-0000-4000-8000-000000000001", exp: 4102444800 };
const forged = {
  "unsigned (alg none)": `${b64({ alg: "none" })}.${b64(claims)}.`,
  "wrong algorithm (HS256)": `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.${"A".repeat(43)}`,
  "bad signature": `${b64({ alg: "ES256", typ: "JWT" })}.${b64(claims)}.${"A".repeat(86)}`,
  expired: `${b64({ alg: "ES256" })}.${b64({ ...claims, exp: 1 })}.${"A".repeat(86)}`,
  "wrong issuer": `${b64({ alg: "ES256" })}.${b64({ ...claims, iss: "https://evil.example" })}.${"A".repeat(86)}`,
};

test("signing keys are asymmetric only", async () => {
  const { keys } = await (await fetch(URL_ + "/auth/v1/.well-known/jwks.json")).json();
  assert.ok(keys.length > 0, "no public signing key");
  for (const k of keys) {
    assert.ok(["ES256", "RS256"].includes(k.alg), `unexpected ${k.alg}`);
    assert.ok(!k.d && !k.k, "private key material is public");
  }
});
for (const [name, token] of Object.entries(forged))
  for (const path of ["/rest/v1/orders?select=ref", "/functions/v1/create-order-ts"])
    test(`${name} token is refused by ${path.split("?")[0]}`, async () => {
      const res = await fetch(URL_ + path, { method: path.includes("functions") ? "POST" : "GET", headers: { apikey: KEY, Authorization: "Bearer " + token } });
      assert.ok([401, 403].includes(res.status), `got ${res.status}`);
    });

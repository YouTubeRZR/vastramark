// Unauthorized requests against the live API. Run: node --test tests/access.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const URL = "https://fnhvdukteoneifuwmwnc.supabase.co";
const KEY = "sb_publishable_x8RrkWEnVkNDEMCeEI9DHA_LQ1CODKj"; // public by design
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const forged = `${b64({ alg: "none" })}.${b64({ sub: "x", role: "authenticated", app_metadata: { role: "admin" } })}.x`;

const call = (path, { method = "GET", body, token, headers } = {}) =>
  fetch(URL + path, {
    method,
    headers: { apikey: KEY, "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body && JSON.stringify(body),
  });
const denied = (res) => assert.ok([401, 403].includes(res.status), `expected 401/403, got ${res.status}`);

test("public catalogue still loads", async () => assert.equal((await call("/rest/v1/products?select=id&limit=1")).status, 200));

for (const table of ["orders", "feedbacks", "subscribers", "user_data", "cod_limits"])
  test(`anonymous cannot read ${table}`, async () => denied(await call(`/rest/v1/${table}?select=*&limit=1`)));

test("anonymous cannot add a product", async () =>
  denied(await call("/rest/v1/products", { method: "POST", body: { name: "x", category: "x", price: 1 } })));
test("anonymous cannot edit orders", async () =>
  denied(await call("/rest/v1/orders?ref=eq.0", { method: "PATCH", body: { accepted: true } })));
test("anonymous cannot change stock", async () =>
  denied(await call("/rest/v1/rpc/adjust_stock", { method: "POST", body: { p_id: 1, p_delta: 1 } })));
test("forged admin token is rejected", async () => denied(await call("/rest/v1/orders?select=*", { token: forged })));

for (const fn of ["create-order-ts", "verify-payment-ts", "refund-payment", "order-email"])
  for (const [label, token] of [["no token", undefined], ["forged token", forged]])
    test(`${fn} rejects ${label}`, async () =>
      denied(await call(`/functions/v1/${fn}`, { method: "POST", token, body: { ref: "000000" } })));

test("webhook rejects a bad signature", async () => {
  const res = await call("/functions/v1/razorpay-webhook", { method: "POST", body: { event: "order.paid" }, headers: { "x-razorpay-signature": "0".repeat(64) } });
  assert.equal(res.status, 400);
});

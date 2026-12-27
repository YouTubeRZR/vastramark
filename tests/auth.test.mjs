// Sign-in, recovery and token replay checks. Run: node --test tests/auth.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const URL = "https://fnhvdukteoneifuwmwnc.supabase.co/auth/v1";
const KEY = "sb_publishable_x8RrkWEnVkNDEMCeEI9DHA_LQ1CODKj"; // public by design
const post = async (path, body) => {
  const res = await fetch(URL + path, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, text: await res.text() };
};
const refused = (r) => assert.ok(r.status >= 400 && r.status < 500, `expected a 4xx refusal, got ${r.status}`);
const captcha = (r) => { refused(r); assert.match(r.text, /captcha/i); };
const who = { email: "nobody@test.invalid", password: "Wrong-password-123" };

test("login needs CAPTCHA", async () => captcha(await post("/token?grant_type=password", who)));
test("registration needs CAPTCHA", async () => captcha(await post("/signup", who)));
test("account recovery needs CAPTCHA", async () => captcha(await post("/recover", { email: who.email })));
test("invented recovery link is refused", async () => refused(await post("/verify", { type: "recovery", token_hash: "0".repeat(56) })));
test("invented email code is refused", async () => refused(await post("/verify", { type: "email", email: who.email, token: "000000" })));
test("invented refresh token is refused", async () => refused(await post("/token?grant_type=refresh_token", { refresh_token: "invented-token" })));
test("admin user API is closed to the public key", async () => {
  const res = await fetch(URL + "/admin/users", { headers: { apikey: KEY } });
  assert.ok([401, 403].includes(res.status), `got ${res.status}`);
});

// File checks, run against the real code. Run: node --test tests/upload.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const cell = new Function("return " + html.match(/const csvCell = (.*);\n/)[1])();

for (const bad of ["=1+1", "+cmd", "-2", "@SUM(A1)", "\t=1"]) test(`CSV formula is neutralised: ${JSON.stringify(bad)}`, () => assert.ok(cell(bad).startsWith("\"'")));
test("normal CSV text is unchanged", () => assert.equal(cell('Men "Tee"'), '"Men ""Tee"""'));
test("customer upload no longer accepts SVG", () => assert.doesNotMatch(html.match(/<input id="customDesignFile"[^>]*>/)[0], /svg|image\/\*/));
test("browser never writes to storage directly", () => assert.doesNotMatch(html, /\.upload\(path/));

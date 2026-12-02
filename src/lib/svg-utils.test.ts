import test from "node:test";
import assert from "node:assert/strict";
import { extractValidSvg } from "./svg-utils.ts";

test("extractValidSvg extracts SVG even when preceded by empty ```xml\\n``` fence", () => {
  const raw = "```xml\n```\n<svg viewBox=\"0 0 24 24\"><path d=\"M0 0\"/></svg>";
  const svg = extractValidSvg(raw);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.endsWith("</svg>"));
});

test("extractValidSvg extracts SVG inside standard or unclosed xml/svg fences", () => {
  const closed = "```xml\n<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"10\"/></svg>\n```";
  assert.ok(extractValidSvg(closed).includes("<circle"));

  const unclosed = "```svg\n<svg viewBox=\"0 0 24 24\"><rect width=\"10\" height=\"10\"/></svg>";
  assert.ok(extractValidSvg(unclosed).includes("<rect"));
});

test("extractValidSvg auto-closes truncated SVG and strips scripts", () => {
  const truncated = "<svg viewBox=\"0 0 24 24\"><script>alert(1)</script><path d=\"M1 1\"/>";
  const result = extractValidSvg(truncated);
  assert.ok(!result.includes("<script"));
  assert.ok(result.endsWith("</svg>"));
});

test("extractValidSvg throws on non-SVG output", () => {
  assert.throws(() => extractValidSvg("```xml\n```"), /valid SVG markup/);
});

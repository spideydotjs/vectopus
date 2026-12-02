import test from "node:test";
import assert from "node:assert/strict";
import {
  listSvgCollections,
  searchSvgIcons,
  getSvgIconById,
  findBestBaseIconForPrompt,
} from "./svg-collections.ts";

test("listSvgCollections loads all 5 icon collections", () => {
  const cols = listSvgCollections();
  assert.equal(cols.length, 5);
  const ids = cols.map((c) => c.id);
  assert.deepEqual(ids, ["lucide", "tabler", "heroicons", "ph", "simple-icons"]);
  for (const col of cols) {
    assert.ok(col.count > 1000, `Expected >1000 icons in ${col.id}, got ${col.count}`);
  }
});

test("searchSvgIcons searches across all collections and filters by collection", () => {
  const all = searchSvgIcons({ query: "rocket", collection: "all", limit: 20 });
  assert.ok(all.items.length > 1);
  assert.ok(all.totalMatched >= all.items.length);

  const tablerOnly = searchSvgIcons({ query: "rocket", collection: "tabler", limit: 10 });
  assert.ok(tablerOnly.items.length > 0);
  assert.ok(tablerOnly.items.every((item) => item.collection === "tabler"));
});

test("getSvgIconById returns valid standalone SVG markup", () => {
  const icon = getSvgIconById("lucide", "rocket", 128);
  assert.ok(icon);
  assert.equal(icon.id, "lucide:rocket");
  assert.ok(icon.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(icon.svg.includes('viewBox="0 0 24 24"'));
  assert.ok(icon.svg.endsWith("</svg>"));
});

test("findBestBaseIconForPrompt extracts keywords and finds matching base SVG", () => {
  const icon = findBestBaseIconForPrompt("Create a glowing cyberpunk rocket badge icon with neon gradient");
  assert.ok(icon);
  assert.ok(icon.name.includes("rocket"));
});

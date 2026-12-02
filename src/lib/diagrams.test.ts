import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanMermaidCode,
  autoRepairMermaid,
  extractFlowchartNodes,
  SAMPLE_DIAGRAMS,
} from "./diagrams.ts";

test("cleanMermaidCode extracts diagram from markdown fence and normalizes syntax", () => {
  const rawInput = `Here is the diagram:
\`\`\`mermaid
flowchart TD
  A([ "Start" ]) --> B[ "Process" ]
  B --> C(( "End" ))
\`\`\`
Hope this helps!`;

  const cleaned = cleanMermaidCode(rawInput);
  assert.ok(cleaned.startsWith("flowchart TD"));
  assert.ok(cleaned.includes('A(["Start"])'));
  assert.ok(cleaned.includes('B["Process"]'));
  assert.ok(cleaned.includes('C(("End"))'));
  assert.ok(!cleaned.includes("Here is the diagram"));
});

test("autoRepairMermaid converts problematic brackets into safe shapes", () => {
  const problematic = `flowchart TD
  Node1([ "Welcome" ]) --> Node2[ "Action" ]`;

  const repaired = autoRepairMermaid(problematic);
  assert.ok(repaired.includes('Node1["Welcome"]'));
  assert.ok(repaired.includes('Node2["Action"]'));
});

test("extractFlowchartNodes extracts unique node IDs and labels", () => {
  const code = SAMPLE_DIAGRAMS.flowcharts[0].code;
  const nodes = extractFlowchartNodes(code);
  assert.ok(nodes.length > 0);
  assert.ok(nodes.some((n) => n.id === "Start"));
});

/**
 * Extracts valid standalone <svg>...</svg> XML from an LLM response, handling
 * empty/malformed markdown fences (e.g. ```xml\n``` followed by <svg>),
 * unclosed fences, or raw SVG output.
 */
export function extractValidSvg(responseText: string): string {
  if (!responseText || typeof responseText !== "string") {
    throw new Error("AI API returned an empty response. Please try again.");
  }

  // Strip markdown fence lines so stray ```xml / ``` blocks never hide the <svg>
  const stripped = responseText
    .replace(/```(?:xml|svg|html)?/gi, "")
    .replace(/```/g, "")
    .trim();

  const fullMatch = stripped.match(/<svg\b[\s\S]*<\/svg>/i);
  if (fullMatch) {
    return sanitizeSvgMarkup(fullMatch[0]);
  }

  // If the model started an <svg> block but got cut off right before </svg>
  const openMatch = stripped.match(/<svg\b[\s\S]*/i);
  if (openMatch && openMatch[0].includes(">")) {
    return sanitizeSvgMarkup(`${openMatch[0].trim()}</svg>`);
  }

  throw new Error("AI API did not return valid SVG markup. Please try again.");
}

function sanitizeSvgMarkup(svg: string): string {
  let clean = svg.replace(/<script[\s\S]*?<\/script>/gi, "").trim();
  if (!/xmlns\s*=/i.test(clean)) {
    clean = clean.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return clean;
}

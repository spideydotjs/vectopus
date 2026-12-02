import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export type SvgCollectionId = "lucide" | "tabler" | "heroicons" | "ph" | "simple-icons";

export interface SvgCollectionInfo {
  id: SvgCollectionId;
  label: string;
  description: string;
  license: string;
  count: number;
}

export interface SvgIconItem {
  id: string; // e.g. "lucide:rocket"
  collection: SvgCollectionId;
  collectionLabel: string;
  name: string;
  width: number;
  height: number;
  svg: string;
}

interface RawIconEntry {
  body: string;
  width?: number;
  height?: number;
}

interface RawIconifyJson {
  prefix: string;
  width?: number;
  height?: number;
  icons: Record<string, RawIconEntry>;
  aliases?: Record<string, { parent: string }>;
}

const COLLECTION_DEFS: Array<{
  id: SvgCollectionId;
  label: string;
  description: string;
  license: string;
  pkgPath: string;
}> = [
  {
    id: "lucide",
    label: "Lucide",
    description: "Crisp 24px stroke UI icons",
    license: "ISC",
    pkgPath: "@iconify-json/lucide/icons.json",
  },
  {
    id: "tabler",
    label: "Tabler",
    description: "Outline & filled interface icons",
    license: "MIT",
    pkgPath: "@iconify-json/tabler/icons.json",
  },
  {
    id: "heroicons",
    label: "Heroicons",
    description: "Tailwind UI outline & solid icons",
    license: "MIT",
    pkgPath: "@iconify-json/heroicons/icons.json",
  },
  {
    id: "ph",
    label: "Phosphor",
    description: "Multi-weight, duotone & fill icons",
    license: "MIT",
    pkgPath: "@iconify-json/ph/icons.json",
  },
  {
    id: "simple-icons",
    label: "Simple Icons",
    description: "Brand, developer & tech logos",
    license: "CC0-1.0",
    pkgPath: "@iconify-json/simple-icons/icons.json",
  },
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "with",
  "for",
  "in",
  "on",
  "to",
  "of",
  "make",
  "create",
  "generate",
  "design",
  "build",
  "icon",
  "svg",
  "vector",
  "logo",
  "style",
  "styled",
  "neon",
  "cyberpunk",
  "minimal",
  "minimalist",
  "flat",
  "modern",
  "gradient",
  "colorful",
  "dark",
  "light",
  "glow",
  "glowing",
  "rounded",
  "badge",
  "button",
  "blue",
  "pink",
  "purple",
  "cyan",
  "red",
  "green",
  "gold",
  "yellow",
  "orange",
  "white",
  "black",
  "please",
  "using",
  "update",
  "custom",
]);

interface LoadedCollection {
  id: SvgCollectionId;
  label: string;
  description: string;
  license: string;
  defaultWidth: number;
  defaultHeight: number;
  icons: Record<string, RawIconEntry>;
  names: string[];
}

const collectionCache = new Map<SvgCollectionId, LoadedCollection>();

function requireCollectionJson(id: SvgCollectionId): RawIconifyJson {
  switch (id) {
    case "lucide":
      return require("@iconify-json/lucide/icons.json") as RawIconifyJson;
    case "tabler":
      return require("@iconify-json/tabler/icons.json") as RawIconifyJson;
    case "heroicons":
      return require("@iconify-json/heroicons/icons.json") as RawIconifyJson;
    case "ph":
      return require("@iconify-json/ph/icons.json") as RawIconifyJson;
    case "simple-icons":
      return require("@iconify-json/simple-icons/icons.json") as RawIconifyJson;
  }
}

function loadCollection(id: SvgCollectionId): LoadedCollection {
  const cached = collectionCache.get(id);
  if (cached) return cached;

  const def = COLLECTION_DEFS.find((d) => d.id === id);
  if (!def) {
    throw new Error(`Unknown SVG collection: ${id}`);
  }

  const raw = requireCollectionJson(id);
  const loaded: LoadedCollection = {
    id: def.id,
    label: def.label,
    description: def.description,
    license: def.license,
    defaultWidth: raw.width ?? 24,
    defaultHeight: raw.height ?? 24,
    icons: raw.icons || {},
    names: Object.keys(raw.icons || {}),
  };

  collectionCache.set(id, loaded);
  return loaded;
}

export function listSvgCollections(): SvgCollectionInfo[] {
  return COLLECTION_DEFS.map((def) => {
    const col = loadCollection(def.id);
    return {
      id: def.id,
      label: def.label,
      description: def.description,
      license: def.license,
      count: col.names.length,
    };
  });
}

export function buildSvgMarkup(
  body: string,
  width: number,
  height: number,
  outputSize = 128
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${outputSize}" height="${outputSize}">${body}</svg>`;
}

export function getSvgIconById(
  collection: SvgCollectionId,
  name: string,
  outputSize = 128
): SvgIconItem | null {
  const col = loadCollection(collection);
  const entry = col.icons[name];
  if (!entry) return null;

  const width = entry.width ?? col.defaultWidth;
  const height = entry.height ?? col.defaultHeight;

  return {
    id: `${collection}:${name}`,
    collection,
    collectionLabel: col.label,
    name,
    width,
    height,
    svg: buildSvgMarkup(entry.body, width, height, outputSize),
  };
}

export interface SearchSvgOptions {
  query?: string;
  collection?: SvgCollectionId | "all";
  limit?: number;
  offset?: number;
}

export interface SearchSvgResult {
  items: SvgIconItem[];
  totalMatched: number;
  collections: SvgCollectionInfo[];
}

function scoreIconName(name: string, terms: string[], fullSlug: string): number {
  if (terms.length === 0) return 1;
  const lower = name.toLowerCase();
  if (lower === fullSlug) return 1000;
  if (lower.startsWith(fullSlug)) return 600 - lower.length;

  let score = 0;
  let matchedTerms = 0;
  const parts = lower.split("-");

  for (const term of terms) {
    if (parts.includes(term)) {
      score += 120;
      matchedTerms++;
    } else if (lower.includes(term)) {
      score += 60;
      matchedTerms++;
    }
  }

  if (matchedTerms === 0) return 0;
  if (matchedTerms === terms.length) {
    score += 300;
  }
  // Prefer cleaner/shorter base names (e.g. "rocket" over "rocket-launch-outline-20")
  score -= lower.length * 0.5;
  return score;
}

const FEATURED_QUERIES = [
  "rocket",
  "shield",
  "sparkles",
  "cpu",
  "cloud",
  "database",
  "bolt",
  "flame",
  "compass",
  "layers",
  "terminal",
  "github",
  "react",
  "python",
  "docker",
  "palette",
  "camera",
  "heart",
  "star",
  "crown",
];

export function searchSvgIcons(options: SearchSvgOptions = {}): SearchSvgResult {
  const { query = "", collection = "all", limit = 48, offset = 0 } = options;
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const safeOffset = Math.max(0, offset);

  const collections = listSvgCollections();
  const targetCollections: SvgCollectionId[] =
    collection === "all"
      ? COLLECTION_DEFS.map((d) => d.id)
      : COLLECTION_DEFS.some((d) => d.id === collection)
        ? [collection]
        : COLLECTION_DEFS.map((d) => d.id);

  const normalizedQuery = query.trim().toLowerCase();
  const terms = normalizedQuery
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const fullSlug = terms.join("-");

  const matches: Array<{
    score: number;
    collection: SvgCollectionId;
    name: string;
  }> = [];

  if (terms.length === 0) {
    // Showcase diverse curated icons across the selected collections
    for (const colId of targetCollections) {
      const col = loadCollection(colId);
      const seen = new Set<string>();
      for (const feat of FEATURED_QUERIES) {
        if (col.icons[feat] && !seen.has(feat)) {
          seen.add(feat);
          matches.push({ score: 500, collection: colId, name: feat });
        }
      }
      for (const name of col.names) {
        if (matches.length >= safeOffset + safeLimit * 3) break;
        if (!seen.has(name)) {
          seen.add(name);
          matches.push({ score: 1, collection: colId, name });
        }
      }
    }
  } else {
    for (const colId of targetCollections) {
      const col = loadCollection(colId);
      for (const name of col.names) {
        const score = scoreIconName(name, terms, fullSlug);
        if (score > 0) {
          matches.push({ score, collection: colId, name });
        }
      }
    }
    matches.sort((a, b) => b.score - a.score);
  }

  const sliced = matches.slice(safeOffset, safeOffset + safeLimit);
  const items: SvgIconItem[] = sliced
    .map((m) => getSvgIconById(m.collection, m.name))
    .filter((item): item is SvgIconItem => item !== null);

  return {
    items,
    totalMatched: matches.length,
    collections,
  };
}

/**
 * Extracts meaningful icon keywords from a natural-language prompt and finds
 * the closest matching base SVG icon across collections.
 */
export function findBestBaseIconForPrompt(
  prompt: string,
  collection: SvgCollectionId | "all" = "all"
): SvgIconItem | null {
  const words = prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const query = words.slice(0, 4).join(" ");
  const result = searchSvgIcons({ query, collection, limit: 1 });
  if (result.items.length > 0) {
    return result.items[0];
  }

  // Try individual keywords if combined search returned nothing
  for (const word of words) {
    const single = searchSvgIcons({ query: word, collection, limit: 1 });
    if (single.items.length > 0) {
      return single.items[0];
    }
  }

  // Fallback to a clean generic icon
  return getSvgIconById("lucide", "sparkles") || getSvgIconById("lucide", "shapes");
}

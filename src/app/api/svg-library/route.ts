import { NextRequest, NextResponse } from "next/server";
import {
  findBestBaseIconForPrompt,
  getSvgIconById,
  searchSvgIcons,
  type SvgCollectionId,
  type SvgIconItem,
} from "@/lib/svg-collections";
import { generateWithLlm } from "@/lib/llm";
import { checkRateLimit, llmConcurrencyLimiter } from "@/lib/rate-limit";
import { extractValidSvg } from "@/lib/svg-utils";

const VALID_COLLECTIONS = new Set<string>([
  "all",
  "lucide",
  "tabler",
  "heroicons",
  "ph",
  "simple-icons",
]);

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").slice(0, 100);
  const rawCol = searchParams.get("collection") || "all";
  const collection = (VALID_COLLECTIONS.has(rawCol) ? rawCol : "all") as SvgCollectionId | "all";
  const limit = parseInt(searchParams.get("limit") || "48", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  try {
    const result = searchSvgIcons({
      query,
      collection,
      limit: Number.isFinite(limit) ? limit : 48,
      offset: Number.isFinite(offset) ? offset : 0,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimitResult = checkRateLimit(`svg_gen_${clientIp}`, 20, 60000);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { success: false, error: "Rate limit exceeded. Please wait a minute before generating more SVGs." },
      { status: 429 }
    );
  }

  if (!llmConcurrencyLimiter.acquire()) {
    return NextResponse.json(
      { success: false, error: "Server is currently busy generating another SVG. Please try again shortly." },
      { status: 503 }
    );
  }

  let isStreamingResponse = false;

  try {
    const body = await req.json();
    const {
      iconId,
      collection = "all",
      prompt = "",
      stylePreset = "gradient",
      primaryColor = "#fc668f",
      secondaryColor = "#38bdf8",
      backgroundStyle = "none",
      stream = false,
      apiConfig,
    } = body;

    if (!iconId && (!prompt || typeof prompt !== "string" || !prompt.trim())) {
      return NextResponse.json(
        { success: false, error: "Select a base icon or enter a description to generate an SVG." },
        { status: 400 }
      );
    }

    if (typeof prompt === "string" && prompt.length > 1000) {
      return NextResponse.json(
        { success: false, error: "Prompt exceeds maximum allowed length of 1,000 characters." },
        { status: 400 }
      );
    }

    // 1. Resolve base SVG icon (explicit selection or auto-matched from prompt)
    let baseIcon: SvgIconItem | null = null;
    if (typeof iconId === "string" && iconId.includes(":")) {
      const [colPart, ...nameParts] = iconId.split(":");
      const namePart = nameParts.join(":");
      if (VALID_COLLECTIONS.has(colPart) && colPart !== "all" && namePart) {
        baseIcon = getSvgIconById(colPart as SvgCollectionId, namePart, 256);
      }
    }

    if (!baseIcon) {
      const safeCol = (VALID_COLLECTIONS.has(collection) ? collection : "all") as
        | SvgCollectionId
        | "all";
      baseIcon = findBestBaseIconForPrompt(String(prompt || "sparkles"), safeCol);
    }

    if (!baseIcon) {
      return NextResponse.json(
        { success: false, error: "Could not find a matching base SVG icon." },
        { status: 404 }
      );
    }

    // 2. Build customization instructions
    const styleGuides: Record<string, string> = {
      gradient: `Apply a vibrant linearGradient from ${primaryColor} to ${secondaryColor} in <defs> and use it on the main strokes or fills.`,
      neon: `Create a glowing cyberpunk neon aesthetic using ${primaryColor} and ${secondaryColor}, dark contrast backdrop or subtle <filter> glow in <defs>.`,
      duotone: `Apply a modern duotone vector style pairing ${primaryColor} (primary) and ${secondaryColor} (secondary accent with opacity="0.25" or layered fills).`,
      badge: `Place the vector inside a sleek rounded-square app icon container (rx="20%" or equivalent in the viewBox) with a subtle dark/gradient background and crisp ${primaryColor}/${secondaryColor} artwork.`,
      minimal: `Keep clean crisp monochrome or two-tone flat vector geometry using ${primaryColor}, removing unnecessary clutter while keeping sharp legibility.`,
    };

    const bgGuide =
      backgroundStyle === "rounded-dark"
        ? "Wrap the icon inside a sleek rounded-square dark badge (#0f172a) with a subtle border."
        : backgroundStyle === "circle-gradient"
          ? `Wrap the icon inside a circular badge filled with a subtle gradient of ${primaryColor} and ${secondaryColor}.`
          : "Keep a transparent background unless the user prompt asks for a container/badge.";

    const safePrompt = String(prompt || "Enhance and style this vector cleanly.").replace(/[`\\]/g, "");

    const userPrompt = `You are a world-class SVG icon and vector designer.
Take the following real base SVG from the "${baseIcon.collectionLabel}" collection ("${baseIcon.name}") and transform/update it according to the user's requirements.

Base SVG:
\`\`\`xml
${baseIcon.svg}
\`\`\`

Style Direction:
${styleGuides[stylePreset] || styleGuides.gradient}
${bgGuide}

User Requirements:
${safePrompt}

Strict Output Rules:
1. Preserve the recognizable silhouette/symbol of "${baseIcon.name}" while thoughtfully updating colors, gradients, stroke weights, badges, or decorative accents to fulfill the user's requirements.
2. Replace any "currentColor" with explicit hex colors or url(#gradient) references so the SVG renders identically standalone.
3. Ensure valid, self-contained SVG with xmlns="http://www.w3.org/2000/svg" and a proper viewBox.
4. Keep the SVG clean, compact, and free of scripts or external URLs.
5. Output ONLY the raw <svg>...</svg> markup with NO markdown code fences or commentary.`;

    const overrides =
      apiConfig && typeof apiConfig === "object"
        ? {
            provider: typeof apiConfig.provider === "string" ? apiConfig.provider : undefined,
            model: typeof apiConfig.model === "string" ? apiConfig.model : undefined,
            apiKey: typeof apiConfig.apiKey === "string" ? apiConfig.apiKey : undefined,
            baseUrl: typeof apiConfig.baseUrl === "string" ? apiConfig.baseUrl : undefined,
          }
        : undefined;

    const baseIconMeta = {
      id: baseIcon.id,
      name: baseIcon.name,
      collection: baseIcon.collection,
      collectionLabel: baseIcon.collectionLabel,
      svg: baseIcon.svg,
    };

    const systemPrompt =
      "You are an expert SVG vector graphics engineer. Output ONLY valid, compact, standalone <svg>...</svg> XML markup. Do NOT wrap output in markdown backticks.";

    if (stream === true) {
      isStreamingResponse = true;
      const encoder = new TextEncoder();

      const ndjsonStream = new ReadableStream({
        async start(controller) {
          const send = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          };

          try {
            send({ type: "meta", baseIcon: baseIconMeta });

            const llmResult = await generateWithLlm({
              prompt: userPrompt,
              system: systemPrompt,
              temperature: 0.25,
              maxTokens: 1536,
              overrides,
              onChunk: (delta, fullText) => {
                send({ type: "chunk", delta, fullText });
              },
            });

            const generatedSvg = extractValidSvg(llmResult.text);
            send({
              type: "done",
              success: true,
              svg: generatedSvg,
              baseIcon: baseIconMeta,
              provider: llmResult.provider,
              model: llmResult.model,
            });
          } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            console.error("SVG library stream error:", errorMsg);
            send({
              type: "error",
              success: false,
              error: errorMsg || "Failed to generate customized SVG.",
            });
          } finally {
            llmConcurrencyLimiter.release();
            controller.close();
          }
        },
      });

      return new Response(ndjsonStream, {
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const llmResult = await generateWithLlm({
      prompt: userPrompt,
      system: systemPrompt,
      temperature: 0.25,
      maxTokens: 1536,
      overrides,
    });

    const generatedSvg = extractValidSvg(llmResult.text);

    return NextResponse.json({
      success: true,
      svg: generatedSvg,
      baseIcon: baseIconMeta,
      provider: llmResult.provider,
      model: llmResult.model,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("SVG library AI generation error:", errorMsg);
    return NextResponse.json(
      {
        success: false,
        error: errorMsg || "Failed to generate customized SVG.",
      },
      { status: 500 }
    );
  } finally {
    if (!isStreamingResponse) {
      llmConcurrencyLimiter.release();
    }
  }
}

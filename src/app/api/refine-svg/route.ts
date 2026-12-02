import { NextRequest, NextResponse } from "next/server";
import { generateWithLlm } from "@/lib/llm";
import { checkRateLimit, llmConcurrencyLimiter } from "@/lib/rate-limit";
import { extractValidSvg } from "@/lib/svg-utils";

const MAX_SVG_BYTES = 250 * 1024; // 250KB

export async function POST(req: NextRequest) {
  // Rate limiting by client IP
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimitResult = checkRateLimit(`refine_${clientIp}`, 15, 60000);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { success: false, error: "Rate limit exceeded. Please wait a minute before requesting more refinements." },
      { status: 429 }
    );
  }

  // Concurrency check
  if (!llmConcurrencyLimiter.acquire()) {
    return NextResponse.json(
      { success: false, error: "Server is currently busy refining another graphic. Please try again in a few seconds." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const {
      svg,
      prompt = "Clean up paths, smooth contours, and harmonize colors.",
      preset = "smooth",
      apiConfig,
    } = body;

    if (!svg || typeof svg !== "string") {
      return NextResponse.json(
        { success: false, error: "SVG content is required for refinement." },
        { status: 400 }
      );
    }

    if (svg.length > MAX_SVG_BYTES) {
      return NextResponse.json(
        { success: false, error: "SVG exceeds the maximum allowed size (250KB) for AI refinement. Please simplify the SVG first." },
        { status: 413 }
      );
    }

    if (prompt && typeof prompt === "string" && prompt.length > 1000) {
      return NextResponse.json(
        { success: false, error: "Prompt exceeds maximum allowed length of 1,000 characters." },
        { status: 400 }
      );
    }

    // Preset guidance
    let presetGuidance = "";
    if (preset === "smooth") {
      presetGuidance =
        "Focus on smoothing noisy jagged raster edges into elegant, flowing vector bezier curves. Remove microscopic noise specks.";
    } else if (preset === "cyberpunk") {
      presetGuidance =
        "Apply a striking dark cyberpunk aesthetic: deep contrast, vibrant hot-pink, cyan, and purple linear/radial gradients, and glowing contours.";
    } else if (preset === "palette") {
      presetGuidance =
        "Harmonize the color palette into a cohesive, high-end modern brand palette with balanced shades and complementary highlights.";
    } else if (preset === "minimal") {
      presetGuidance =
        "Convert into a crisp, flat geometric minimalism. Simplify complex path clusters into iconic, bold vector shapes.";
    } else if (preset === "enhance") {
      presetGuidance =
        "Enhance vector clarity, add subtle depth, organize layers with semantic <g> elements, and optimize geometry.";
    }

    const safePrompt = String(prompt).replace(/[`\\]/g, "");
    const userPrompt = `You are a world-class SVG vector designer and graphics engineer.
You are tasked with refining and elevating this traced SVG image.

Refinement Style / Goal:
${presetGuidance}

User Instructions:
${safePrompt}

Original SVG:
\`\`\`xml
${svg.trim()}
\`\`\`

Strict Rules:
1. Retain the core recognizable subject and silhouette of the original graphic.
2. Clean up redundant, ragged, or noisy path fragments into clean vector paths.
3. Use modern SVG techniques (e.g. <defs>, <linearGradient>, <radialGradient>, clean fills, clean strokes) where appropriate.
4. Ensure the output is 100% VALID, self-contained SVG with xmlns="http://www.w3.org/2000/svg" and viewBox.
5. Return ONLY raw <svg>...</svg> XML markup with NO markdown backticks or commentary.`;

    const overrides =
      apiConfig && typeof apiConfig === "object"
        ? {
            provider: typeof apiConfig.provider === "string" ? apiConfig.provider : undefined,
            model: typeof apiConfig.model === "string" ? apiConfig.model : undefined,
            apiKey: typeof apiConfig.apiKey === "string" ? apiConfig.apiKey : undefined,
            baseUrl: typeof apiConfig.baseUrl === "string" ? apiConfig.baseUrl : undefined,
          }
        : undefined;

    const llmResult = await generateWithLlm({
      prompt: userPrompt,
      system:
        "You are an expert vector graphics engineer. Output ONLY valid, standalone <svg>...</svg> XML markup without markdown fences.",
      temperature: 0.2,
      overrides,
    });

    const responseText = llmResult.text;
    const usedModel = llmResult.model;
    const usedProvider = llmResult.provider;

    const refinedSvg = extractValidSvg(responseText);

    return NextResponse.json({
      success: true,
      refinedSvg,
      provider: usedProvider,
      model: usedModel,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("SVG refinement error:", errorMsg);

    return NextResponse.json(
      {
        success: false,
        error: errorMsg || "Failed to refine SVG with the configured AI API. Please check your API settings and try again.",
      },
      { status: 500 }
    );
  } finally {
    llmConcurrencyLimiter.release();
  }
}

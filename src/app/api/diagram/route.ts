import { NextRequest, NextResponse } from "next/server";
import { cleanMermaidCode } from "@/lib/diagrams";
import { checkLlmHealth, generateWithLlm, PROVIDER_MODELS } from "@/lib/llm";
import { checkRateLimit, llmConcurrencyLimiter } from "@/lib/rate-limit";

export async function GET() {
  const llmHealth = await checkLlmHealth();

  return NextResponse.json({
    provider: llmHealth.provider,
    model: llmHealth.model,
    isOnline: llmHealth.isOnline,
    hasModel: llmHealth.hasModel,
    models: llmHealth.models,
    providerModels: PROVIDER_MODELS,
    baseUrl: llmHealth.baseUrl,
    hasServerKey: llmHealth.hasApiKey,
    serverKeyMasked: llmHealth.keyMasked,
    statusMessage: llmHealth.statusMessage,
  });
}

export async function POST(req: NextRequest) {
  // Rate limiting by client IP
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimitResult = checkRateLimit(`diagram_${clientIp}`, 20, 60000);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { success: false, error: "Rate limit exceeded. Please wait a minute before generating more diagrams." },
      { status: 429 }
    );
  }

  // Concurrency check
  if (!llmConcurrencyLimiter.acquire()) {
    return NextResponse.json(
      { success: false, error: "Server is currently busy generating another diagram. Please try again in a few seconds." },
      { status: 503 }
    );
  }

  let isStreamingResponse = false;

  try {
    const body = await req.json();
    const {
      prompt,
      action = "generate",
      nodeToExpand,
      existingCode,
      orientation = "TD",
      complexity = "standard",
      compact = false,
      stream = false,
      apiConfig,
    } = body;

    // Validate inputs
    if (!prompt && action !== "expand_node") {
      return NextResponse.json(
        { success: false, error: "Prompt is required." },
        { status: 400 }
      );
    }

    if (prompt && typeof prompt === "string" && prompt.length > 2000) {
      return NextResponse.json(
        { success: false, error: "Prompt exceeds maximum allowed length of 2,000 characters." },
        { status: 400 }
      );
    }

    if (existingCode && typeof existingCode === "string" && existingCode.length > 50000) {
      return NextResponse.json(
        { success: false, error: "Existing diagram code exceeds size limit." },
        { status: 400 }
      );
    }

    const safeOrientation = ["TD", "TB", "LR", "RL", "BT"].includes(orientation) ? orientation : "TD";

    // Build the AI instruction prompt
    let userPrompt = "";

    if (action === "expand_node" && nodeToExpand) {
      const safeLabel = String(nodeToExpand.label || "").slice(0, 200).replace(/[<>\\]/g, "");
      const safeId = String(nodeToExpand.id || "").slice(0, 100).replace(/[^a-zA-Z0-9_-]/g, "");

      userPrompt = `You are a senior software and systems architect.
Given this existing Mermaid flowchart:
\`\`\`mermaid
${existingCode}
\`\`\`

Expand the step/node: "${safeLabel}" (id: ${safeId}).
Break down this step into a detailed, robust sub-process or subgraph with 3 to 5 internal steps, error handling, and decision branches.
Return the COMPLETE, UPDATED, VALID Mermaid flowchart (${safeOrientation}) code.
Requirements:
1. Start with 'flowchart ${safeOrientation}'.
2. Replace or enclose "${safeId}" inside a detailed subgraph or sequence.
3. Every node label must be enclosed in double quotes: id["Label"].
4. NEVER use emojis in node labels. Use clean, executive-ready technical wording.
5. Output ONLY the raw Mermaid code block. No explanations.`;
    } else {
      // Standard flowchart generation
      const safeUserPrompt = String(prompt || "").replace(/[`\\]/g, "");
      const pptGuide = compact
        ? "COMPACT PRESENTATION (PPT) MODE: Optimize for 16:9 slides. Keep node labels short and impactful (max 4-5 words per step). Maintain clear sequential flow that fits onto a single presentation slide without sprawling."
        : "";

      const complexityGuide =
        complexity === "overview"
          ? "Keep it high-level with 5 to 7 main stages."
          : complexity === "deep"
            ? "Provide a deep, production-grade architecture with subgraphs, validation steps, databases, caches, queues, and failure/retry paths."
            : "Provide a balanced, clear workflow with 8 to 12 steps including decision points and alternative paths.";

      userPrompt = `You are a principal systems architect and software engineer. Create a professional, clear Mermaid.js flowchart about:
"${safeUserPrompt}"

Flowchart orientation: ${safeOrientation}
${complexityGuide}
${pptGuide}

Strict Rules for Mermaid Flowchart:
1. Start with the line: 'flowchart ${safeOrientation}'
2. Use alphanumeric node IDs (e.g. Start, Auth, Check, DB, End).
3. Format nodes with quotes immediately adjacent to brackets without spaces:
   - Start(["Start Terminal"]) for start/end terminals.
   - Process["Operation Step"] for process steps.
   - Decision{"Decision Condition?"} for decisions.
   - Database[("Database / Store")] for storage.
4. CRITICAL: NEVER insert spaces between brackets and quotation marks. Write id["Text"], never id[ "Text" ].
5. ABSOLUTE REQUIREMENT: NEVER use any emojis or icons. Use clean, executive-ready, professional technical text.
6. Include conditional decision branches with clear edge labels: -->|Yes| NextStep and -->|No| FallbackStep.
7. Use subgraphs to organize sections (e.g. subgraph Auth ["1. Authentication"] ... end).
8. Ensure 100% valid Mermaid syntax that renders cleanly.
9. Output ONLY the Mermaid flowchart code. Do NOT include explanations.`;
    }

    const overrides =
      apiConfig && typeof apiConfig === "object"
        ? {
            provider: typeof apiConfig.provider === "string" ? apiConfig.provider : undefined,
            model: typeof apiConfig.model === "string" ? apiConfig.model : undefined,
            apiKey: typeof apiConfig.apiKey === "string" ? apiConfig.apiKey : undefined,
            baseUrl: typeof apiConfig.baseUrl === "string" ? apiConfig.baseUrl : undefined,
          }
        : undefined;

    const systemPrompt =
      "You are an expert diagram architect specializing in Mermaid.js flowcharts and clean software architectures. Output ONLY valid Mermaid flowchart syntax. No preamble or markdown outside code blocks.";

    if (stream === true) {
      isStreamingResponse = true;
      const encoder = new TextEncoder();

      const ndjsonStream = new ReadableStream({
        async start(controller) {
          const send = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          };

          try {
            const llmResult = await generateWithLlm({
              prompt: userPrompt,
              system: systemPrompt,
              temperature: 0.15,
              maxTokens: 1536,
              overrides,
              onChunk: (delta, fullText) => {
                send({ type: "chunk", delta, fullText });
              },
            });

            const cleanedCode = cleanMermaidCode(llmResult.text);
            send({
              type: "done",
              success: true,
              code: cleanedCode,
              raw: llmResult.text,
              typeName: "flowchart",
              provider: llmResult.provider,
              model: llmResult.model,
            });
          } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            console.error("Diagram stream generation error:", errorMsg);
            send({
              type: "error",
              success: false,
              error: errorMsg || "Failed to generate diagram.",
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
      temperature: 0.15,
      maxTokens: 1536,
      overrides,
    });

    const responseText = llmResult.text;
    const usedModel = llmResult.model;
    const usedProvider = llmResult.provider;

    const cleanedCode = cleanMermaidCode(responseText);

    return NextResponse.json({
      success: true,
      code: cleanedCode,
      raw: responseText,
      type: "flowchart",
      provider: usedProvider,
      model: usedModel,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("Diagram generation error:", errorMsg);

    return NextResponse.json(
      {
        success: false,
        error: errorMsg || "Failed to generate diagram. Please check your API configuration and try again.",
      },
      { status: 500 }
    );
  } finally {
    if (!isStreamingResponse) {
      llmConcurrencyLimiter.release();
    }
  }
}

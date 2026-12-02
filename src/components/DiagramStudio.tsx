"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import mermaid from "mermaid";
import {
  Workflow,
  Sparkles,
  Download,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RefreshCw,
  Sliders,
  AlertCircle,
  Sun,
  Moon,
  Presentation,
  Type,
  Cpu,
  X,
} from "lucide-react";
import {
  SAMPLE_DIAGRAMS,
  autoRepairMermaid,
  cleanMermaidCode,
  extractFlowchartNodes,
} from "@/lib/diagrams";
import { readNdjsonStream } from "@/lib/stream-client";

type FlowchartOrientation = "TD" | "LR";
type ComplexityLevel = "overview" | "standard" | "deep";

export type DiagramThemeId = "cyberpunk" | "matrix" | "sapphire" | "amber" | "monochrome";
export type DiagramColorMode = "dark" | "light";

export interface DiagramThemePalette {
  canvasBg: string;
  canvasDot: string;
  cardBg: string;
  border: string;
  hoverBorder: string;
  textColor: string;
  mutedText: string;
  nodeBkg: string;
  subgraphBkg: string;
  lineColor: string;
  accent: string;
}

export interface DiagramThemeConfig {
  id: DiagramThemeId;
  name: string;
  dotColor: string;
  accent: string;
  secondary: string;
  dark: DiagramThemePalette;
  light: DiagramThemePalette;
}

export const DIAGRAM_THEMES: Record<DiagramThemeId, DiagramThemeConfig> = {
  cyberpunk: {
    id: "cyberpunk",
    name: "Cyberpunk",
    dotColor: "#ec4899",
    accent: "#ec4899",
    secondary: "#06b6d4",
    dark: {
      canvasBg: "#09090b",
      canvasDot: "#27272a",
      cardBg: "#14141b",
      border: "#3f3f4e",
      hoverBorder: "#ec4899",
      textColor: "#f8fafc",
      mutedText: "#a1a1aa",
      nodeBkg: "#181824",
      subgraphBkg: "#101018",
      lineColor: "#71717a",
      accent: "#ec4899",
    },
    light: {
      canvasBg: "#faf7f9",
      canvasDot: "#e0d5db",
      cardBg: "#ffffff",
      border: "#d4c8d0",
      hoverBorder: "#ec4899",
      textColor: "#18181b",
      mutedText: "#52525b",
      nodeBkg: "#ffffff",
      subgraphBkg: "#fdf2f8",
      lineColor: "#64748b",
      accent: "#db2777",
    },
  },
  matrix: {
    id: "matrix",
    name: "Matrix Neon",
    dotColor: "#10b981",
    accent: "#10b981",
    secondary: "#34d399",
    dark: {
      canvasBg: "#060b07",
      canvasDot: "#17271b",
      cardBg: "#0c150e",
      border: "#1e3524",
      hoverBorder: "#10b981",
      textColor: "#dcfce7",
      mutedText: "#86efac",
      nodeBkg: "#121d14",
      subgraphBkg: "#0a120b",
      lineColor: "#4b5563",
      accent: "#10b981",
    },
    light: {
      canvasBg: "#f0fdf4",
      canvasDot: "#bbf7d0",
      cardBg: "#ffffff",
      border: "#dcfce7",
      hoverBorder: "#10b981",
      textColor: "#064e3b",
      mutedText: "#047857",
      nodeBkg: "#ffffff",
      subgraphBkg: "#f0fdf4",
      lineColor: "#64748b",
      accent: "#059669",
    },
  },
  sapphire: {
    id: "sapphire",
    name: "Cosmic Sapphire",
    dotColor: "#3b82f6",
    accent: "#3b82f6",
    secondary: "#38bdf8",
    dark: {
      canvasBg: "#070b19",
      canvasDot: "#16203a",
      cardBg: "#0e1830",
      border: "#1e293b",
      hoverBorder: "#38bdf8",
      textColor: "#f0f9ff",
      mutedText: "#7dd3fc",
      nodeBkg: "#122044",
      subgraphBkg: "#0b1528",
      lineColor: "#475569",
      accent: "#38bdf8",
    },
    light: {
      canvasBg: "#f0f9ff",
      canvasDot: "#bae6fd",
      cardBg: "#ffffff",
      border: "#e0f2fe",
      hoverBorder: "#0284c7",
      textColor: "#0c4a6e",
      mutedText: "#0369a1",
      nodeBkg: "#ffffff",
      subgraphBkg: "#f8fafc",
      lineColor: "#64748b",
      accent: "#0284c7",
    },
  },
  amber: {
    id: "amber",
    name: "Sunset Amber",
    dotColor: "#f59e0b",
    accent: "#f59e0b",
    secondary: "#f43f5e",
    dark: {
      canvasBg: "#120e0a",
      canvasDot: "#2c2014",
      cardBg: "#1e160f",
      border: "#3d2b17",
      hoverBorder: "#f59e0b",
      textColor: "#fef3c7",
      mutedText: "#fde68a",
      nodeBkg: "#281c12",
      subgraphBkg: "#1a120a",
      lineColor: "#52525b",
      accent: "#f59e0b",
    },
    light: {
      canvasBg: "#fffbeb",
      canvasDot: "#fde68a",
      cardBg: "#ffffff",
      border: "#fef3c7",
      hoverBorder: "#d97706",
      textColor: "#78350f",
      mutedText: "#b45309",
      nodeBkg: "#ffffff",
      subgraphBkg: "#fffbeb",
      lineColor: "#64748b",
      accent: "#d97706",
    },
  },
  monochrome: {
    id: "monochrome",
    name: "Monochrome Pro",
    dotColor: "#e4e4e7",
    accent: "#d4d4d8",
    secondary: "#a1a1aa",
    dark: {
      canvasBg: "#09090b",
      canvasDot: "#27272a",
      cardBg: "#18181b",
      border: "#3f3f46",
      hoverBorder: "#d4d4d8",
      textColor: "#fafafa",
      mutedText: "#a1a1aa",
      nodeBkg: "#27272a",
      subgraphBkg: "#151518",
      lineColor: "#52525b",
      accent: "#e4e4e7",
    },
    light: {
      canvasBg: "#ffffff",
      canvasDot: "#e4e4e7",
      cardBg: "#ffffff",
      border: "#e4e4e7",
      hoverBorder: "#18181b",
      textColor: "#09090b",
      mutedText: "#71717a",
      nodeBkg: "#ffffff",
      subgraphBkg: "#f4f4f5",
      lineColor: "#52525b",
      accent: "#18181b",
    },
  },
};

interface DiagramStudioProps {
  colorMode?: DiagramColorMode;
  onToggleColorMode?: (mode: DiagramColorMode) => void;
}

export function DiagramStudio({
  colorMode: externalColorMode,
  onToggleColorMode,
}: DiagramStudioProps = {}) {
  // Studio configuration states
  const [prompt, setPrompt] = useState<string>("");
  const [orientation, setOrientation] = useState<FlowchartOrientation>("TD");
  const [complexity, setComplexity] = useState<ComplexityLevel>("standard");
  const [activeTheme, setActiveTheme] = useState<DiagramThemeId>("cyberpunk");
  const [internalColorMode, setInternalColorMode] = useState<DiagramColorMode>("dark");
  const colorMode = externalColorMode ?? internalColorMode;

  const setColorMode = (update: DiagramColorMode | ((prev: DiagramColorMode) => DiagramColorMode)) => {
    const next = typeof update === "function" ? update(colorMode) : update;
    if (onToggleColorMode) {
      onToggleColorMode(next);
    } else {
      setInternalColorMode(next);
    }
  };

  const [isCompactPpt, setIsCompactPpt] = useState<boolean>(false);
  const [textSize, setTextSize] = useState<"normal" | "large" | "xlarge">("large");

  // Code states
  const [mermaidCode, setMermaidCode] = useState<string>(SAMPLE_DIAGRAMS.flowcharts[0].code);
  const [diagramTitle, setDiagramTitle] = useState<string>("E-Commerce Checkout & Payment Flow");

  // SVG rendering states
  const [svgContent, setSvgContent] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isExpandingNode, setIsExpandingNode] = useState<boolean>(false);
  const [streamingCode, setStreamingCode] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  // Selection for AI expansion
  const [selectedNode, setSelectedNode] = useState<{ id: string; label: string } | null>(null);
  const [expandPrompt, setExpandPrompt] = useState<string>("");

  // Viewport states (unlimited zoom range 0.002x to 250x)
  const [zoom, setZoom] = useState<number>(1.1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const dragStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  const renderSeqRef = useRef<number>(0);

  // Inspection and export states
  const [activeTab, setActiveTab] = useState<"diagram" | "mermaid" | "svg">("diagram");
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedSvg, setCopiedSvg] = useState<boolean>(false);

  // Self-Hosted AI & model states
  const [llmOnline, setLlmOnline] = useState<boolean>(false);
  const [llmProvider, setLlmProvider] = useState<"selfhosted" | "gemini" | "anthropic">("selfhosted");
  const [llmModel, setLlmModel] = useState<string>("qwen2.5-coder:3b");
  const [llmBaseUrl, setLlmBaseUrl] = useState<string>("http://127.0.0.1:11434/v1");
  const [hasServerKey, setHasServerKey] = useState<boolean>(false);
  const [serverKeyMasked, setServerKeyMasked] = useState<string | null>(null);
  const [clientApiKey, setClientApiKey] = useState<string>("");
  const [customBaseUrl, setCustomBaseUrl] = useState<string>("");
  const [showLlmModal, setShowLlmModal] = useState<boolean>(false);

  // Active palette helper
  const currentPalette = useMemo(() => {
    const config = DIAGRAM_THEMES[activeTheme] || DIAGRAM_THEMES.cyberpunk;
    return colorMode === "light" ? config.light : config.dark;
  }, [activeTheme, colorMode]);

  // Sync colorMode to html element for whole-app theme switching
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (colorMode === "light") {
        document.documentElement.classList.add("light");
        document.documentElement.classList.remove("dark");
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        document.documentElement.classList.remove("light");
        document.documentElement.classList.add("dark");
        document.documentElement.setAttribute("data-theme", "dark");
      }
    }
  }, [colorMode]);

  // Initialize and check Cloud API status & load saved client overrides on mount
  useEffect(() => {
    let saved: { provider?: string; model?: string; apiKey?: string; baseUrl?: string } | null = null;
    try {
      const raw = localStorage.getItem("vectopus_api_config");
      if (raw) saved = JSON.parse(raw);
    } catch {
      // Ignore localStorage errors
    }

    if (saved) {
      if (saved.provider === "selfhosted" || saved.provider === "openai") {
        setLlmProvider("selfhosted");
      } else if (saved.provider === "gemini" || saved.provider === "anthropic") {
        setLlmProvider(saved.provider);
      }
      if (saved.model) setLlmModel(saved.model);
      if (saved.apiKey) setClientApiKey(saved.apiKey);
      if (saved.baseUrl) setCustomBaseUrl(saved.baseUrl);
    }

    fetch("/api/diagram")
      .then((r) => r.json())
      .then((data) => {
        const serverReady = !!data.isOnline;
        setHasServerKey(!!data.hasServerKey);
        setServerKeyMasked(data.serverKeyMasked || null);
        setLlmOnline(serverReady || !!saved?.apiKey);
        if (!saved?.provider && data.provider) {
          setLlmProvider(data.provider);
        }
        if (!saved?.model && data.model) {
          setLlmModel(data.model);
        }
        if (data.baseUrl) {
          setLlmBaseUrl(data.baseUrl);
        }
      })
      .catch((e) => {
        console.warn("Could not check API status", e);
        setLlmOnline(!!saved?.apiKey);
      });
  }, []);

  const activeApiConfig = useMemo(() => {
    return {
      provider: llmProvider,
      model: llmModel.trim() || undefined,
      apiKey: clientApiKey.trim() || undefined,
      baseUrl: customBaseUrl.trim() || undefined,
    };
  }, [llmProvider, llmModel, clientApiKey, customBaseUrl]);

  const saveApiSettings = () => {
    try {
      localStorage.setItem("vectopus_api_config", JSON.stringify(activeApiConfig));
    } catch {
      // Ignore storage errors
    }
    setLlmOnline(hasServerKey || !!clientApiKey.trim());
    setShowLlmModal(false);
  };

  const clearApiOverrides = () => {
    try {
      localStorage.removeItem("vectopus_api_config");
    } catch {
      // Ignore storage errors
    }
    setClientApiKey("");
    setCustomBaseUrl("");
    setLlmOnline(hasServerKey);
  };

  // Render Mermaid code to SVG with clean theme styling, zero glow, and auto-repair
  const renderMermaid = useCallback(
    async (
      codeToRender: string,
      themeId: DiagramThemeId = activeTheme,
      mode: DiagramColorMode = colorMode,
      compact: boolean = isCompactPpt,
      fontSz: "normal" | "large" | "xlarge" = textSize
    ) => {
      if (!codeToRender || !codeToRender.trim()) return;

      const themeConfig = DIAGRAM_THEMES[themeId] || DIAGRAM_THEMES.cyberpunk;
      const palette = mode === "light" ? themeConfig.light : themeConfig.dark;

      const fontSizeMap = {
        normal: "14px",
        large: "16px",
        xlarge: "18px",
      };
      const activeFontSize = fontSizeMap[fontSz];

      try {
        mermaid.initialize({
          startOnLoad: false,
          suppressErrorRendering: true,
          securityLevel: "loose",
          theme: "base",
          flowchart: {
            nodeSpacing: compact ? 22 : 45,
            rankSpacing: compact ? 30 : 48,
            padding: compact ? 10 : 16,
            curve: "basis",
            useMaxWidth: false,
          },
          themeVariables: {
            darkMode: mode === "dark",
            background: "transparent",
            mainBkg: palette.nodeBkg,
            nodeBorder: palette.border,
            clusterBkg: palette.subgraphBkg,
            clusterBorder: palette.border,
            titleColor: palette.textColor,
            textColor: palette.textColor,
            lineColor: palette.lineColor,
            primaryColor: palette.nodeBkg,
            primaryTextColor: palette.textColor,
            primaryBorderColor: palette.border,
            secondaryColor: palette.cardBg,
            secondaryTextColor: palette.textColor,
            secondaryBorderColor: palette.border,
            tertiaryColor: palette.subgraphBkg,
            tertiaryTextColor: palette.textColor,
            tertiaryBorderColor: palette.border,
            edgeLabelBackground: palette.cardBg,
            fontFamily: '"Inter", "SF Pro Display", -apple-system, system-ui, sans-serif',
            fontSize: activeFontSize,
          },
        });
      } catch (initErr) {
        console.warn("Mermaid initialize error:", initErr);
      }

      const renderSeq = ++renderSeqRef.current;
      const sanitized = cleanMermaidCode(codeToRender);

      // Post-process SVG with minimal, flat, clean geometry and crisp typography
      const postProcessSvg = (rawSvg: string): string => {
        const injectedStyles = `
<style>
  svg {
    font-family: "Inter", "SF Pro Display", -apple-system, system-ui, sans-serif !important;
  }
  /* Flowchart connection lines - clean minimal lines */
  .flowchart-link,
  .edgePath .path,
  path.path {
    stroke: ${palette.lineColor} !important;
    stroke-width: 1.4px !important;
    stroke-linecap: round !important;
    stroke-linejoin: round !important;
    fill: none !important;
    filter: none !important;
  }
  /* Flowchart arrowheads */
  .arrowMarkerPath,
  .arrowheadPath,
  marker path {
    fill: ${palette.lineColor} !important;
    stroke: none !important;
    filter: none !important;
  }
  /* Flowchart node boxes - flat minimal geometry, zero shadows */
  .node rect,
  .node circle,
  .node ellipse,
  .node polygon,
  .node path {
    rx: ${compact ? "6px" : "8px"};
    ry: ${compact ? "6px" : "8px"};
    fill: ${palette.nodeBkg} !important;
    stroke: ${palette.border} !important;
    stroke-width: 1.25px !important;
    transition: stroke 0.15s ease;
    filter: none !important;
    cursor: pointer;
  }
  .node:hover rect,
  .node:hover circle,
  .node:hover ellipse,
  .node:hover polygon,
  .node:hover path {
    stroke: ${palette.hoverBorder} !important;
    stroke-width: 1.5px !important;
  }
  /* Subgraphs - transparent backdrop, subtle dashed border */
  .cluster rect {
    rx: 8px;
    ry: 8px;
    stroke: ${palette.border} !important;
    stroke-dasharray: 4, 3;
    stroke-width: 1px !important;
    fill: transparent !important;
    filter: none !important;
  }
  .cluster-label text,
  .cluster-label span {
    font-size: 11px !important;
    font-weight: 600 !important;
    fill: ${palette.mutedText} !important;
    color: ${palette.mutedText} !important;
  }
  /* Clean typography */
  text {
    font-family: "Inter", "SF Pro Display", -apple-system, system-ui, sans-serif !important;
    letter-spacing: -0.015em !important;
    fill: ${palette.textColor} !important;
  }
  .label text, .nodeLabel, .node text, .label, span.nodeLabel {
    font-size: ${activeFontSize} !important;
    font-weight: 500 !important;
    fill: ${palette.textColor} !important;
    color: ${palette.textColor} !important;
  }
  .edgeLabel {
    font-size: ${fontSz === "xlarge" ? "13px" : "11px"} !important;
    color: ${palette.mutedText} !important;
  }
  .edgeLabel rect {
    fill: ${palette.canvasBg} !important;
    stroke: none !important;
    filter: none !important;
  }
  .edgeLabel text, .edgeLabel span {
    font-size: ${fontSz === "xlarge" ? "12px" : "11px"} !important;
    font-weight: 500 !important;
    fill: ${palette.mutedText} !important;
    color: ${palette.mutedText} !important;
  }
</style>
`;
        return rawSvg.replace(/(<svg[^>]*>)/i, `$1${injectedStyles}`);
      };

      const uniqueId = `mermaid_diag_${renderSeq}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        setRenderError(null);
        const { svg } = await mermaid.render(uniqueId, sanitized);
        if (renderSeq !== renderSeqRef.current) return;
        setSvgContent(postProcessSvg(svg));
      } catch (err: unknown) {
        if (renderSeq !== renderSeqRef.current) return;
        console.warn("Initial Mermaid render failed, attempting auto-repair:", err);

        const uniqueIdRepair = `mermaid_diag_rep_${renderSeq}_${Math.random().toString(36).slice(2, 7)}`;
        try {
          const repaired = autoRepairMermaid(codeToRender);
          const { svg } = await mermaid.render(uniqueIdRepair, repaired);
          if (renderSeq !== renderSeqRef.current) return;
          setSvgContent(postProcessSvg(svg));
          setMermaidCode(repaired);
          setRenderError(null);
        } catch (err2: unknown) {
          if (renderSeq !== renderSeqRef.current) return;
          console.error("Auto-repair also failed:", err2);
          setRenderError(err instanceof Error ? err.message : "Mermaid syntax error");
        } finally {
          if (typeof document !== "undefined") {
            document.getElementById(`d${uniqueIdRepair}`)?.remove();
            document.getElementById(uniqueIdRepair)?.remove();
          }
        }
      } finally {
        if (typeof document !== "undefined") {
          document.getElementById(`d${uniqueId}`)?.remove();
          document.getElementById(uniqueId)?.remove();
        }
      }
    },
    [activeTheme, colorMode, isCompactPpt, textSize]
  );

  // Re-render when mermaidCode, activeTheme, colorMode, isCompactPpt, or textSize changes
  useEffect(() => {
    renderMermaid(mermaidCode, activeTheme, colorMode, isCompactPpt, textSize);
  }, [mermaidCode, activeTheme, colorMode, isCompactPpt, textSize, renderMermaid]);

  // Flowchart node list for AI expansion
  const flowchartNodes = useMemo(() => {
    return extractFlowchartNodes(mermaidCode);
  }, [mermaidCode]);

  // Load sample template
  const loadSample = (sample: (typeof SAMPLE_DIAGRAMS.flowcharts)[0]) => {
    setDiagramTitle(sample.title);
    setMermaidCode(sample.code);
    setSelectedNode(null);
    setRenderError(null);
    setApiError(null);
    setPrompt("");
    setOrientation(sample.orientation);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Generate Diagram with Ollama
  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setStreamingCode("");
    setApiError(null);

    try {
      const res = await fetch("/api/diagram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          type: "flowchart",
          action: "generate",
          orientation,
          complexity,
          compact: isCompactPpt,
          stream: true,
          apiConfig: activeApiConfig,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setApiError(errData.error || "Failed to generate diagram");
        return;
      }

      const data = contentType.includes("application/x-ndjson")
        ? await readNdjsonStream<{ success: boolean; code: string; error?: string }>(res, {
            onChunk: (_delta, fullText) => setStreamingCode(fullText),
          })
        : await res.json();

      if (!data.success) {
        setApiError(data.error || "Failed to generate diagram");
        return;
      }

      setDiagramTitle(prompt.slice(0, 45));
      setMermaidCode(data.code);

      setZoom(1);
      setPan({ x: 0, y: 0 });
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : "Network error calling AI service");
    } finally {
      setIsGenerating(false);
      setStreamingCode("");
    }
  };

  // Expand a specific node with AI
  const handleAiExpandNode = async () => {
    if (!selectedNode) return;

    setIsExpandingNode(true);
    setStreamingCode("");
    setApiError(null);

    try {
      const res = await fetch("/api/diagram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: expandPrompt || prompt || diagramTitle,
          type: "flowchart",
          action: "expand_node",
          nodeToExpand: selectedNode,
          existingCode: mermaidCode,
          orientation,
          complexity: "deep",
          stream: true,
          apiConfig: activeApiConfig,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setApiError(errData.error || "Failed to expand node");
        return;
      }

      const data = contentType.includes("application/x-ndjson")
        ? await readNdjsonStream<{ success: boolean; code: string; error?: string }>(res, {
            onChunk: (_delta, fullText) => setStreamingCode(fullText),
          })
        : await res.json();

      if (!data.success) {
        setApiError(data.error || "Failed to expand node");
        return;
      }

      if (data.code) {
        setMermaidCode(data.code);
      }

      setExpandPrompt("");
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : "Failed to expand node");
    } finally {
      setIsExpandingNode(false);
      setStreamingCode("");
    }
  };

  // Interactive Canvas Node Click Handler
  const handleCanvasClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const nodeEl = target.closest(
      ".node, [id^='flowchart-'], g[class*='node']"
    ) as HTMLElement | null;
    if (!nodeEl) return;

    // Extract text from node element
    const textEls = nodeEl.querySelectorAll("text, div, span");
    let label = "";
    textEls.forEach((el) => {
      const txt = el.textContent?.trim();
      if (txt && !label.includes(txt)) {
        label += (label ? " " : "") + txt;
      }
    });

    if (label) {
      setSelectedNode({ id: nodeEl.id || label, label });
    }
  };

  // Zoom and Pan Handlers (Unlimited Focal Zoom)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Unlimited focal wheel zoom (0.002x to 250x)
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!canvasContainerRef.current) return;

    const rect = canvasContainerRef.current.getBoundingClientRect();
    const mouseRelX = e.clientX - (rect.left + rect.width / 2);
    const mouseRelY = e.clientY - (rect.top + rect.height / 2);

    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    // Range: 0.002 (0.2%) up to 250 (25,000%)
    const nextZoom = Math.min(250, Math.max(0.002, zoom * factor));

    if (Math.abs(nextZoom - zoom) > 0.00001) {
      const ratio = nextZoom / zoom;
      setPan((prev) => ({
        x: mouseRelX - (mouseRelX - prev.x) * ratio,
        y: mouseRelY - (mouseRelY - prev.y) * ratio,
      }));
      setZoom(nextZoom);
    }
  };

  const adjustZoom = (type: "in" | "out" | "reset" | "fit" | number) => {
    if (typeof type === "number") {
      setZoom(Math.min(250, Math.max(0.002, type)));
      return;
    }
    if (type === "in") {
      setZoom((z) => Math.min(250, z * 1.35));
    } else if (type === "out") {
      setZoom((z) => Math.max(0.002, z / 1.35));
    } else if (type === "fit") {
      if (svgWrapperRef.current && canvasContainerRef.current) {
        const svgEl = svgWrapperRef.current.querySelector("svg");
        const contRect = canvasContainerRef.current.getBoundingClientRect();
        if (svgEl && contRect.width > 0 && contRect.height > 0) {
          const svgBox = svgEl.getBoundingClientRect();
          const curW = svgBox.width / (zoom || 1);
          const curH = svgBox.height / (zoom || 1);
          if (curW > 0 && curH > 0) {
            const fitW = (contRect.width - 40) / curW;
            const fitH = (contRect.height - 40) / curH;
            const fitZoom = Math.min(fitW, fitH, isCompactPpt ? 1.6 : 1.35);
            setZoom(Math.max(0.01, fitZoom));
            setPan({ x: 0, y: 0 });
            return;
          }
        }
      }
      setZoom(1.15);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(1.15);
      setPan({ x: 0, y: 0 });
    }
  };

  // Download SVG
  const handleDownloadSvg = () => {
    if (!svgContent) return;
    const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${diagramTitle.toLowerCase().replace(/[^a-z0-9]/g, "_") || "diagram"}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Download high-res PNG (optional 16:9 PPT slide export)
  const handleDownloadPng = (scale = 2, isPptSlide = false) => {
    if (!svgContent) return;

    try {
      // Parse SVG for dimensions
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgContent, "image/svg+xml");
      const svgEl = doc.querySelector("svg");
      if (!svgEl) return;

      let width = parseFloat(svgEl.getAttribute("width") || "0");
      let height = parseFloat(svgEl.getAttribute("height") || "0");

      if (!width || !height || isNaN(width) || isNaN(height)) {
        const viewBox = svgEl.getAttribute("viewBox");
        if (viewBox) {
          const parts = viewBox.trim().split(/[\s,]+/).map(Number);
          if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            width = parts[2];
            height = parts[3];
          }
        }
      }

      if (!width || width <= 0 || isNaN(width)) width = 1200;
      if (!height || height <= 0 || isNaN(height)) height = 800;

      let canvasWidth = Math.round(width * scale);
      let canvasHeight = Math.round(height * scale);

      if (isPptSlide) {
        // Standard 16:9 Widescreen slide dimensions (1920x1080 at scale)
        canvasWidth = Math.round(1920 * (scale > 1.5 ? 1.5 : 1));
        canvasHeight = Math.round(1080 * (scale > 1.5 ? 1.5 : 1));
      }

      const canvas = document.createElement("canvas");
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setApiError("Could not create canvas context for PNG export.");
        return;
      }

      // Background matching active palette and color mode
      const bg = currentPalette.canvasBg || (colorMode === "light" ? "#ffffff" : "#09090b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Ensure the SVG element has explicit width, height and namespace so the browser Image decodes it reliably
      svgEl.setAttribute("width", `${width}`);
      svgEl.setAttribute("height", `${height}`);
      if (!svgEl.getAttribute("xmlns")) {
        svgEl.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      }

      const serializedSvg = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([serializedSvg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();

      img.onload = () => {
        try {
          if (isPptSlide) {
            const padX = canvasWidth * 0.08;
            const padY = canvasHeight * 0.1;
            const availW = canvasWidth - padX * 2;
            const availH = canvasHeight - padY * 2;
            const drawScale = Math.min(availW / width, availH / height, 2.2);
            const drawW = width * drawScale;
            const drawH = height * drawScale;
            const drawX = (canvasWidth - drawW) / 2;
            const drawY = (canvasHeight - drawH) / 2;
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
          } else {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
          URL.revokeObjectURL(url);

          canvas.toBlob((blob) => {
            if (!blob) {
              // Fallback to dataURL
              const pngUrl = canvas.toDataURL("image/png");
              const a = document.createElement("a");
              a.href = pngUrl;
              const suffix = isPptSlide ? "_slide_16x9.png" : ".png";
              a.download = `${diagramTitle.toLowerCase().replace(/[^a-z0-9]/g, "_") || "diagram"}${suffix}`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              return;
            }
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            const suffix = isPptSlide ? "_slide_16x9.png" : ".png";
            a.download = `${diagramTitle.toLowerCase().replace(/[^a-z0-9]/g, "_") || "diagram"}${suffix}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
          }, "image/png");
        } catch (paintErr) {
          console.error("Canvas draw error:", paintErr);
          URL.revokeObjectURL(url);
          setApiError("Canvas export failed. You can still download the SVG directly.");
        }
      };

      img.onerror = (imgErr) => {
        console.error("Image decode error during PNG export:", imgErr);
        URL.revokeObjectURL(url);
        setApiError("Failed to rasterize diagram into PNG. You can still download the SVG file.");
      };

      img.src = url;
    } catch (err) {
      console.error("handleDownloadPng error:", err);
      setApiError("PNG generation failed. Please use Download SVG.");
    }
  };


  // Copy helpers
  const handleCopyCode = () => {
    navigator.clipboard.writeText(mermaidCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopySvg = () => {
    navigator.clipboard.writeText(svgContent);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2000);
  };

  return (
    <div
      className={`flex-1 flex flex-col bg-background text-foreground overflow-hidden ${
        isFullscreen ? "fixed inset-0 z-50 bg-background" : ""
      }`}
    >
      {/* Studio Top Control Strip */}
      <div className="border-b border-border/40 bg-card/10 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Flowchart Badge & Orientation */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-pink text-pink-foreground text-xs font-mono font-bold shadow-sm">
            <Workflow className="w-3.5 h-3.5" />
            Flowchart
          </div>

          {/* Orientation switch for flowcharts */}
          <div className="flex items-center bg-background p-0.5 rounded-[6px] border border-border/30 text-[10px] font-mono">
              {(["TD", "LR"] as const).map((dir) => (
                <button
                  key={dir}
                  onClick={() => {
                    setOrientation(dir);
                    setMermaidCode((prev) =>
                      prev.replace(/flowchart\s+(TD|LR)/, `flowchart ${dir}`)
                    );
                  }}
                  className={`px-2 py-1 rounded-[4px] font-mono transition-colors ${
                    orientation === dir
                      ? "bg-pink/20 text-pink border border-pink/40"
                      : "text-muted-foreground hover:text-white"
                  }`}
                >
                  {dir === "TD" ? "Top ↓ Down" : "Left → Right"}
                </button>
              ))}
            </div>
        </div>

        {/* Complexity Level */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted-foreground uppercase hidden sm:inline">
            Detail:
          </span>
          <div className="flex items-center bg-background p-0.5 rounded-[6px] border border-border/30 text-[10px] font-mono">
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "standard", label: "Standard" },
                { id: "deep", label: "Deep System" },
              ] as const
            ).map((comp) => (
              <button
                key={comp.id}
                onClick={() => setComplexity(comp.id)}
                className={`px-2 py-1 rounded-[4px] capitalize transition-colors ${
                  complexity === comp.id
                    ? "bg-pink/20 text-pink border border-pink/40"
                    : "text-muted-foreground hover:text-white"
                }`}
              >
                {comp.label}
              </button>
            ))}
          </div>

          {/* Self-Hosted AI Status & Config Badge */}
          <button
            onClick={() => setShowLlmModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-card border border-border/40 hover:border-pink/50 transition-all text-xs font-mono group"
            title="Click to configure Self-Hosted AI endpoint, model, and key"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                llmOnline ? "bg-green-400" : "bg-amber-400"
              }`}
            />
            <Cpu className="w-3.5 h-3.5 text-pink" />
            <span className="text-white font-bold uppercase">
              {llmProvider === "selfhosted" ? "Self-Hosted" : `${llmProvider} API`}:
            </span>
            <span className="text-pink font-semibold bg-pink/10 px-1.5 py-0.5 rounded text-[11px]">
              {llmModel}
            </span>
          </button>
        </div>
      </div>

      {/* Main Studio Body */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Control & Outline Sidebar */}
        <aside className="lg:col-span-4 border-r border-border/40 p-6 overflow-y-auto space-y-6 bg-card/10 flex flex-col">
          {/* AI Prompt Box */}
          <div className="space-y-3 bg-card/30 border border-border/40 rounded-[10px] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-mono text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-pink" />
                Generate with Self-Hosted AI
              </div>
              <span className="text-[9px] font-mono text-pink bg-pink/10 px-2 py-0.5 rounded-[4px] flex items-center gap-1">
                <Cpu className="w-3 h-3 text-pink" />
                <span>{llmModel}</span>
              </span>
            </div>

            <div className="space-y-2">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. Distributed user authentication & OAuth2 flow with token refresh and redis caching..."
                rows={3}
                className="w-full bg-background border border-border/40 rounded-[8px] p-3 text-xs font-mono text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-pink resize-none"
              />

              <button
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-[8px] bg-pink text-pink-foreground hover:opacity-95 disabled:opacity-50 transition-all font-bold uppercase tracking-wider text-xs font-mono shadow-[0_2px_15px_rgba(236,72,153,0.25)]"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating via {llmProvider === "selfhosted" ? "Self-Hosted" : llmProvider.toUpperCase()}...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 fill-current" />
                    Generate Flowchart
                  </>
                )}
              </button>
            </div>

            {/* Quick Template Pills */}
            <div className="space-y-1.5 pt-2 border-t border-border/20">
              <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-wider">
                Sample Prompts &amp; Templates:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_DIAGRAMS.flowcharts.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => loadSample(s)}
                    className="text-[10px] font-mono px-2 py-1 rounded-[4px] bg-background border border-border/40 text-muted-foreground hover:text-white hover:border-pink/50 transition-colors truncate max-w-full"
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* API Error Alert */}
          {apiError && (
            <div className="p-3.5 rounded-[8px] bg-destructive/10 border border-destructive/40 text-destructive text-xs font-mono space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">{apiError}</div>
              </div>
              <button
                onClick={() => setShowLlmModal(true)}
                className="w-full text-center py-1 px-2 rounded-[4px] bg-destructive/20 hover:bg-destructive/30 text-white font-bold transition-colors"
              >
                Configure Self-Hosted AI &amp; Key →
              </button>
            </div>
          )}

          {/* Flowchart Node Selector */}
          <div className="bg-card/30 border border-border/40 rounded-[10px] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border/20 pb-2">
                <div className="flex items-center gap-2 text-white font-mono text-xs font-bold uppercase tracking-wider">
                  <Sliders className="w-4 h-4 text-pink" />
                  Expand Step with AI
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[9px] font-mono text-muted-foreground uppercase tracking-wider">
                  Select Step to Expand:
                </label>
                <select
                  value={selectedNode?.id || ""}
                  onChange={(e) => {
                    const found = flowchartNodes.find((n) => n.id === e.target.value);
                    if (found) setSelectedNode(found);
                  }}
                  className="w-full bg-background border border-border/40 rounded-[6px] p-2 text-xs font-mono text-white focus:outline-none focus:border-pink"
                >
                  <option value="">-- Choose a step in flowchart --</option>
                  {flowchartNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.id}: {n.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

          {/* AI Node Expansion Execution Card */}
          {selectedNode && (
            <div className="bg-pink/5 border border-pink/30 rounded-[10px] p-4 space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-1.5 text-pink font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Expand: &quot;{selectedNode.label}&quot;
                </div>
                <button
                  onClick={() => setSelectedNode(null)}
                  className="text-muted-foreground hover:text-white p-0.5 rounded transition-colors"
                  aria-label="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <input
                type="text"
                value={expandPrompt}
                onChange={(e) => setExpandPrompt(e.target.value)}
                placeholder="Optional guidance (e.g. focus on security / retries)..."
                className="w-full bg-background border border-border/40 rounded-[6px] p-2 text-xs font-mono text-white placeholder:text-muted-foreground/60 focus:outline-none focus:border-pink"
              />

              <button
                onClick={handleAiExpandNode}
                disabled={isExpandingNode}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[6px] bg-pink text-pink-foreground hover:opacity-95 disabled:opacity-50 text-xs font-mono font-bold uppercase tracking-wider shadow-sm transition-all"
              >
                {isExpandingNode ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Expanding via {llmProvider === "selfhosted" ? "Self-Hosted" : llmProvider.toUpperCase()}...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 fill-current" />
                    Expand with AI
                  </>
                )}
              </button>
            </div>
          )}
        </aside>

        {/* Right Sandbox Viewport */}
        <section className="lg:col-span-8 flex flex-col bg-background overflow-hidden relative">
          {/* Viewport Toolbar */}
          <div className="border-b border-border/40 px-4 sm:px-6 py-2.5 bg-card/20 flex flex-wrap items-center justify-between gap-3 z-10">
            {/* View Tabs & Theme Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {/* View Tabs */}
              <div className="flex items-center gap-1 bg-background p-0.5 rounded-[8px] border border-border/40">
                {(
                  [
                    { id: "diagram", label: "Diagram" },
                    { id: "mermaid", label: "Mermaid" },
                    { id: "svg", label: "SVG" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-[6px] text-xs font-mono transition-colors ${
                      activeTab === tab.id
                        ? "bg-pink text-pink-foreground font-bold shadow-sm"
                        : "text-muted-foreground hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Light / Dark Mode Toggle Button */}
              <button
                onClick={() => setColorMode((prev) => (prev === "dark" ? "light" : "dark"))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-mono transition-all border ${
                  colorMode === "light"
                    ? "bg-amber-400/15 border-amber-400/40 text-amber-300 font-bold hover:bg-amber-400/20"
                    : "bg-card border-border/40 text-muted-foreground hover:text-white hover:bg-card/70"
                }`}
                title={colorMode === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme"}
              >
                {colorMode === "dark" ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-blue-400" />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>

              {/* Theme Switcher Dots */}
              <div className="flex items-center gap-1 bg-background p-0.5 rounded-[8px] border border-border/40">
                {(
                  [
                    { id: "cyberpunk", label: "Cyberpunk", dot: "#ec4899" },
                    { id: "matrix", label: "Matrix", dot: "#10b981" },
                    { id: "sapphire", label: "Sapphire", dot: "#3b82f6" },
                    { id: "amber", label: "Amber", dot: "#f59e0b" },
                    { id: "monochrome", label: "Mono", dot: "#e4e4e7" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTheme(t.id)}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-[5px] text-[11px] font-mono transition-all ${
                      activeTheme === t.id
                        ? "bg-card text-white border border-border/60 shadow-sm font-bold"
                        : "text-muted-foreground hover:text-white hover:bg-card/40"
                    }`}
                    title={`${t.label} Palette`}
                  >
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{
                        backgroundColor: t.dot,
                        boxShadow: "none",
                      }}
                    />
                    <span className="hidden xl:inline">{t.label}</span>
                  </button>
                ))}
              </div>

              {/* Compact PPT Mode Toggle for Flowcharts */}
              <button
                  onClick={() => setIsCompactPpt(!isCompactPpt)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-mono transition-all border ${
                    isCompactPpt
                      ? "bg-pink/15 border-pink/50 text-pink font-bold shadow-sm"
                      : "bg-card border-border/40 text-muted-foreground hover:text-white hover:bg-card/70"
                  }`}
                  title="Compact flowchart layout optimized for PowerPoint / Keynote slides"
                >
                  <Presentation className="w-3.5 h-3.5 text-pink" />
                  <span>Compact PPT</span>
                </button>

              {/* Text Size Selector */}
              <div className="flex items-center gap-1 bg-background p-0.5 rounded-[8px] border border-border/40 text-xs font-mono">
                <Type className="w-3.5 h-3.5 text-muted-foreground ml-1.5" />
                {(
                  [
                    { id: "normal", label: "14px" },
                    { id: "large", label: "16px" },
                    { id: "xlarge", label: "18px" },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    onClick={() => setTextSize(sz.id)}
                    className={`px-2 py-1 rounded-[5px] text-[11px] transition-colors ${
                      textSize === sz.id
                        ? "bg-card text-white font-bold border border-border/60 shadow-sm"
                        : "text-muted-foreground hover:text-white"
                    }`}
                    title={`Set diagram text size to ${sz.label}`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport Zoom Controls */}
            <div className="flex items-center gap-2">
              {/* Zoom Buttons & Readout */}
              <div className="flex items-center gap-1 bg-background p-0.5 rounded-[6px] border border-border/30">
                <button
                  onClick={() => adjustZoom("out")}
                  className="p-1.5 rounded-[4px] text-muted-foreground hover:text-white transition-colors"
                  title="Zoom Out (or scroll mouse wheel)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span
                  onClick={() => adjustZoom("reset")}
                  className="text-[11px] font-mono min-w-[50px] text-center text-white cursor-pointer hover:text-pink transition-colors px-1"
                  title="Click to reset to 100%"
                >
                  {zoom >= 10
                    ? `${Math.round(zoom * 100)}%`
                    : zoom < 0.1
                    ? `${(zoom * 100).toFixed(1)}%`
                    : `${Math.round(zoom * 100)}%`}
                </span>
                <button
                  onClick={() => adjustZoom("in")}
                  className="p-1.5 rounded-[4px] text-muted-foreground hover:text-white transition-colors"
                  title="Zoom In (or scroll mouse wheel)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => adjustZoom("fit")}
                  className="px-2 py-1 rounded-[4px] text-[10px] font-mono text-muted-foreground hover:text-white hover:bg-card/60 transition-colors"
                  title="Fit diagram to viewport"
                >
                  Fit
                </button>
              </div>

              {/* Quick Zoom Presets */}
              <div className="hidden lg:flex items-center gap-0.5 bg-background p-0.5 rounded-[6px] border border-border/30 text-[10px] font-mono">
                {[0.5, 1, 2, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => adjustZoom(preset)}
                    className={`px-1.5 py-0.5 rounded-[3px] transition-colors ${
                      Math.abs(zoom - preset) < 0.05
                        ? "bg-pink/20 text-pink border border-pink/40 font-bold"
                        : "text-muted-foreground hover:text-white"
                    }`}
                  >
                    {preset * 100}%
                  </button>
                ))}
              </div>

              {/* Fullscreen Toggle */}
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-2 rounded-[6px] bg-card border border-border/40 text-muted-foreground hover:text-white transition-colors"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Tab 1: Interactive Canvas Viewport */}
          {activeTab === "diagram" && (
            <div
              ref={canvasContainerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
              style={{
                backgroundColor: currentPalette.canvasBg,
              }}
              className={`flex-1 overflow-hidden relative flex items-center justify-center select-none ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
              }`}
            >
              {/* Floating Node Selection Action Bar */}
              {selectedNode && (
                <div className="absolute bottom-4 left-4 z-10 px-3 py-1.5 bg-black/80 backdrop-blur-md rounded-[8px] border border-pink/40 text-[11px] font-mono text-white flex items-center gap-2 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink" />
                  <span className="truncate max-w-[200px] text-muted-foreground">
                    Selected: <strong className="text-white">{selectedNode.label}</strong>
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAiExpandNode();
                    }}
                    disabled={isExpandingNode}
                    className="ml-1 px-2.5 py-1 bg-pink text-pink-foreground rounded-[4px] text-[10px] font-bold uppercase hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-1 shadow-sm"
                  >
                    {isExpandingNode ? (
                      <>
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        Expanding...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 fill-current" />
                        AI Expand
                      </>
                    )}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNode(null);
                    }}
                    className="ml-1 p-1 text-muted-foreground hover:text-white transition-colors"
                    title="Deselect"
                    aria-label="Deselect"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Live Streaming Code Overlay */}
              {(isGenerating || isExpandingNode) && (
                <div className="absolute inset-4 z-30 bg-background/95 backdrop-blur-md border border-pink/40 rounded-[12px] p-5 flex flex-col gap-3 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-white">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-pink" />
                      <span>
                        Live Mermaid Code Stream ({llmProvider.toUpperCase()} · {llmModel})
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-pink">
                      {streamingCode.length} chars
                    </span>
                  </div>
                  <pre className="flex-1 overflow-auto bg-card/40 border border-border/30 rounded-[8px] p-4 font-mono text-xs text-pink leading-relaxed whitespace-pre-wrap">
                    {streamingCode || "Waiting for first token from AI model..."}
                    <span className="inline-block w-2 h-3.5 bg-pink animate-pulse ml-0.5 align-middle" />
                  </pre>
                </div>
              )}

              {/* Render Error Overlay */}
              {renderError ? (
                <div className="p-6 max-w-md bg-destructive/10 border border-destructive/30 rounded-[10px] text-destructive text-xs font-mono space-y-3 z-20 shadow-xl">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertCircle className="w-4 h-4" />
                    Mermaid Syntax Error
                  </div>
                  <pre className="text-[10px] whitespace-pre-wrap leading-normal bg-black/40 p-3 rounded">
                    {renderError}
                  </pre>
                  <button
                    onClick={() => {
                      setMermaidCode(SAMPLE_DIAGRAMS.flowcharts[0].code);
                    }}
                    className="px-3 py-1.5 rounded-[6px] bg-destructive/20 hover:bg-destructive/30 text-white font-bold transition-colors"
                  >
                    Reset to working sample
                  </button>
                </div>
              ) : (
                /* Main Scalable SVG Container */
                <div
                  ref={svgWrapperRef}
                  onClick={handleCanvasClick}
                  className={`flex items-center justify-center ${
                    isDragging ? "transition-none" : "transition-transform duration-75 ease-out"
                  }`}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: "center center",
                  }}
                  dangerouslySetInnerHTML={{ __html: svgContent }}
                />
              )}
            </div>
          )}

          {/* Tab 2: Editable Mermaid Code */}
          {activeTab === "mermaid" && (
            <div className="flex-1 flex flex-col bg-background overflow-hidden p-6 space-y-3 font-mono">
              <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border/30 pb-2">
                <span>Mermaid Diagram Syntax (Live Editable)</span>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 px-3 py-1 rounded bg-card hover:bg-card/80 text-white transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-400" />
                      copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      copy code
                    </>
                  )}
                </button>
              </div>

              <textarea
                value={mermaidCode}
                onChange={(e) => setMermaidCode(e.target.value)}
                className="flex-1 w-full p-4 bg-card/20 border border-border/40 rounded-[8px] font-mono text-xs text-pink leading-relaxed focus:outline-none focus:border-pink resize-none whitespace-pre"
                spellCheck={false}
              />
            </div>
          )}

          {/* Tab 3: Raw SVG Markup */}
          {activeTab === "svg" && (
            <div className="flex-1 flex flex-col bg-background overflow-hidden p-6 space-y-3 font-mono">
              <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border/30 pb-2">
                <span>Generated SVG Source Markup</span>
                <button
                  onClick={handleCopySvg}
                  className="flex items-center gap-1.5 px-3 py-1 rounded bg-card hover:bg-card/80 text-white transition-colors"
                >
                  {copiedSvg ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-400" />
                      copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      copy svg
                    </>
                  )}
                </button>
              </div>

              <textarea
                readOnly
                value={svgContent}
                className="flex-1 w-full p-4 bg-card/20 border border-border/40 rounded-[8px] font-mono text-[11px] text-muted-foreground leading-relaxed focus:outline-none resize-none whitespace-pre select-text"
              />
            </div>
          )}

          {/* Bottom Export & Actions Bar */}
          <div className="border-t border-border/40 p-6 bg-card/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground">
              <div>
                Type: <span className="text-white capitalize">flowchart</span>
              </div>
              <div className="hidden sm:inline">
                Orientation:{" "}
                <span className="text-white">
                  {orientation}
                </span>
              </div>
              <div className="hidden sm:inline">
                SVG: <span className="text-pink">{new Blob([svgContent]).size} B</span>
              </div>
            </div>

            {/* Download Buttons: SVG, PNG, and PPT (16:9) */}
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => handleDownloadPng(2, true)}
                disabled={!svgContent}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-[8px] text-xs font-mono border border-pink/30 bg-pink/10 hover:bg-pink/20 text-white transition-all font-bold disabled:opacity-40"
                title="Export 16:9 widescreen PNG slide with high-contrast text for PowerPoint / Keynote"
              >
                <Presentation className="w-3.5 h-3.5 text-pink" />
                download ppt (16:9)
              </button>

              <button
                onClick={handleDownloadSvg}
                disabled={!svgContent}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-[8px] text-xs font-mono border border-border/40 bg-card hover:bg-card/80 text-white transition-all font-bold disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5 text-pink" />
                download svg
              </button>

              <button
                onClick={() => handleDownloadPng(2)}
                disabled={!svgContent}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-[8px] text-xs font-mono bg-pink text-pink-foreground hover:opacity-90 transition-all font-bold disabled:opacity-40 shadow-sm"
              >
                <Download className="w-3.5 h-3.5 fill-current" />
                download png (2x)
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Self-Hosted AI Configuration Modal */}
      {showLlmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-card border border-border/60 rounded-[12px] p-6 max-w-lg w-full space-y-5 shadow-2xl font-mono">
            <div className="flex items-center justify-between border-b border-border/30 pb-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Cpu className="w-4 h-4 text-pink" />
                Self-Hosted AI Configuration
              </div>
              <button
                onClick={() => setShowLlmModal(false)}
                className="text-muted-foreground hover:text-white p-1 rounded transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* API Connection Status */}
            <div className="space-y-1.5 text-xs">
              <span className="text-muted-foreground uppercase text-[10px] tracking-wider">
                Endpoint Status:
              </span>
              <div className="p-3 bg-background border border-border/30 rounded-[6px] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      llmOnline ? "bg-green-400" : "bg-amber-400"
                    }`}
                  />
                  <span className={llmOnline ? "text-green-400 font-bold" : "text-amber-400 font-bold"}>
                    {llmOnline ? "Connected & Ready" : "API Key Required"}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {clientApiKey.trim()
                    ? "Using browser API key"
                    : hasServerKey
                      ? `Server key (${serverKeyMasked || "configured"})`
                      : "No key configured"}
                </span>
              </div>
            </div>

            {/* Provider Selector */}
            <div className="space-y-1.5 text-xs">
              <span className="text-muted-foreground uppercase text-[10px] tracking-wider">
                AI Backend:
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "selfhosted", label: "Self-Hosted", defaultModel: "qwen2.5-coder:3b" },
                    { id: "gemini", label: "Google Gemini", defaultModel: "gemini-2.5-flash" },
                    { id: "anthropic", label: "Anthropic", defaultModel: "claude-3-5-sonnet-latest" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setLlmProvider(p.id);
                      setLlmModel(p.defaultModel);
                    }}
                    className={`py-2 px-2 rounded-[6px] border text-[11px] font-bold transition-all ${
                      llmProvider === p.id
                        ? "border-pink bg-pink/15 text-white"
                        : "border-border/30 bg-background text-muted-foreground hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Model Input */}
            <div className="space-y-1.5 text-xs">
              <label className="text-muted-foreground uppercase text-[10px] tracking-wider block">
                Model ID:
              </label>
              <input
                type="text"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                placeholder="e.g. qwen2.5-coder:3b, gemma3:4b, gemini-2.5-flash"
                className="w-full bg-background border border-border/40 rounded-[6px] px-3 py-2 text-xs text-white focus:outline-none focus:border-pink"
              />
            </div>

            {/* API Key Input */}
            <div className="space-y-1.5 text-xs">
              <label className="text-muted-foreground uppercase text-[10px] tracking-wider block">
                Bearer Token / API Key (Optional if configured via server env):
              </label>
              <input
                type="password"
                value={clientApiKey}
                onChange={(e) => setClientApiKey(e.target.value)}
                placeholder={hasServerKey ? "Leave blank to use server key" : "Paste your Bearer token or API key"}
                className="w-full bg-background border border-border/40 rounded-[6px] px-3 py-2 text-xs text-white focus:outline-none focus:border-pink"
              />
            </div>

            {/* Optional Custom Base URL */}
            <div className="space-y-1.5 text-xs">
              <label className="text-muted-foreground uppercase text-[10px] tracking-wider block">
                Self-Hosted Endpoint URL (Ollama, vLLM, llama.cpp):
              </label>
              <input
                type="text"
                value={customBaseUrl}
                onChange={(e) => setCustomBaseUrl(e.target.value)}
                placeholder={llmBaseUrl}
                className="w-full bg-background border border-border/40 rounded-[6px] px-3 py-2 text-xs text-white focus:outline-none focus:border-pink"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/30">
              <button
                type="button"
                onClick={clearApiOverrides}
                className="px-3 py-2 text-xs rounded-[6px] border border-border/40 text-muted-foreground hover:text-white transition-all"
              >
                Reset Overrides
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLlmModal(false)}
                  className="px-3 py-2 text-xs rounded-[6px] border border-border/40 text-muted-foreground hover:text-white transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveApiSettings}
                  className="px-4 py-2 text-xs font-bold rounded-[6px] bg-pink text-pink-foreground hover:opacity-90 transition-all"
                >
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

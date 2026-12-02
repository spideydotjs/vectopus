"use client";

import { useCallback, useEffect, useState } from "react";
import { readNdjsonStream } from "@/lib/stream-client";
import {
  Search,
  Sparkles,
  Download,
  Copy,
  Check,
  RefreshCw,
  Layers,
  Palette,
  Code2,
  Eye,
  Columns,
  AlertCircle,
  Wand2,
} from "lucide-react";

interface SvgCollectionInfo {
  id: "lucide" | "tabler" | "heroicons" | "ph" | "simple-icons";
  label: string;
  description: string;
  license: string;
  count: number;
}

interface SvgIconItem {
  id: string;
  collection: SvgCollectionInfo["id"];
  collectionLabel: string;
  name: string;
  width: number;
  height: number;
  svg: string;
}

type StylePreset = "gradient" | "neon" | "duotone" | "badge" | "minimal";
type BgStyle = "none" | "rounded-dark" | "circle-gradient";

export function AiSvgStudio() {
  const [query, setQuery] = useState<string>("");
  const [collection, setCollection] = useState<string>("all");
  const [collections, setCollections] = useState<SvgCollectionInfo[]>([]);
  const [items, setItems] = useState<SvgIconItem[]>([]);
  const [totalMatched, setTotalMatched] = useState<number>(0);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState<boolean>(false);

  const [selectedIcon, setSelectedIcon] = useState<SvgIconItem | null>(null);
  const [generatedSvg, setGeneratedSvg] = useState<string | null>(null);
  const [usedModelInfo, setUsedModelInfo] = useState<string | null>(null);

  const [prompt, setPrompt] = useState<string>("");
  const [stylePreset, setStylePreset] = useState<StylePreset>("gradient");
  const [primaryColor, setPrimaryColor] = useState<string>("#fc668f");
  const [secondaryColor, setSecondaryColor] = useState<string>("#38bdf8");
  const [backgroundStyle, setBackgroundStyle] = useState<BgStyle>("none");

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [streamingCode, setStreamingCode] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"preview" | "compare" | "code">("preview");
  const [canvasBg, setCanvasBg] = useState<"checker" | "dark" | "light">("checker");
  const [copied, setCopied] = useState<boolean>(false);

  const fetchIcons = useCallback(async (q: string, col: string) => {
    setIsLoadingLibrary(true);
    try {
      const params = new URLSearchParams({
        q,
        collection: col,
        limit: "48",
      });
      const res = await fetch(`/api/svg-library?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setItems(data.items || []);
        setTotalMatched(data.totalMatched || 0);
        if (Array.isArray(data.collections)) {
          setCollections(data.collections);
        }
        setSelectedIcon((prev) => prev || (data.items && data.items[0]) || null);
      }
    } catch (e) {
      console.warn("Failed to load SVG library", e);
    } finally {
      setIsLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIcons(query, collection);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, collection, fetchIcons]);

  const handleGenerate = async () => {
    if (!selectedIcon && !prompt.trim()) return;
    setIsGenerating(true);
    setStreamingCode("");
    setError(null);

    try {
      let apiConfig: Record<string, string> | undefined;
      try {
        const raw = localStorage.getItem("vectopus_api_config");
        if (raw) apiConfig = JSON.parse(raw);
      } catch {
        // Ignore storage errors
      }

      const res = await fetch("/api/svg-library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          iconId: selectedIcon?.id,
          collection,
          prompt: prompt.trim(),
          stylePreset,
          primaryColor,
          secondaryColor,
          backgroundStyle,
          stream: true,
          apiConfig,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to customize SVG with AI");
      }

      const data = contentType.includes("application/x-ndjson")
        ? await readNdjsonStream<{
            success: boolean;
            svg: string;
            baseIcon?: SvgIconItem;
            provider?: string;
            model?: string;
            error?: string;
          }>(res, {
            onMeta: (ev) => {
              if (ev.baseIcon && typeof ev.baseIcon === "object") {
                const bi = ev.baseIcon as SvgIconItem;
                setSelectedIcon((prev) =>
                  prev && prev.id === bi.id ? prev : { ...bi, width: 256, height: 256 }
                );
              }
            },
            onChunk: (_delta, fullText) => {
              setStreamingCode(fullText);
            },
          })
        : await res.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to customize SVG with AI");
      }

      setGeneratedSvg(data.svg);
      if (data.baseIcon) {
        setSelectedIcon((prev) =>
          prev && prev.id === data.baseIcon!.id
            ? prev
            : {
                ...data.baseIcon!,
                width: 256,
                height: 256,
              }
        );
      }
      setUsedModelInfo(
        data.provider && data.model ? `${String(data.provider).toUpperCase()} · ${data.model}` : null
      );
      setViewMode("preview");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to generate SVG.");
    } finally {
      setIsGenerating(false);
      setStreamingCode("");
    }
  };

  const activeSvg = generatedSvg || selectedIcon?.svg || "";

  const handleCopy = () => {
    if (!activeSvg) return;
    navigator.clipboard.writeText(activeSvg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (svgToDownload: string, suffix: string) => {
    if (!svgToDownload) return;
    const blob = new Blob([svgToDownload], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = selectedIcon ? `${selectedIcon.collection}-${selectedIcon.name}` : "vectopus-icon";
    a.download = `${baseName}${suffix}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const totalCollectionCount = collections.reduce((acc, c) => acc + c.count, 0);

  return (
    <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden h-[calc(100vh-69px)]">
      {/* Left Sidebar: Collection Picker & AI Customizer */}
      <aside className="lg:col-span-5 border-r border-border/40 p-5 overflow-y-auto space-y-5 bg-card/10 flex flex-col">
        {/* Step 1: Multi-Collection SVG Browser */}
        <div className="bg-card/30 border border-border/40 rounded-[10px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-mono text-xs font-bold uppercase tracking-wider">
              <Layers className="w-4 h-4 text-pink" />
              1. Pick Base Vector ({totalCollectionCount.toLocaleString()}+ SVGs)
            </div>
            <span className="text-[10px] font-mono text-muted-foreground">
              {totalMatched.toLocaleString()} matched
            </span>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search icons & logos (rocket, shield, react, github, cloud...)"
              className="w-full bg-background border border-border/40 rounded-[8px] pl-8 pr-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-pink"
            />
          </div>

          {/* Collection Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCollection("all")}
              className={`text-[10px] font-mono px-2.5 py-1 rounded-[5px] border transition-colors ${
                collection === "all"
                  ? "bg-pink text-pink-foreground border-pink font-bold"
                  : "bg-background border-border/40 text-muted-foreground hover:text-white"
              }`}
            >
              All
            </button>
            {collections.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCollection(c.id)}
                title={`${c.description} (${c.license})`}
                className={`text-[10px] font-mono px-2.5 py-1 rounded-[5px] border transition-colors ${
                  collection === c.id
                    ? "bg-pink text-pink-foreground border-pink font-bold"
                    : "bg-background border-border/40 text-muted-foreground hover:text-white"
                }`}
              >
                {c.label} ({c.count.toLocaleString()})
              </button>
            ))}
          </div>

          {/* Icon Grid */}
          <div className="h-[220px] overflow-y-auto bg-background/60 border border-border/30 rounded-[8px] p-2">
            {isLoadingLibrary && items.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-mono text-muted-foreground gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-pink" />
                Loading SVG collections...
              </div>
            ) : items.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
                No matching icons found. Try another keyword or leave blank to auto-pick.
              </div>
            ) : (
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                {items.map((item) => {
                  const isSelected = selectedIcon?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedIcon(item);
                        setGeneratedSvg(null);
                        setError(null);
                      }}
                      title={`${item.name} (${item.collectionLabel})`}
                      className={`group relative aspect-square rounded-[6px] border flex flex-col items-center justify-center p-2 transition-all ${
                        isSelected
                          ? "border-pink bg-pink/15 text-pink shadow-[0_0_12px_rgba(252,102,143,0.25)]"
                          : "border-border/20 bg-card/40 text-foreground hover:border-pink/50 hover:text-pink"
                      }`}
                    >
                      <div
                        className="w-6 h-6 [&>svg]:w-full [&>svg]:h-full"
                        dangerouslySetInnerHTML={{ __html: item.svg }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedIcon && (
            <div className="flex items-center justify-between text-[11px] font-mono bg-background/60 border border-border/30 rounded-[6px] px-3 py-1.5">
              <span className="text-muted-foreground truncate">
                Base: <span className="text-white font-bold">{selectedIcon.name}</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-pink/15 text-pink font-semibold shrink-0">
                {selectedIcon.collectionLabel}
              </span>
            </div>
          )}
        </div>

        {/* Step 2: AI Customization & Update */}
        <div className="bg-card/30 border border-border/40 rounded-[10px] p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-mono text-xs font-bold uppercase tracking-wider">
              <Wand2 className="w-4 h-4 text-pink" />
              2. AI Customize &amp; Update
            </div>
            <span className="text-[10px] font-mono text-muted-foreground">
              Self-Hosted AI
            </span>
          </div>

          {/* Style Presets */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Style Direction
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {(
                [
                  { id: "gradient", label: "Gradient" },
                  { id: "neon", label: "Neon" },
                  { id: "duotone", label: "Duotone" },
                  { id: "badge", label: "App Badge" },
                  { id: "minimal", label: "Minimal" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setStylePreset(p.id)}
                  className={`py-1.5 px-2 rounded-[6px] border text-[10px] font-mono transition-all ${
                    stylePreset === p.id
                      ? "border-pink bg-pink/15 text-white font-bold"
                      : "border-border/30 bg-background text-muted-foreground hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Colors + Container */}
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1 text-[10px] font-mono text-muted-foreground">
              <span className="flex items-center gap-1">
                <Palette className="w-3 h-3 text-pink" /> Primary
              </span>
              <div className="flex items-center gap-1.5 bg-background border border-border/40 rounded-[6px] px-2 py-1">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-[10px] text-white">{primaryColor}</span>
              </div>
            </label>

            <label className="space-y-1 text-[10px] font-mono text-muted-foreground">
              <span>Accent</span>
              <div className="flex items-center gap-1.5 bg-background border border-border/40 rounded-[6px] px-2 py-1">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-[10px] text-white">{secondaryColor}</span>
              </div>
            </label>

            <label className="space-y-1 text-[10px] font-mono text-muted-foreground">
              <span>Backdrop</span>
              <select
                value={backgroundStyle}
                onChange={(e) => setBackgroundStyle(e.target.value as BgStyle)}
                className="w-full bg-background border border-border/40 rounded-[6px] px-2 py-1.5 text-[10px] text-white focus:outline-none focus:border-pink"
              >
                <option value="none">Transparent</option>
                <option value="rounded-dark">Dark Badge</option>
                <option value="circle-gradient">Circle Badge</option>
              </select>
            </label>
          </div>

          {/* Prompt */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Requirements / Changes
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Make it a sleek SaaS app icon with rounded edges, smooth gradient fill, and subtle sparkle accents..."
              className="w-full bg-background border border-border/40 rounded-[8px] p-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-pink resize-none"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || (!selectedIcon && !prompt.trim())}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-[8px] bg-pink text-pink-foreground hover:opacity-95 disabled:opacity-50 transition-all font-bold uppercase tracking-wider text-xs font-mono shadow-[0_2px_15px_rgba(252,102,143,0.25)]"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Updating SVG with AI...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                Update &amp; Generate SVG
              </>
            )}
          </button>

          {error && (
            <div className="p-3 rounded-[8px] bg-destructive/10 border border-destructive/40 text-destructive text-xs font-mono flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Right Canvas: Preview, Compare & Export */}
      <section className="lg:col-span-7 flex flex-col overflow-hidden bg-background">
        {/* Top Toolbar */}
        <div className="border-b border-border/40 px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-card/10">
          <div className="flex items-center gap-1 bg-background p-0.5 rounded-[8px] border border-border/40 text-xs font-mono">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] transition-all ${
                viewMode === "preview"
                  ? "bg-pink text-pink-foreground font-bold"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compare")}
              disabled={!generatedSvg}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] transition-all disabled:opacity-40 ${
                viewMode === "compare"
                  ? "bg-pink text-pink-foreground font-bold"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              Base vs AI
            </button>
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] transition-all ${
                viewMode === "code"
                  ? "bg-pink text-pink-foreground font-bold"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              SVG Code
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Canvas Backdrop Switch */}
            <div className="flex items-center bg-background p-0.5 rounded-[6px] border border-border/40 text-[10px] font-mono">
              {(["checker", "dark", "light"] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setCanvasBg(bg)}
                  className={`px-2 py-1 rounded-[4px] capitalize ${
                    canvasBg === bg ? "bg-pink/20 text-pink font-bold" : "text-muted-foreground hover:text-white"
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!activeSvg}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-border/40 bg-card text-xs font-mono text-white hover:border-pink/50 disabled:opacity-40 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy SVG"}
            </button>

            <button
              type="button"
              onClick={() => handleDownload(activeSvg, generatedSvg ? "-ai" : "")}
              disabled={!activeSvg}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-pink text-pink-foreground text-xs font-mono font-bold hover:opacity-90 disabled:opacity-40 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              Download SVG
            </button>
          </div>
        </div>

        {/* Main Viewport */}
        <div className="flex-1 p-6 overflow-auto flex flex-col relative">
          {isGenerating ? (
            <div className="flex-1 bg-card/40 border border-pink/40 rounded-[12px] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border/30 pb-2.5">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-white">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-pink" />
                  <span>
                    Live SVG Code Stream
                    {selectedIcon ? ` · Base: ${selectedIcon.collectionLabel}/${selectedIcon.name}` : ""}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-pink">
                  {streamingCode.length} chars
                </span>
              </div>
              <pre className="flex-1 overflow-auto bg-background/70 border border-border/30 rounded-[8px] p-4 font-mono text-xs text-pink leading-relaxed whitespace-pre-wrap break-all">
                {streamingCode || "Waiting for first token from AI model..."}
                <span className="inline-block w-2 h-3.5 bg-pink animate-pulse ml-0.5 align-middle" />
              </pre>
            </div>
          ) : viewMode === "code" ? (
            <pre className="flex-1 bg-card/40 border border-border/40 rounded-[10px] p-4 text-xs font-mono text-foreground overflow-auto whitespace-pre-wrap break-all">
              {activeSvg || "Select or generate an SVG to inspect markup."}
            </pre>
          ) : viewMode === "compare" && selectedIcon && generatedSvg ? (
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-border/40 rounded-[12px] p-6 flex flex-col items-center justify-center gap-4 bg-card/20">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Base ({selectedIcon.collectionLabel}: {selectedIcon.name})
                </span>
                <div
                  className="w-48 h-48 flex items-center justify-center text-white [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: selectedIcon.svg }}
                />
                <button
                  type="button"
                  onClick={() => handleDownload(selectedIcon.svg, "-base")}
                  className="text-[11px] font-mono px-3 py-1 rounded border border-border/40 text-muted-foreground hover:text-white"
                >
                  Download Base SVG
                </button>
              </div>
              <div className="border border-pink/40 rounded-[12px] p-6 flex flex-col items-center justify-center gap-4 bg-pink/5">
                <span className="text-[11px] font-mono uppercase tracking-wider text-pink font-bold">
                  AI Updated Result
                </span>
                <div
                  className="w-48 h-48 flex items-center justify-center text-white [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: generatedSvg }}
                />
                {usedModelInfo && (
                  <span className="text-[10px] font-mono text-muted-foreground">{usedModelInfo}</span>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`flex-1 rounded-[12px] border border-border/40 flex flex-col items-center justify-center p-8 relative ${
                canvasBg === "light"
                  ? "bg-white text-slate-900"
                  : canvasBg === "dark"
                    ? "bg-[#09090b] text-white"
                    : "bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:16px_16px] bg-background text-white"
              }`}
            >
              {activeSvg ? (
                <>
                  <div
                    className="w-64 h-64 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full drop-shadow-sm"
                    dangerouslySetInnerHTML={{ __html: activeSvg }}
                  />
                  <div className="mt-6 flex items-center gap-2 text-[11px] font-mono text-muted-foreground bg-card/80 backdrop-blur px-3 py-1.5 rounded-full border border-border/40">
                    {generatedSvg ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-pink" />
                        <span className="text-white font-bold">AI Customized</span>
                        {usedModelInfo && <span>· {usedModelInfo}</span>}
                      </>
                    ) : (
                      <>
                        <Layers className="w-3.5 h-3.5 text-pink" />
                        <span>
                          Base SVG: <strong className="text-white">{selectedIcon?.name}</strong> (
                          {selectedIcon?.collectionLabel}) — click &ldquo;Update &amp; Generate SVG&rdquo; to customize
                        </span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs font-mono text-muted-foreground">
                  Choose an icon on the left or describe what you want to generate.
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

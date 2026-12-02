# Vectopus

![Vectopus Banner](public/banner.png)

Vectopus is a high-performance vector and diagram engineering suite. It pairs a client-side raster-to-vector tracer (PNG/JPG/WEBP to SVG) with an AI Flowchart & SVG Studio powered by **Self-Hosted LLM APIs** (Ollama, vLLM, llama.cpp), **Google Gemini**, or **Anthropic Claude**.

You can configure your API provider, model, and key either via server environment variables (`.env.local`) or directly inside the in-app **Self-Hosted AI Configuration** modal.

---

## Visual Previews

### Diagram Studio & Architecture Flowcharts
![Vectopus Diagram Studio](public/flowchart.png)

### Compact PPT Mode & Flowcharts
![Vectopus Studio Overview](public/studio.png)

### Raster-to-Vector Preprocessor & Interactive Split View
![Vectopus Split View](public/split.png)

### AI Node Expansion & Deepening
![AI Node Expansion](public/expand.png)

---

## Core Capabilities

### 1. AI Flowchart Studio
- **Default Flowchart Workspace**: Architectural diagrams, execution pipelines, and dataflows ready on launch.
- **Self-Hosted AI Inference**: Generates clean, robust Mermaid flowchart syntax using your Self-Hosted LLM API (or Gemini / Anthropic) with live code streaming and automated syntax self-repair.
- **Node-Level AI Expansion**: Click any flowchart node to trigger contextual branch expansion directly from the canvas.
- **Compact PPT Mode**: Reduces spacing (`nodeSpacing: 22`, `rankSpacing: 30`) and optimizes orientation for slide presentations.
- **Presentation Export**: One-click **download ppt (16:9)** slide generation (2880x1620 / 3840x2160) alongside standard vector SVG and high-resolution PNG exports.
- **High-Visibility Typography**: Clean, high-contrast text rendering with selectable font scaling (`14px`, `16px`, `18px`) and zero line glow.
- **Unlimited Viewport Navigation**: Focal-point zoom from `0.002x` to `250x` (`25,000%`) with smooth click-and-drag panning.

### 2. Whole-App Light & Dark Theme
- **Global Theme Engine**: Instant, unified toggle across the entire application interface (toolbars, canvases, cards, typography, and controls).
- **5 Professional Color Palettes**: Cyberpunk, Matrix, Sapphire, Amber, and Monochrome Pro.

### 3. Client-Side Image-to-Vector Studio
- **100% Private & Browser-Native**: Image tracing is processed directly on the client machine via Web APIs and canvas preprocessing.
- **Background Removal**: Auto-detection and interactive eyedropper chroma-key background removal.
- **5 Vectorization Presets**: Optimized profiles for logos, detailed illustrations, black-and-white silhouettes, technical outlines, and pixel art.
- **Interactive Split Slider**: Real-time curtain comparison overlay between the source raster pixels and generated SVG paths.
- **AI Vector Refinement**: Prompt-guided SVG simplification, recoloring, and path smoothing via your configured cloud LLM API.

---

## Architecture & Docker Setup

Vectopus runs as a lightweight Next.js 15 standalone container (`vectopus-app`) that connects directly to your chosen LLM API:

- **Self-Hosted** (Ollama, vLLM, llama.cpp, or any OpenAI-compatible endpoint)
- **Google Gemini** (`generativelanguage.googleapis.com`)
- **Anthropic Claude** (`api.anthropic.com`)

---

## Installation & Deployment

### Option A: Docker Compose (Recommended)

1. **Clone the repository**:
   ```bash
   git clone https://github.com/spideydotjs/vectopus.git
   cd vectopus
   ```

2. **Start the containers**:
   ```bash
   docker compose up -d
   ```

3. **Access the application**:
   - Open `http://localhost:3000` (or your configured `APP_PORT`).
   - The AI engine will be online and initialized automatically.

4. **Stop the environment**:
   ```bash
   docker compose down
   ```

---

### Option B: Local Host Development

If you prefer to run the Next.js development server directly on your host machine:

1. **Prerequisites**:
   - Node.js 20+
   - A Self-Hosted LLM endpoint (e.g. Ollama / vLLM) or a Gemini / Anthropic API key

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and add your endpoint & key:
   ```env
   LLM_PROVIDER="selfhosted"
   LLM_BASE_URL="https://llm.sonusid.in/v1"
   LLM_MODEL="qwen2.5-coder:3b"
   LLM_API_KEY="your-api-key-here"
   ```
   *(Alternatively, you can enter your API key directly in the in-app **API Configuration** modal.)*

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## Production Build Verification

Verify clean static generation and type safety:

```bash
npm run build
```

---

## Tech Stack

- **Framework**: Next.js 15 (App Router, Standalone Output)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **Diagram Engine**: Mermaid.js with custom layout post-processing
- **Vector Engine**: ImageTracerJS + HTML5 Canvas
- **AI Inference**: Self-Hosted LLM APIs (Ollama, vLLM, llama.cpp) + Google Gemini & Anthropic Claude
- **Icons**: Lucide React
- **Containerization**: Docker & Docker Compose

---

## License

This project is licensed under the GNU General Public License v3.0 (GPL-3.0). See [LICENSE](LICENSE) for details.

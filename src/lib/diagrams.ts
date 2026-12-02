/**
 * Utilities for Mermaid flowchart generation, sanitization, and AI prompt construction.
 */

/**
 * Extract, sanitize, and normalize Mermaid code from model responses.
 */
export function cleanMermaidCode(raw: string): string {
  if (!raw) return "";

  let cleaned = raw.trim();

  // Extract from markdown code blocks if present
  const codeBlockRegex = /```(?:mermaid)?\s*([\s\S]*?)```/i;
  const match = cleaned.match(codeBlockRegex);
  if (match && match[1]) {
    cleaned = match[1].trim();
  }

  // Remove any remaining stray backticks or markdown headers
  cleaned = cleaned.replace(/^`+|`+$/g, "").trim();

  // Clean lines
  const lines = cleaned.split(/\r?\n/);
  const filteredLines: string[] = [];
  let foundDiagramStart = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!foundDiagramStart) {
      if (
        trimmed.startsWith("flowchart") ||
        trimmed.startsWith("graph") ||
        trimmed.startsWith("sequenceDiagram") ||
        trimmed.startsWith("classDiagram") ||
        trimmed.startsWith("stateDiagram")
      ) {
        foundDiagramStart = true;
        filteredLines.push(line);
      }
      continue;
    }
    filteredLines.push(line);
  }

  if (filteredLines.length > 0) {
    cleaned = filteredLines.join("\n");
  }

  // Normalize legacy graph -> flowchart
  cleaned = cleaned.replace(/^graph\s+(TD|LR|TB|BT|RL)/m, "flowchart $1");

  // Fix spacing between opening brackets and quotes (causes Parse error got 'STR'):
  // e.g. ([ "text" ]) -> (["text"])
  cleaned = cleaned.replace(/\(\[\s*["']?\s*(.*?)\s*["']?\s*\]\)/g, '(["$1"])');
  cleaned = cleaned.replace(/\[\(\s*["']?\s*(.*?)\s*["']?\s*\)\]/g, '[("$1")]');
  cleaned = cleaned.replace(/\[\[\s*["']?\s*(.*?)\s*["']?\s*\]\]/g, '[["$1"]]');
  cleaned = cleaned.replace(/\{\{\s*["']?\s*(.*?)\s*["']?\s*\}\}/g, '{{"$1"}}');
  cleaned = cleaned.replace(/\(\(\s*["']?\s*(.*?)\s*["']?\s*\)\)/g, '(("$1"))');

  // Fix general bracket spacing before/after quotes
  cleaned = cleaned.replace(/(\(\[|\[\(|\[\[|\{\{|\(\(|\[|\(|\{)\s+["']/g, '$1"');
  cleaned = cleaned.replace(/["']\s+(\]\)|\)\]|\]\]|\}\}|\)\)|\]|\)|\})/g, '"$1');

  return cleaned;
}

/**
 * Robust fallback repair for Mermaid code when initial parsing fails.
 * Converts problematic shapes to standard rectangle ["..."] and diamond {"..."}.
 */
export function autoRepairMermaid(code: string): string {
  if (!code) return "";
  let repaired = cleanMermaidCode(code);

  // Convert stadium ([...]) to standard ["..."]
  repaired = repaired.replace(/([a-zA-Z0-9_-]+)\s*\(\[\s*["']?\s*([^\]]+?)\s*["']?\s*\]\)/g, '$1["$2"]');

  // Convert cylinder [("...")] to standard [("...")]
  repaired = repaired.replace(/([a-zA-Z0-9_-]+)\s*\[\(\s*["']?\s*([^\]]+?)\s*["']?\s*\)\]/g, '$1[("$2")]');

  // Convert subroutine [[...]] to standard ["..."]
  repaired = repaired.replace(/([a-zA-Z0-9_-]+)\s*\[\[\s*["']?\s*([^\]]+?)\s*["']?\s*\]\]/g, '$1["$2"]');

  // Ensure diamond shapes are clean: {"..."}
  repaired = repaired.replace(/([a-zA-Z0-9_-]+)\s*\{\s*["']?\s*([^}]+?)\s*["']?\s*\}/g, '$1{"$2"}');

  // Ensure standard rectangles are clean: ["..."]
  repaired = repaired.replace(/([a-zA-Z0-9_-]+)\s*\[\s*["']?\s*([^\]]+?)\s*["']?\s*\]/g, '$1["$2"]');

  // Trim edge labels: -->| Yes | -> -->|Yes|
  repaired = repaired.replace(/-->\|\s*(.*?)\s*\|/g, '-->|$1|');

  return repaired;
}

/**
 * Parse flowchart node IDs and labels for selection in AI Expand.
 */
export function extractFlowchartNodes(mermaidCode: string): { id: string; label: string }[] {
  const nodes: { id: string; label: string }[] = [];
  const lines = mermaidCode.split(/\r?\n/);
  const seen = new Set<string>();

  // Matches node definitions like: A["Label"] or B{"Decision"} or C(["Start"]) or D[("DB")]
  const nodeRegex = /\b([a-zA-Z0-9_-]+)\s*(\[\(|\{\{|\(\(|\(\[|\[\[|\[|\(|\{|\>)\s*["']?([^"'\]\)\}>]+)["']?\s*(\]\)|\}\}|\)\)|\)\]|\]\]|\]|\)|\}|\>)/g;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("flowchart") || trimmed.startsWith("graph") || trimmed.startsWith("subgraph") || trimmed.startsWith("%%")) {
      continue;
    }

    let match: RegExpExecArray | null;
    while ((match = nodeRegex.exec(trimmed)) !== null) {
      const id = match[1];
      const label = match[3].trim();
      if (!seen.has(id) && id !== "end" && id !== "subgraph") {
        seen.add(id);
        nodes.push({ id, label });
      }
    }
  }

  return nodes;
}

/**
 * Curated templates for instant preview and offline usage.
 */
export const SAMPLE_DIAGRAMS = {
  flowcharts: [
    {
      id: "ecommerce-checkout",
      title: "E-Commerce Checkout & Payment Flow",
      description: "Interactive checkout workflow with fraud validation, payment gateways, and order fulfillment.",
      orientation: "TD" as const,
      code: `flowchart TD
  Start(["Cart: Proceed to Checkout"]) --> AuthCheck{"User Authenticated?"}
  
  AuthCheck -->|No| LoginModal["Prompt Sign-In / Guest Mode"]
  LoginModal --> AuthCheck
  
  AuthCheck -->|Yes| Address["Select Shipping Address & Carrier"]
  Address --> InventoryCheck{"Inventory Reserved?"}
  
  InventoryCheck -->|Out of Stock| OutOfStockAlert["Notify User & Suggest Alternatives"]
  OutOfStockAlert --> CartReview["Return to Cart"]
  
  InventoryCheck -->|Available| PaymentSelect["Select Payment Method (Card, Apple Pay, Crypto)"]
  PaymentSelect --> FraudScan{"Fraud & 3DS Check"}
  
  FraudScan -->|High Risk| ReviewHold["Flag for Manual Security Audit"]
  FraudScan -->|Clear| ProcessPay["Submit to Payment Gateway"]
  
  ProcessPay --> PayResult{"Transaction Succeeded?"}
  PayResult -->|Failed| RetryPrompt["Display Gateway Error & Retry"]
  RetryPrompt --> PaymentSelect
  
  PayResult -->|Success| OrderCreate["Generate Order Record & Invoice"]
  OrderCreate --> DispatchWarehouse["Trigger Warehouse Fulfillment Event"]
  DispatchWarehouse --> Confirmation(["Order Confirmed & Email Sent"])`,
    },
    {
      id: "rag-ai-pipeline",
      title: "LLM Retrieval-Augmented Generation (RAG)",
      description: "End-to-end RAG architecture with vector embedding, hybrid search, reranking, and citation generation.",
      orientation: "LR" as const,
      code: `flowchart LR
  subgraph Ingestion ["1. Data Ingestion Pipeline"]
    RawDocs["Raw Documents (PDF, Web, DB)"] --> Chunker["Semantic Text Chunking"]
    Chunker --> EmbedModel["Embedding Model (e.g. text-embedding-3)"]
    EmbedModel --> VectorDB[("Vector DB (Pinecone / Qdrant)")]
  end

  subgraph QueryPipeline ["2. Query & Retrieval Pipeline"]
    UserQuery(["User Query"]) --> QueryEmbed["Query Embedding"]
    QueryEmbed --> HybridSearch["Hybrid Search: Dense Vector + BM25"]
    VectorDB -.-> HybridSearch
    HybridSearch --> Reranker["Cross-Encoder Reranker"]
    Reranker --> TopK["Top-K Context Chunks"]
  end

  subgraph Generation ["3. Synthesis & Verification"]
    TopK --> PromptBuilder["System & Grounded Context Builder"]
    UserQuery --> PromptBuilder
    PromptBuilder --> CoderLLM["Gemma 3 1B Model"]
    CoderLLM --> HallucinationGuard{"Factuality & Grounding Check"}
    HallucinationGuard -->|Passed| FinalResponse(["Answer with Source Citations"])
    HallucinationGuard -->|Failed| RefineQuery["Fallback or Clarification Request"]
  end`,
    },
    {
      id: "microservices-auth",
      title: "Microservices Authentication & API Gateway",
      description: "JWT validation, rate limiting, and zero-trust service mesh communication.",
      orientation: "TD" as const,
      code: `flowchart TD
  Client(["Web / Mobile Client"]) --> Cloudflare["Cloudflare Edge & WAF"]
  Cloudflare --> ApiGateway["Kong API Gateway & Rate Limiter"]
  
  ApiGateway --> AuthVerify{"Validate JWT & Signature"}
  AuthVerify -->|Invalid / Expired| RefreshToken{"Refresh Token Valid?"}
  RefreshToken -->|Yes| IssueNew["Issue New JWT via Auth0"]
  IssueNew --> ApiGateway
  RefreshToken -->|No| Reject(["401 Unauthorized"])
  
  AuthVerify -->|Valid| ServiceRouter["Service Mesh Router"]
  
  subgraph InternalServices ["Internal Kubernetes Cluster"]
    ServiceRouter --> UserService["User Service"]
    ServiceRouter --> CatalogService["Catalog Service"]
    ServiceRouter --> OrderService["Order Service"]
    
    UserService --> UserCache[("Redis Cache")]
    OrderService --> Kafka["Kafka Event Bus"]
    Kafka --> NotificationService["Notification Worker"]
  end`,
    },
  ],
};

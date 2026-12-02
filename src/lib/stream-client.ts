export interface StreamEvent {
  type: "meta" | "chunk" | "done" | "error";
  delta?: string;
  fullText?: string;
  error?: string;
  [key: string]: unknown;
}

/**
 * Consumes an NDJSON response stream from Vectopus AI endpoints, invoking
 * callbacks for live token chunks and returning the final `done` payload.
 */
export async function readNdjsonStream<T extends Record<string, unknown>>(
  res: Response,
  handlers: {
    onMeta?: (event: StreamEvent) => void;
    onChunk?: (delta: string, fullText: string) => void;
  }
): Promise<T> {
  if (!res.body) {
    throw new Error("Streaming response body is empty.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  let donePayload: T | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let event: StreamEvent;
      try {
        event = JSON.parse(trimmed) as StreamEvent;
      } catch {
        continue;
      }

      if (event.type === "meta") {
        handlers.onMeta?.(event);
      } else if (event.type === "chunk") {
        const delta = typeof event.delta === "string" ? event.delta : "";
        fullText = typeof event.fullText === "string" ? event.fullText : fullText + delta;
        handlers.onChunk?.(delta, fullText);
      } else if (event.type === "error") {
        throw new Error(event.error || "Stream generation failed.");
      } else if (event.type === "done") {
        donePayload = event as unknown as T;
      }
    }
  }

  if (buffer.trim()) {
    try {
      const event = JSON.parse(buffer.trim()) as StreamEvent;
      if (event.type === "error") {
        throw new Error(event.error || "Stream generation failed.");
      }
      if (event.type === "done") {
        donePayload = event as unknown as T;
      }
    } catch (e) {
      if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
        throw e;
      }
    }
  }

  if (!donePayload) {
    throw new Error("Stream ended without a final completion result.");
  }

  return donePayload;
}

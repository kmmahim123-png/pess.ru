/**
 * ============================================================================
 * DeptSync RU — Dual-Provider Multimodal AI Engine (src/lib/ai.ts)
 * ============================================================================
 * Supports BOTH:
 *  1. Google Gemini API (`GEMINI_API_KEY`) via official `@google/genai` SDK
 *     - Default model: `gemini-helium` (or `gemini-3.5-flash-lite` for lowest cost)
 *     - Uses Interactions API (`ai.interactions.create`) for Image / PDF / Text
 *  2. OpenRouter API (`OPENROUTER_API_KEY`)
 *     - OpenAI-compatible multimodal endpoint (`https://openrouter.ai/api/v1/chat/completions`)
 *     - Default model: `google/gemini-2.5-flash` (or any OpenRouter vision model)
 *
 * If neither key is set in `.env`, returns `mode: "demo"` so callers can offer
 * an interactive local parser & realistic preview without crashing.
 * ============================================================================
 */

import { GoogleGenAI } from "@google/genai";

export interface AiConfigStatus {
  configured: boolean;
  provider: "gemini" | "openrouter" | "demo";
  model: string;
}

export function getAiConfigStatus(): AiConfigStatus {
  const preferred = (process.env.AI_PROVIDER || "").toLowerCase();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  if ((preferred === "openrouter" && hasOpenRouter) || (!hasGemini && hasOpenRouter)) {
    return {
      configured: true,
      provider: "openrouter",
      model: process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash",
    };
  }

  if (hasGemini) {
    return {
      configured: true,
      provider: "gemini",
      model: process.env.GEMINI_MODEL || "gemini-helium",
    };
  }

  return {
    configured: false,
    provider: "demo",
    model: "local-smart-parser",
  };
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  // Strip optional markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("AI response did not contain valid JSON");
  }
}

export interface MultimodalJsonRequest {
  prompt: string;
  base64Data?: string;
  mimeType?: string;
}

/**
 * Calls Google Gemini (`@google/genai` Interactions API) or OpenRouter Vision API
 * and returns parsed JSON + provider metadata.
 */
export async function runMultimodalAiJson<T>(
  req: MultimodalJsonRequest
): Promise<{ ok: true; data: T; provider: string; model: string } | { ok: false; reason: "NO_API_KEY" | "API_ERROR"; error: string }> {
  const status = getAiConfigStatus();
  if (!status.configured) {
    return {
      ok: false,
      reason: "NO_API_KEY",
      error: "No GEMINI_API_KEY or OPENROUTER_API_KEY configured in .env",
    };
  }

  try {
    if (status.provider === "gemini") {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY!,
      });

      const inputParts: Array<Record<string, unknown>> = [
        { type: "text", text: req.prompt },
      ];

      if (req.base64Data && req.mimeType) {
        if (req.mimeType.startsWith("image/")) {
          inputParts.push({
            type: "image",
            data: req.base64Data,
            mime_type: req.mimeType,
          });
        } else {
          inputParts.push({
            type: "document",
            data: req.base64Data,
            mime_type: req.mimeType,
          });
        }
      }

      const interaction = await ai.interactions.create({
        model: status.model,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: inputParts as any,
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
        store: false,
      });

      const textOut =
        (interaction as { output_text?: string | null }).output_text || "";
      if (!textOut) {
        throw new Error("Empty response from Gemini API");
      }

      const parsed = extractJsonObject(textOut) as T;
      return {
        ok: true,
        data: parsed,
        provider: "gemini",
        model: status.model,
      };
    }

    // OpenRouter Multimodal Chat Completions API
    const content: Array<Record<string, unknown>> = [
      { type: "text", text: req.prompt },
    ];
    if (req.base64Data && req.mimeType) {
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${req.mimeType};base64,${req.base64Data}`,
        },
      });
    }

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3005",
        "X-Title": "DeptSync RU - University of Rajshahi",
      },
      body: JSON.stringify({
        model: status.model,
        messages: [{ role: "user", content }],
        response_format: { type: "json_object" },
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`OpenRouter HTTP ${res.status}: ${errTxt.slice(0, 200)}`);
    }

    const json = await res.json();
    const rawText = json?.choices?.[0]?.message?.content || "";
    const parsed = extractJsonObject(rawText) as T;
    return {
      ok: true,
      data: parsed,
      provider: "openrouter",
      model: status.model,
    };
  } catch (err) {
    return {
      ok: false,
      reason: "API_ERROR",
      error: err instanceof Error ? err.message : "AI extraction failed",
    };
  }
}

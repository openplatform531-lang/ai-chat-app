import { ApiError } from "@google/genai";

import { isAbortError } from "@/lib/chat/errors";

/** 기본 모델이 막히면 이 순서대로 시도한다. */
const DEFAULT_FALLBACKS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-flash-latest",
];

export function resolveGeminiModelCandidates(preferred: string): string[] {
  const fromEnv =
    process.env.GEMINI_MODEL_FALLBACKS?.split(",")
      .map((value) => value.trim())
      .filter(Boolean) ?? [];

  const ordered = [preferred, ...fromEnv, ...DEFAULT_FALLBACKS];
  const seen = new Set<string>();
  const models: string[] = [];
  for (const model of ordered) {
    if (seen.has(model)) continue;
    seen.add(model);
    models.push(model);
  }
  return models;
}

/** 할당량·과부하·모델 미지원일 때만 다음 모델로 넘긴다. */
export function isGeminiFailoverError(error: unknown): boolean {
  if (isAbortError(error)) return false;

  if (error instanceof ApiError) {
    if (error.status === 429 || error.status === 503) return true;
    if (error.status === 404 || error.status === 403) return true;
    if (looksLikeQuotaMessage(error.message)) return true;
    return false;
  }

  if (error instanceof Error && looksLikeQuotaMessage(error.message)) {
    return true;
  }

  return false;
}

function looksLikeQuotaMessage(message: string) {
  return /resource[_ ]?exhausted|quota|rate.?limit|too many requests|model .+ (not found|is not found|overloaded)/i.test(
    message,
  );
}

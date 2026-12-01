export function readModelLabel(): string {
  return (
    process.env.GEMINI_MODEL?.trim() ||
    process.env.LLM_MODEL?.trim() ||
    "미설정"
  );
}

import { ChevronRight, CircleAlert, CircleCheck, Loader2, Wrench } from "lucide-react";

import type { ToolCallImage, ToolCallRecord } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<ToolCallRecord["status"], string> = {
  running: "실행 중",
  success: "완료",
  error: "오류",
};

export function ToolCallCard({ call }: { call: ToolCallRecord }) {
  const images = call.images ?? [];
  const argEntries = Object.entries(call.args);
  const resultText =
    call.output && call.output !== "(이미지)"
      ? call.output
      : images.length > 0
        ? undefined
        : call.output;
  const openByDefault = call.status === "running" || images.length > 0 || argEntries.length > 0;

  return (
    <details
      className="group/tool overflow-hidden rounded-xl border border-border/80 bg-card text-sm shadow-sm"
      open={openByDefault}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open/tool:rotate-90"
          aria-hidden
        />
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
          <Wrench className="size-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium text-muted-foreground">활성화된 도구</span>
          <span className="block truncate font-mono text-xs">
            {call.server ? <span className="text-muted-foreground">{call.server} · </span> : null}
            {call.name}
          </span>
        </span>
        <span
          className={cn(
            "ml-auto flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
            call.status === "error"
              ? "bg-destructive/10 text-destructive"
              : call.status === "success"
                ? "bg-success/10 text-success"
                : "bg-muted text-muted-foreground",
          )}
        >
          {call.status === "running" ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : call.status === "success" ? (
            <CircleCheck className="size-3.5" aria-hidden />
          ) : (
            <CircleAlert className="size-3.5" aria-hidden />
          )}
          {STATUS_LABEL[call.status]}
        </span>
      </summary>
      <div className="flex flex-col gap-3 border-t px-3 py-3">
        <ArgsSection entries={argEntries} />
        {images.length > 0 ? <ImageSection images={images} /> : null}
        {call.status === "running" && resultText === undefined && images.length === 0 ? (
          <p className="text-xs text-muted-foreground">도구 응답을 기다리는 중…</p>
        ) : null}
        {resultText !== undefined ? (
          <Section label={call.status === "error" ? "도구 오류" : "도구 응답"} text={resultText} />
        ) : null}
      </div>
    </details>
  );
}

function ArgsSection({ entries }: { entries: [string, unknown][] }) {
  if (entries.length === 0) {
    return <Section label="매개변수" text="(없음)" />;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground">매개변수</span>
      <dl className="grid gap-1.5 rounded-lg bg-muted/50 px-2.5 py-2">
        {entries.map(([key, value]) => (
          <div key={key} className="grid gap-0.5 sm:grid-cols-[minmax(6rem,9rem)_1fr] sm:gap-3">
            <dt className="font-mono text-[11px] text-muted-foreground">{key}</dt>
            <dd className="font-mono text-xs break-all whitespace-pre-wrap">
              {formatArgValue(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ImageSection({ images }: { images: ToolCallImage[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground">이미지 결과</span>
      <ul className="flex flex-col gap-2">
        {images.map((image, index) => (
          <li key={`${image.src.slice(0, 48)}-${index}`}>
            {/* MCP 도구가 돌려준 data URL / 원격 이미지 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={image.alt ?? `도구 결과 이미지 ${index + 1}`}
              className="max-h-80 max-w-full rounded-lg border bg-background object-contain"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Section({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      <pre className="max-h-60 overflow-auto rounded-lg bg-muted/50 px-2.5 py-2 font-mono text-xs leading-5 whitespace-pre-wrap break-all">
        {text}
      </pre>
    </div>
  );
}

function formatArgValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

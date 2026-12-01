"use client";

import { useState } from "react";
import { AlertCircle, Check, Copy, Loader2, RotateCcw } from "lucide-react";

import { ErrorDetail } from "@/components/inspector/error-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { summarizeResultForDisplay, type MediaImage } from "@/lib/mcp/content-media";
import type { RunState } from "@/lib/mcp/types";

type ResultPanelProps = {
  state: RunState;
  onRetry: () => void;
};

export function ResultPanel({ state, onRetry }: ResultPanelProps) {
  const [copied, setCopied] = useState(false);

  if (state.status === "idle") {
    return (
      <Frame>
        <p className="px-4 py-8 text-center text-xs text-muted-foreground">
          실행하면 응답이 여기에 표시됩니다.
        </p>
      </Frame>
    );
  }

  if (state.status === "running") {
    return (
      <Frame>
        <div role="status" className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          응답을 기다리는 중
        </div>
      </Frame>
    );
  }

  if (state.status === "error") {
    return (
      <Frame>
        <div role="alert" className="flex flex-col items-center gap-3 px-4 py-6 text-center">
          <p className="flex items-center gap-1.5 text-sm text-destructive">
            <AlertCircle className="size-4" aria-hidden />
            {state.message}
          </p>
          <ErrorDetail detail={state.detail} />
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw data-icon="inline-start" />
            다시 시도
          </Button>
        </div>
      </Frame>
    );
  }

  const { json, images } = summarizeResultForDisplay(state.result);
  const copyText = JSON.stringify(state.result, null, 2);

  return (
    <Frame
      meta={
        <>
          <Badge variant={state.isError ? "destructive" : "secondary"}>
            {state.isError ? "isError" : "성공"}
          </Badge>
          <span className="font-mono text-[11px] text-muted-foreground">{state.durationMs}ms</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="ml-auto"
            aria-label="결과 복사"
            onClick={() => {
              void navigator.clipboard.writeText(copyText).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </>
      }
    >
      {images.length > 0 ? <ImageGallery images={images} /> : null}
      <pre className="max-h-96 overflow-auto px-4 py-3 font-mono text-xs leading-5 whitespace-pre-wrap break-all">
        {json}
      </pre>
    </Frame>
  );
}

function ImageGallery({ images }: { images: MediaImage[] }) {
  return (
    <ul className="flex flex-col gap-2 border-b px-4 py-3">
      {images.map((image, index) => (
        <li key={`${image.src.slice(0, 48)}-${index}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.src}
            alt={image.alt ?? `결과 이미지 ${index + 1}`}
            className="max-h-80 max-w-full rounded-lg border bg-background object-contain"
          />
        </li>
      ))}
    </ul>
  );
}

function Frame({ meta, children }: { meta?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label="응답" className="overflow-hidden rounded-xl border bg-muted/30">
      <div className="flex h-9 items-center gap-2 border-b px-3">
        <h3 className="text-xs font-medium text-muted-foreground">응답</h3>
        {meta}
      </div>
      {children}
    </section>
  );
}

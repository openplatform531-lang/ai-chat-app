"use client";

import { Loader2, Play, Square } from "lucide-react";

import { ResultPanel } from "@/components/inspector/result-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RunState } from "@/lib/mcp/types";

type RunPanelProps = {
  kind: string;
  title: string;
  subtitle?: string;
  description?: string;
  runLabel: string;
  state: RunState;
  onRun: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
};

export function RunPanel({
  kind,
  title,
  subtitle,
  description,
  runLabel,
  state,
  onRun,
  onCancel,
  children,
}: RunPanelProps) {
  const running = state.status === "running";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
            {kind}
          </Badge>
          <h2 className="truncate font-mono text-sm font-semibold">{title}</h2>
        </div>
        {subtitle ? (
          <p className="truncate font-mono text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </header>

      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!running) onRun();
        }}
      >
        {children}
        <div className="flex items-center gap-2">
          <Button type="submit" disabled={running}>
            {running ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <Play data-icon="inline-start" />
            )}
            {runLabel}
          </Button>
          {running ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              <Square data-icon="inline-start" />
              취소
            </Button>
          ) : null}
        </div>
      </form>

      <ResultPanel state={state} onRetry={onRun} />
    </div>
  );
}

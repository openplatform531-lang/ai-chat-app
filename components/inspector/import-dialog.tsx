"use client";

import { useRef, useState } from "react";
import { AlertCircle, FileUp } from "lucide-react";

import { TransportBadge } from "@/components/inspector/server-status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  CONFIG_FILE_EXAMPLE,
  ConfigFileError,
  parseConfigFile,
  type ImportResult,
} from "@/lib/mcp/config-file";
import type { McpServerConfig } from "@/lib/mcp/types";

type ImportDialogProps = {
  open: boolean;
  existingNames: string[];
  onOpenChange: (open: boolean) => void;
  onImport: (servers: McpServerConfig[]) => void;
};

export function ImportDialog({ open, existingNames, onOpenChange, onImport }: ImportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>MCP 설정 가져오기</DialogTitle>
          <DialogDescription>
            Claude Desktop, Cursor 형식의 <code className="font-mono">mcpServers</code> JSON을
            붙여 넣거나 파일을 선택하세요. 같은 이름의 서버는 덮어씁니다.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ImportForm
            existingNames={existingNames}
            onImport={(servers) => {
              onImport(servers);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ImportForm({
  existingNames,
  onImport,
}: {
  existingNames: string[];
  onImport: (servers: McpServerConfig[]) => void;
}) {
  const [text, setText] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  let parsed: ImportResult | null = null;
  let error: string | null = null;
  if (text.trim()) {
    try {
      parsed = parseConfigFile(text);
    } catch (cause) {
      error = cause instanceof ConfigFileError ? cause.message : "설정을 읽지 못했습니다.";
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">JSON</span>
        <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
          <FileUp data-icon="inline-start" />
          파일 선택
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void file.text().then(setText);
          }}
        />
      </div>

      <Textarea
        aria-label="MCP 설정 JSON"
        placeholder={CONFIG_FILE_EXAMPLE}
        value={text}
        onChange={(event) => setText(event.target.value)}
        spellCheck={false}
        aria-invalid={Boolean(error)}
        className="h-56 field-sizing-fixed resize-y font-mono text-xs"
      />

      {error ? (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="size-3.5" aria-hidden />
          {error}
        </p>
      ) : null}

      {parsed ? (
        <section aria-label="가져올 서버" className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium text-muted-foreground">
            가져올 서버 {parsed.servers.length}개
          </h3>
          <ul className="flex flex-col divide-y rounded-lg border">
            {parsed.servers.map((server) => (
              <li key={server.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                <span className="truncate font-mono text-xs">{server.name}</span>
                <TransportBadge transport={server.transport} />
                {existingNames.includes(server.name) ? (
                  <span className="ml-auto text-[11px] text-muted-foreground">덮어씀</span>
                ) : null}
              </li>
            ))}
            {parsed.skipped.map((item) => (
              <li key={item.name} className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                <span className="truncate font-mono line-through">{item.name}</span>
                <span className="ml-auto shrink-0">{item.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>취소</DialogClose>
        <Button
          type="button"
          disabled={!parsed || parsed.servers.length === 0}
          onClick={() => parsed && onImport(parsed.servers)}
        >
          {parsed?.servers.length ? `${parsed.servers.length}개 가져오기` : "가져오기"}
        </Button>
      </DialogFooter>
    </div>
  );
}

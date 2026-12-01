"use client";

import { useState } from "react";
import { Globe, TerminalSquare } from "lucide-react";

import {
  fromRows,
  KeyValueEditor,
  toRows,
  type KeyValueRow,
} from "@/components/inspector/key-value-editor";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { McpServerConfig, McpTransport } from "@/lib/mcp/types";

type ServerDialogProps = {
  open: boolean;
  server: McpServerConfig | null;
  takenNames: string[];
  onOpenChange: (open: boolean) => void;
  onSave: (server: McpServerConfig) => void;
};

export function ServerDialog({ open, server, takenNames, onOpenChange, onSave }: ServerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{server ? "서버 편집" : "MCP 서버 추가"}</DialogTitle>
          <DialogDescription>
            STDIO는 로컬 명령을 실행하고, Streamable HTTP는 원격 엔드포인트에 연결합니다.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ServerForm
            key={server?.id ?? "new"}
            server={server}
            takenNames={takenNames}
            onSave={(next) => {
              onSave(next);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

type Draft = {
  name: string;
  transport: McpTransport;
  command: string;
  args: string;
  env: KeyValueRow[];
  url: string;
  headers: KeyValueRow[];
};

function toDraft(server: McpServerConfig | null): Draft {
  return {
    name: server?.name ?? "",
    transport: server?.transport ?? "stdio",
    command: server?.transport === "stdio" ? server.command : "",
    args: server?.transport === "stdio" ? server.args.join("\n") : "",
    env: server?.transport === "stdio" ? toRows(server.env) : [],
    url: server?.transport === "streamable-http" ? server.url : "",
    headers: server?.transport === "streamable-http" ? toRows(server.headers) : [],
  };
}

function ServerForm({
  server,
  takenNames,
  onSave,
}: {
  server: McpServerConfig | null;
  takenNames: string[];
  onSave: (server: McpServerConfig) => void;
}) {
  const [draft, setDraft] = useState(() => toDraft(server));
  const [errors, setErrors] = useState<Partial<Record<"name" | "command" | "url", string>>>({});

  function patch(next: Partial<Draft>) {
    setDraft((prev) => ({ ...prev, ...next }));
  }

  function submit() {
    const name = draft.name.trim();
    const nextErrors: typeof errors = {};
    if (!name) nextErrors.name = "이름을 입력하세요.";
    else if (takenNames.includes(name)) nextErrors.name = "같은 이름의 서버가 있습니다.";
    if (draft.transport === "stdio" && !draft.command.trim()) {
      nextErrors.command = "실행할 명령을 입력하세요.";
    }
    if (draft.transport === "streamable-http" && !isHttpUrl(draft.url.trim())) {
      nextErrors.url = "http:// 또는 https://로 시작하는 URL을 입력하세요.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const id = server?.id ?? crypto.randomUUID();
    onSave(
      draft.transport === "stdio"
        ? {
            id,
            name,
            transport: "stdio",
            command: draft.command.trim(),
            args: draft.args.split("\n").map((arg) => arg.trim()).filter(Boolean),
            env: fromRows(draft.env),
          }
        : {
            id,
            name,
            transport: "streamable-http",
            url: draft.url.trim(),
            headers: fromRows(draft.headers),
          },
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Field id="server-name" label="이름" error={errors.name}>
        <Input
          id="server-name"
          autoFocus
          placeholder="my-server"
          value={draft.name}
          onChange={(event) => patch({ name: event.target.value })}
          aria-invalid={Boolean(errors.name)}
          className="font-mono"
        />
      </Field>

      <Tabs
        value={draft.transport}
        onValueChange={(value: McpTransport) => patch({ transport: value })}
        className="gap-4"
      >
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Transport</span>
          <TabsList className="w-full">
            <TabsTrigger value="stdio">
              <TerminalSquare data-icon="inline-start" />
              STDIO
            </TabsTrigger>
            <TabsTrigger value="streamable-http">
              <Globe data-icon="inline-start" />
              Streamable HTTP
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="stdio" className="flex flex-col gap-5">
          <Field id="server-command" label="명령" error={errors.command}>
            <Input
              id="server-command"
              placeholder="npx"
              value={draft.command}
              onChange={(event) => patch({ command: event.target.value })}
              aria-invalid={Boolean(errors.command)}
              className="font-mono"
            />
          </Field>
          <Field id="server-args" label="인자" hint="한 줄에 하나씩 입력합니다.">
            <Textarea
              id="server-args"
              placeholder={"-y\n@modelcontextprotocol/server-everything"}
              value={draft.args}
              onChange={(event) => patch({ args: event.target.value })}
              spellCheck={false}
              className="min-h-20 max-w-full font-mono text-xs"
            />
          </Field>
          <KeyValueEditor
            label="환경 변수"
            keyPlaceholder="API_KEY"
            valuePlaceholder="값"
            rows={draft.env}
            onChange={(env) => patch({ env })}
          />
        </TabsContent>

        <TabsContent value="streamable-http" className="flex flex-col gap-5">
          <Field id="server-url" label="URL" error={errors.url}>
            <Input
              id="server-url"
              type="url"
              placeholder="https://example.com/mcp"
              value={draft.url}
              onChange={(event) => patch({ url: event.target.value })}
              aria-invalid={Boolean(errors.url)}
              className="font-mono"
            />
          </Field>
          <KeyValueEditor
            label="헤더"
            keyPlaceholder="Authorization"
            valuePlaceholder="Bearer …"
            rows={draft.headers}
            onChange={(headers) => patch({ headers })}
          />
        </TabsContent>
      </Tabs>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>취소</DialogClose>
        <Button type="submit">{server ? "저장" : "추가"}</Button>
      </DialogFooter>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

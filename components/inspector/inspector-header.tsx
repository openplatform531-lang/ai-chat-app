import Link from "next/link";
import { Loader2, MessageSquare, PanelLeft, Pencil, Plug, Trash2, Unplug } from "lucide-react";

import { StatusLabel, TransportBadge } from "@/components/inspector/server-status";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";

type InspectorHeaderProps = {
  server: McpServerConfig | null;
  connection: ConnectionState;
  onOpenSidebar: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

export function InspectorHeader({
  server,
  connection,
  onOpenSidebar,
  onConnect,
  onDisconnect,
  onEdit,
  onRemove,
}: InspectorHeaderProps) {
  const { status } = connection;

  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="flex h-14 w-full items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-1.5 md:hidden"
            aria-label="서버 목록 열기"
            onClick={onOpenSidebar}
          >
            <PanelLeft />
          </Button>
          {server ? (
            <>
              <h1 className="truncate font-mono text-sm font-semibold">{server.name}</h1>
              <TransportBadge transport={server.transport} />
              <span className="hidden sm:inline-flex">
                <StatusLabel status={status} />
              </span>
            </>
          ) : (
            <h1 className="text-sm font-semibold tracking-tight">MCP Inspector</h1>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Link href="/" aria-label="채팅으로 돌아가기" className={buttonVariants({ variant: "ghost" })}>
            <MessageSquare data-icon="inline-start" />
            <span className="max-sm:hidden">채팅</span>
          </Link>
          {server ? (
            <>
              <Button type="button" variant="ghost" size="icon" aria-label="서버 편집" onClick={onEdit}>
                <Pencil />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="서버 삭제"
                className="hover:text-destructive"
                onClick={onRemove}
              >
                <Trash2 />
              </Button>
              {status === "connected" || status === "connecting" ? (
                <Button type="button" variant="outline" className="ml-1" onClick={onDisconnect}>
                  {status === "connecting" ? (
                    <Loader2 data-icon="inline-start" className="animate-spin" />
                  ) : (
                    <Unplug data-icon="inline-start" />
                  )}
                  {status === "connecting" ? "취소" : "연결 해제"}
                </Button>
              ) : (
                <Button type="button" className="ml-1" onClick={onConnect}>
                  <Plug data-icon="inline-start" />
                  연결
                </Button>
              )}
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}

import { Download, Plug, Plus, Upload } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";
import { StatusDot, TransportBadge } from "@/components/inspector/server-status";
import { Button } from "@/components/ui/button";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";
import { cn } from "@/lib/utils";

type ServerSidebarProps = {
  servers: McpServerConfig[];
  selectedId: string | null;
  connectionOf: (id: string) => ConnectionState;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onImport: () => void;
  onExport: () => void;
  storageWarning: string | null;
};

export function ServerSidebar({
  servers,
  selectedId,
  connectionOf,
  onSelect,
  onAdd,
  onImport,
  onExport,
  storageWarning,
}: ServerSidebarProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <BrandMark />
        <span className="text-sm font-semibold tracking-tight">MCP Inspector</span>
      </div>

      <div className="flex flex-col gap-2 px-3 pb-2">
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full justify-start rounded-xl bg-background"
          onClick={onAdd}
        >
          <Plus data-icon="inline-start" />
          서버 추가
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onImport}>
            <Upload data-icon="inline-start" />
            가져오기
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onExport}
            disabled={servers.length === 0}
          >
            <Download data-icon="inline-start" />
            내보내기
          </Button>
        </div>
      </div>

      <nav aria-label="MCP 서버" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <h2 className="mt-2 px-2 pb-1.5 text-[11px] font-medium text-muted-foreground">
          서버 {servers.length}
        </h2>
        {servers.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-2 px-4 text-center text-xs text-muted-foreground">
            <Plug className="size-5 opacity-60" aria-hidden />
            등록된 서버가 없습니다.
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {servers.map((server) => (
              <li key={server.id}>
                <button
                  type="button"
                  onClick={() => onSelect(server.id)}
                  aria-current={server.id === selectedId ? "page" : undefined}
                  className={cn(
                    "flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    server.id === selectedId
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
                  )}
                >
                  <StatusDot status={connectionOf(server.id).status} />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{server.name}</span>
                  <TransportBadge transport={server.transport} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border px-4 py-3 text-[11px] leading-4 text-muted-foreground">
        {storageWarning ? <p className="mb-1.5 text-destructive">{storageWarning}</p> : null}
        <p>
          서버 목록은 이 브라우저에 저장됩니다. 환경 변수·헤더 비밀값은 이 탭이 열려 있는
          동안만 유지되며, 탭을 닫으면 사라집니다. 공용 PC에 남기지 마세요.
        </p>
      </div>
    </div>
  );
}

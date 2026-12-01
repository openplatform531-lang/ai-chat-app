import Link from "next/link";
import { LogOut, PanelLeft, Plug, SquarePen } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  useConnectedServerCount,
  useMcpToolsEnabled,
} from "@/hooks/use-connected-servers";
import { cn } from "@/lib/utils";

type ChatHeaderProps = {
  title: string;
  modelName: string;
  userEmail: string;
  canReset: boolean;
  sidebarCollapsed: boolean;
  onNewChat: () => void;
  onLogout: () => void | Promise<void>;
  onOpenSidebar: () => void;
};

export function ChatHeader({
  title,
  modelName,
  userEmail,
  canReset,
  sidebarCollapsed,
  onNewChat,
  onLogout,
  onOpenSidebar,
}: ChatHeaderProps) {
  const mobileOnly = !sidebarCollapsed && "md:hidden";
  const mcpCount = useConnectedServerCount();
  const { enabled, setEnabled } = useMcpToolsEnabled();
  const toolsActive = enabled && mcpCount > 0;

  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("-ml-1.5", mobileOnly)}
            aria-label="채팅 목록 열기"
            title="채팅 목록 열기 (Ctrl+B)"
            onClick={onOpenSidebar}
          >
            <PanelLeft />
          </Button>
          <h1 className="truncate text-sm font-semibold tracking-tight">{title}</h1>
          <span className="hidden shrink-0 rounded-full border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground sm:inline">
            {modelName}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {mcpCount > 0 ? (
            <Button
              type="button"
              variant={toolsActive ? "secondary" : "outline"}
              size="sm"
              aria-pressed={toolsActive}
              aria-label={
                toolsActive
                  ? `MCP 도구 켜짐, 서버 ${mcpCount}개. 끄려면 클릭`
                  : `MCP 도구 꺼짐. 서버 ${mcpCount}개는 연결돼 있지만 채팅에서 쓰지 않습니다. 켜려면 클릭`
              }
              title={
                toolsActive
                  ? "채팅에서 MCP 도구를 사용 중입니다. 클릭하면 끕니다."
                  : "MCP 도구가 꺼져 있습니다. 클릭하면 다시 켭니다."
              }
              onClick={() => setEnabled(!enabled)}
              className={cn(
                "max-sm:px-2",
                !toolsActive && "border-amber-500/40 text-amber-800 dark:text-amber-200",
              )}
            >
              <Plug data-icon="inline-start" />
              <span className="max-sm:hidden">{toolsActive ? "MCP" : "MCP 끔"}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 font-mono text-[10px] leading-4",
                  toolsActive
                    ? "bg-success/15 text-success"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-200",
                )}
              >
                {toolsActive ? mcpCount : "off"}
              </span>
            </Button>
          ) : null}
          <span className="sr-only" role="status" aria-live="polite">
            {mcpCount > 0
              ? toolsActive
                ? `MCP 도구가 켜져 있습니다. 연결된 서버 ${mcpCount}개.`
                : "MCP 도구가 꺼져 있습니다. 채팅에서 도구를 호출하지 않습니다."
              : null}
          </span>
          <Link
            href="/inspector"
            title={
              mcpCount > 0
                ? `연결된 MCP 서버 ${mcpCount}개`
                : "Inspector에서 MCP 서버를 연결하면 채팅에서 도구를 쓸 수 있습니다"
            }
            className={buttonVariants({ variant: "ghost" })}
          >
            <Plug data-icon="inline-start" className={mcpCount > 0 ? "hidden" : undefined} />
            Inspector
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(mobileOnly)}
            aria-label="새 채팅"
            onClick={onNewChat}
            disabled={!canReset}
          >
            <SquarePen />
          </Button>
          <span
            className="hidden max-w-36 truncate text-[11px] text-muted-foreground sm:inline"
            title={userEmail}
          >
            {userEmail}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="로그아웃"
            title="로그아웃"
            onClick={() => {
              void onLogout();
            }}
          >
            <LogOut />
          </Button>
        </div>
      </div>
    </header>
  );
}

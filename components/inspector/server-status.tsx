import { Badge } from "@/components/ui/badge";
import type { ConnectionState, McpTransport } from "@/lib/mcp/types";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<ConnectionState["status"], string> = {
  disconnected: "연결 안 됨",
  connecting: "연결 중",
  connected: "연결됨",
  error: "오류",
};

const STATUS_DOT: Record<ConnectionState["status"], string> = {
  disconnected: "bg-muted-foreground/40",
  connecting: "animate-pulse bg-brand",
  connected: "bg-success",
  error: "bg-destructive",
};

export function StatusDot({
  status,
  className,
}: {
  status: ConnectionState["status"];
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={STATUS_LABEL[status]}
      className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status], className)}
    />
  );
}

export function StatusLabel({ status }: { status: ConnectionState["status"] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <StatusDot status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function TransportBadge({ transport }: { transport: McpTransport }) {
  return (
    <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-wide">
      {transport === "stdio" ? "stdio" : "http"}
    </Badge>
  );
}

import {
  AlertCircle,
  FileJson,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
} from "lucide-react";

import { CapabilityView } from "@/components/inspector/capability-view";
import { ErrorDetail } from "@/components/inspector/error-detail";
import { Button } from "@/components/ui/button";
import { missingSecretKeys } from "@/lib/mcp/server-storage";
import type { ConnectionState, McpServerConfig } from "@/lib/mcp/types";

type ConnectionBodyProps = {
  hasServers: boolean;
  server: McpServerConfig | null;
  connection: ConnectionState;
  refreshing: boolean;
  onAdd: () => void;
  onImport: () => void;
  onEdit: () => void;
  onConnect: () => void;
  onRefresh: () => void;
};

export function ConnectionBody({
  hasServers,
  server,
  connection,
  refreshing,
  onAdd,
  onImport,
  onEdit,
  onConnect,
  onRefresh,
}: ConnectionBodyProps) {
  if (!hasServers) {
    return (
      <Centered>
        <Server className="size-8 text-brand" aria-hidden />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold tracking-tight">MCP 서버를 연결해 보세요</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            서버를 추가하거나 기존 설정 파일을 가져오면 Tools, Resources, Prompts를 바로
            확인하고 실행할 수 있습니다.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={onAdd}>
            <Plus data-icon="inline-start" />
            서버 추가
          </Button>
          <Button type="button" variant="outline" onClick={onImport}>
            <FileJson data-icon="inline-start" />
            JSON 가져오기
          </Button>
        </div>
      </Centered>
    );
  }

  if (!server) {
    return (
      <Centered>
        <p className="text-sm text-muted-foreground">왼쪽 목록에서 서버를 선택하세요.</p>
      </Centered>
    );
  }

  if (connection.status === "connected") {
    const { info, capabilities } = connection;
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-start gap-3 border-b bg-muted/30 px-4 py-2 text-xs">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <dl className="flex flex-wrap gap-x-6 gap-y-1">
              <Meta label="서버" value={info.name} />
              {info.version ? <Meta label="버전" value={info.version} /> : null}
              {info.protocolVersion ? <Meta label="프로토콜" value={info.protocolVersion} /> : null}
            </dl>
            {info.instructions ? (
              <details>
                <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">
                  서버 안내문
                </summary>
                <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap text-muted-foreground">
                  {info.instructions}
                </p>
              </details>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="목록 새로고침"
            title="목록 새로고침"
            disabled={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          </Button>
        </div>
        <CapabilityView key={server.id} server={server} capabilities={capabilities} />
      </div>
    );
  }

  if (connection.status === "connecting") {
    return (
      <Centered>
        <div role="status" className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {server.name}에 연결하는 중
          </span>
          {server.transport === "stdio" ? (
            <span className="text-xs">처음 실행하는 패키지는 설치 때문에 시간이 걸릴 수 있습니다.</span>
          ) : null}
        </div>
      </Centered>
    );
  }

  const missing = missingSecretKeys(server);

  return (
    <Centered>
      <div className="flex w-full max-w-md flex-col gap-4 text-left">
        {connection.status === "error" ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5"
          >
            <p className="flex items-start gap-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {connection.message}
            </p>
            <ErrorDetail detail={connection.detail} />
          </div>
        ) : null}
        {missing.length > 0 ? (
          <div className="flex items-start gap-2 rounded-xl border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            <KeyRound className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <p className="flex-1">
              값이 비어 있는 항목이 있습니다: <span className="font-mono">{missing.join(", ")}</span>.
              비밀값은 탭이 닫히면 지워지므로 다시 입력해야 할 수 있습니다.
            </p>
            <Button type="button" variant="outline" size="xs" onClick={onEdit}>
              입력
            </Button>
          </div>
        ) : null}
        <ServerSummary server={server} />
        <Button type="button" className="self-start" onClick={onConnect}>
          {connection.status === "error" ? (
            <RotateCcw data-icon="inline-start" />
          ) : (
            <Plug data-icon="inline-start" />
          )}
          {connection.status === "error" ? "다시 연결" : "연결"}
        </Button>
      </div>
    </Centered>
  );
}

function ServerSummary({ server }: { server: McpServerConfig }) {
  const secretKeys = Object.keys(server.transport === "stdio" ? server.env : server.headers);

  return (
    <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-xl border bg-card p-4 text-sm">
      <dt className="text-muted-foreground">Transport</dt>
      <dd>{server.transport === "stdio" ? "STDIO" : "Streamable HTTP"}</dd>
      {server.transport === "stdio" ? (
        <>
          <dt className="text-muted-foreground">명령</dt>
          <dd className="font-mono text-xs leading-5 break-all">
            {[server.command, ...server.args].join(" ")}
          </dd>
        </>
      ) : (
        <>
          <dt className="text-muted-foreground">URL</dt>
          <dd className="font-mono text-xs leading-5 break-all">{server.url}</dd>
        </>
      )}
      <dt className="text-muted-foreground">
        {server.transport === "stdio" ? "환경 변수" : "헤더"}
      </dt>
      <dd className="font-mono text-xs leading-5 break-all">
        {secretKeys.length > 0 ? secretKeys.join(", ") : <span className="text-muted-foreground">없음</span>}
      </dd>
    </dl>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 overflow-y-auto p-6 text-center">
      {children}
    </div>
  );
}

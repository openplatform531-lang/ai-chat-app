"use client";

import { useState } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { BrandMark } from "@/components/chat/brand-mark";
import { ConnectionBody } from "@/components/inspector/connection-body";
import { ImportDialog } from "@/components/inspector/import-dialog";
import { InspectorHeader } from "@/components/inspector/inspector-header";
import { ServerDialog } from "@/components/inspector/server-dialog";
import { ServerSidebar } from "@/components/inspector/server-sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useInspector } from "@/hooks/use-inspector";
import { useMcpLifecycle } from "@/hooks/use-mcp-lifecycle";
import { CONFIG_FILE_NAME, serializeConfigFile } from "@/lib/mcp/config-file";
import type { McpServerConfig } from "@/lib/mcp/types";

export function InspectorScreen() {
  return (
    <AuthShell>
      {() => <AuthenticatedInspector />}
    </AuthShell>
  );
}

function AuthenticatedInspector() {
  useMcpLifecycle();
  const inspector = useInspector();
  const { servers, selected } = inspector;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [serverDialogOpen, setServerDialogOpen] = useState(false);
  const [editing, setEditing] = useState<McpServerConfig | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const connection = selected ? inspector.connectionOf(selected.id) : { status: "disconnected" as const };

  if (!inspector.ready) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background" role="status">
        <BrandMark className="animate-pulse" />
        <span className="sr-only">서버 목록을 불러오는 중</span>
      </div>
    );
  }

  function openEdit() {
    setEditing(selected);
    setServerDialogOpen(true);
  }

  function openAdd() {
    setEditing(null);
    setServerDialogOpen(true);
    setSidebarOpen(false);
  }

  function openImport() {
    setImportOpen(true);
    setSidebarOpen(false);
  }

  function exportConfig() {
    const blob = new Blob([serializeConfigFile(servers)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = CONFIG_FILE_NAME;
    link.click();
    URL.revokeObjectURL(url);
  }

  const sidebarProps = {
    servers,
    selectedId: selected?.id ?? null,
    connectionOf: inspector.connectionOf,
    onSelect: (id: string) => {
      inspector.select(id);
      setSidebarOpen(false);
    },
    onAdd: openAdd,
    onImport: openImport,
    onExport: exportConfig,
    storageWarning: inspector.storageWarning,
  };

  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="hidden w-72 shrink-0 border-r border-sidebar-border md:block">
        <ServerSidebar {...sidebarProps} />
      </aside>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-80 gap-0 p-0 md:hidden">
          <SheetTitle className="sr-only">MCP 서버 목록</SheetTitle>
          <ServerSidebar {...sidebarProps} />
        </SheetContent>
      </Sheet>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_10%,transparent),transparent)]"
        />
        <InspectorHeader
          server={selected}
          connection={connection}
          onOpenSidebar={() => setSidebarOpen(true)}
          onConnect={() => selected && void inspector.connect(selected)}
          onDisconnect={() => selected && inspector.disconnect(selected)}
          onEdit={openEdit}
          onRemove={() => setRemoveOpen(true)}
        />
        <div className="relative flex min-h-0 flex-1 flex-col">
          <ConnectionBody
            hasServers={servers.length > 0}
            server={selected}
            connection={connection}
            refreshing={inspector.refreshing}
            onAdd={openAdd}
            onImport={openImport}
            onEdit={openEdit}
            onConnect={() => selected && void inspector.connect(selected)}
            onRefresh={() => selected && void inspector.refresh(selected)}
          />
        </div>
      </main>

      <ServerDialog
        open={serverDialogOpen}
        server={editing}
        takenNames={servers.filter((item) => item.id !== editing?.id).map((item) => item.name)}
        onOpenChange={setServerDialogOpen}
        onSave={inspector.saveServer}
      />

      <ImportDialog
        open={importOpen}
        existingNames={servers.map((item) => item.name)}
        onOpenChange={setImportOpen}
        onImport={inspector.importServers}
      />

      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>서버를 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{selected?.name}&rdquo; 서버 설정과 연결이 제거됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (selected) inspector.removeServer(selected);
                setRemoveOpen(false);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

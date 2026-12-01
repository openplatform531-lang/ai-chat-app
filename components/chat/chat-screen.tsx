"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { AuthShell } from "@/components/auth/auth-shell";
import { BrandMark } from "@/components/chat/brand-mark";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useChatSession } from "@/hooks/use-chat-session";
import { useMcpLifecycle } from "@/hooks/use-mcp-lifecycle";
import { cn } from "@/lib/utils";

type ChatScreenProps = {
  modelName: string;
};

export function ChatScreen({ modelName }: ChatScreenProps) {
  return (
    <AuthShell>
      {(auth) => <AuthenticatedChat modelName={modelName} user={auth.user} onLogout={auth.logout} />}
    </AuthShell>
  );
}

function AuthenticatedChat({
  modelName: defaultModelName,
  user,
  onLogout,
}: {
  modelName: string;
  user: User;
  onLogout: () => Promise<void>;
}) {
  useMcpLifecycle();
  const chat = useChatSession(defaultModelName);
  const { streaming, stop, modelName } = chat;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "b") return;
      event.preventDefault();
      if (isDesktop()) setSidebarCollapsed((collapsed) => !collapsed);
      else setSidebarOpen((open) => !open);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!streaming) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") stop();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [streaming, stop]);

  if (!chat.ready) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background" role="status">
        <BrandMark className="animate-pulse" />
        <span className="sr-only">대화를 불러오는 중</span>
      </div>
    );
  }

  const sidebarProps = {
    sessions: chat.sessions,
    activeId: chat.session.id,
    onSelect: (id: string) => {
      chat.openChat(id);
      setSidebarOpen(false);
    },
    onNew: () => {
      chat.newChat();
      setSidebarOpen(false);
    },
    onDelete: chat.removeChat,
  };

  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside
        inert={sidebarCollapsed}
        className={cn(
          "hidden shrink-0 overflow-hidden border-sidebar-border transition-[width] duration-200 ease-out motion-reduce:transition-none md:block",
          sidebarCollapsed ? "w-0" : "w-72 border-r",
        )}
      >
        <div className="h-full w-72">
          <ChatSidebar {...sidebarProps} onCollapse={() => setSidebarCollapsed(true)} />
        </div>
      </aside>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-80 gap-0 p-0 md:hidden">
          <SheetTitle className="sr-only">채팅 기록</SheetTitle>
          <ChatSidebar {...sidebarProps} />
        </SheetContent>
      </Sheet>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--brand)_14%,transparent),transparent)]"
        />
        <ChatHeader
          title={chat.session.messages.length > 0 ? chat.session.title : "새 채팅"}
          modelName={modelName}
          userEmail={user.email ?? ""}
          canReset={chat.session.messages.length > 0}
          sidebarCollapsed={sidebarCollapsed}
          onNewChat={chat.newChat}
          onLogout={onLogout}
          onOpenSidebar={() => {
            if (isDesktop()) setSidebarCollapsed(false);
            else setSidebarOpen(true);
          }}
        />
        <MessageList
          key={chat.session.id}
          messages={chat.session.messages}
          onPick={(prompt) => {
            void chat.sendMessage(prompt);
          }}
          onRetry={() => {
            void chat.retry();
          }}
        />
        <Composer
          streaming={streaming}
          storageWarning={chat.storageWarning}
          onSend={(text) => {
            void chat.sendMessage(text);
          }}
          onStop={stop}
        />
      </main>
    </div>
  );
}

function isDesktop() {
  return window.matchMedia("(min-width: 48rem)").matches;
}

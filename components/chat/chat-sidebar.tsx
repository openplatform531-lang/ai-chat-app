"use client";

import { useState } from "react";
import { MessageSquare, PanelLeftClose, SquarePen, Trash2 } from "lucide-react";

import { BrandMark } from "@/components/chat/brand-mark";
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
import { Button } from "@/components/ui/button";
import { MAX_SESSIONS } from "@/lib/chat/session-storage";
import type { ChatSession } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

type ChatSidebarProps = {
  sessions: ChatSession[];
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onCollapse?: () => void;
};

export function ChatSidebar({
  sessions,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onCollapse,
}: ChatSidebarProps) {
  const [pendingDelete, setPendingDelete] = useState<ChatSession | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const groups = groupByDate(sessions);

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <BrandMark />
        <span className="text-sm font-semibold tracking-tight">Gemini Chat</span>
        {onCollapse ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-mr-1.5 ml-auto text-muted-foreground"
            aria-label="채팅 목록 접기"
            title="채팅 목록 접기 (Ctrl+B)"
            onClick={onCollapse}
          >
            <PanelLeftClose />
          </Button>
        ) : null}
      </div>

      <div className="px-3 pb-2">
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full justify-start rounded-xl bg-background"
          onClick={onNew}
        >
          <SquarePen data-icon="inline-start" />새 채팅
        </Button>
      </div>

      <nav aria-label="채팅 기록" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {sessions.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-2 px-4 text-center text-xs text-muted-foreground">
            <MessageSquare className="size-5 opacity-60" aria-hidden />
            아직 대화 기록이 없습니다.
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="mt-4 first:mt-2">
              <h2 className="px-2 pb-1.5 text-[11px] font-medium text-muted-foreground">
                {group.label}
              </h2>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((session) => (
                  <li key={session.id} className="group/item relative">
                    <button
                      type="button"
                      onClick={() => onSelect(session.id)}
                      aria-current={session.id === activeId ? "page" : undefined}
                      className={cn(
                        "flex h-9 w-full items-center rounded-lg pr-9 pl-2.5 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                        session.id === activeId
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
                      )}
                    >
                      <span className="truncate">{session.title}</span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`"${session.title}" 삭제`}
                      onClick={() => {
                        setPendingDelete(session);
                        setConfirmOpen(true);
                      }}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover/item:opacity-100 group-focus-within/item:opacity-100 hover:text-destructive focus:opacity-100 max-md:opacity-100"
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </nav>

      <p className="shrink-0 border-t border-sidebar-border px-4 py-3 text-[11px] leading-4 text-muted-foreground">
        최근 채팅 {MAX_SESSIONS}개까지 이 브라우저에 저장됩니다. 공용 PC에서는 민감한 내용을 입력하지 마세요.
      </p>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>채팅을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.title}&rdquo; 대화가 이 브라우저에서 지워집니다. 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDelete) onDelete(pendingDelete.id);
                setConfirmOpen(false);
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

type SessionGroup = { label: string; items: ChatSession[] };

function groupByDate(sessions: ChatSession[]): SessionGroup[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = startOfToday.getTime();
  const day = 24 * 60 * 60 * 1000;

  const buckets: SessionGroup[] = [
    { label: "오늘", items: [] },
    { label: "어제", items: [] },
    { label: "지난 7일", items: [] },
    { label: "이전", items: [] },
  ];
  for (const session of sessions) {
    const time = new Date(session.updatedAt).getTime();
    if (time >= today) buckets[0].items.push(session);
    else if (time >= today - day) buckets[1].items.push(session);
    else if (time >= today - 7 * day) buckets[2].items.push(session);
    else buckets[3].items.push(session);
  }
  return buckets.filter((bucket) => bucket.items.length > 0);
}

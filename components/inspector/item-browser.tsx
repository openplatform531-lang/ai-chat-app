"use client";

import { useState } from "react";
import { MousePointerClick, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type BrowserItem = {
  id: string;
  name: string;
  secondary?: string;
  group?: string;
};

type ItemBrowserProps = {
  label: string;
  items: BrowserItem[];
  emptyLabel: string;
  renderDetail: (id: string) => React.ReactNode;
};

export function ItemBrowser({ label, items, emptyLabel, renderDetail }: ItemBrowserProps) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? items.filter((item) =>
        `${item.name} ${item.secondary ?? ""}`.toLowerCase().includes(needle),
      )
    : items;
  const groups = groupItems(visible);
  const selected = items.find((item) => item.id === selectedId);

  return (
    <div className="grid h-full min-h-0 grid-rows-[minmax(0,16rem)_minmax(0,1fr)] md:grid-cols-[18rem_minmax(0,1fr)] md:grid-rows-1">
      <div className="flex min-h-0 flex-col border-b md:border-r md:border-b-0">
        <div className="relative p-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-5.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={`${label} 검색`}
            placeholder={`${label} 검색`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-8"
          />
        </div>
        <nav aria-label={label} className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {items.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">{emptyLabel}</p>
          ) : visible.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              &ldquo;{query}&rdquo;와 일치하는 항목이 없습니다.
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.label ?? "default"} className="mt-3 first:mt-0">
                {group.label ? (
                  <h3 className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">
                    {group.label}
                  </h3>
                ) : null}
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        aria-current={item.id === selectedId ? "true" : undefined}
                        className={cn(
                          "flex w-full flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                          item.id === selectedId
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-accent/60",
                        )}
                      >
                        <span className="w-full truncate font-mono text-xs font-medium">
                          {item.name}
                        </span>
                        {item.secondary ? (
                          <span className="line-clamp-1 w-full text-xs text-muted-foreground">
                            {item.secondary}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </nav>
      </div>

      <div className="min-h-0 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
          {selected ? (
            <div key={selected.id}>{renderDetail(selected.id)}</div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-16 text-center text-sm text-muted-foreground">
              <MousePointerClick className="size-5 opacity-60" aria-hidden />
              왼쪽 목록에서 항목을 선택하세요.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function groupItems(items: BrowserItem[]) {
  const groups: { label?: string; items: BrowserItem[] }[] = [];
  for (const item of items) {
    const group = groups.find((entry) => entry.label === item.group);
    if (group) group.items.push(item);
    else groups.push({ label: item.group, items: [item] });
  }
  return groups;
}

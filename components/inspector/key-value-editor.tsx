"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type KeyValueRow = { id: string; key: string; value: string };

type KeyValueEditorProps = {
  label: string;
  rows: KeyValueRow[];
  keyPlaceholder: string;
  valuePlaceholder: string;
  onChange: (rows: KeyValueRow[]) => void;
};

export function KeyValueEditor({
  label,
  rows,
  keyPlaceholder,
  valuePlaceholder,
  onChange,
}: KeyValueEditorProps) {
  const [revealed, setRevealed] = useState(false);

  function update(id: string, patch: Partial<KeyValueRow>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-medium">{label}</legend>
        <div className="flex items-center gap-1">
          {rows.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={revealed ? "값 숨기기" : "값 보기"}
              onClick={() => setRevealed((value) => !value)}
            >
              {revealed ? <EyeOff /> : <Eye />}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onChange([...rows, { id: crypto.randomUUID(), key: "", value: "" }])}
          >
            <Plus data-icon="inline-start" />
            추가
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          항목이 없습니다.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {rows.map((row, index) => (
            <li key={row.id} className="flex items-center gap-1.5">
              <Input
                aria-label={`${label} ${index + 1} 이름`}
                placeholder={keyPlaceholder}
                value={row.key}
                onChange={(event) => update(row.id, { key: event.target.value })}
                className="w-2/5 font-mono text-xs"
              />
              <Input
                aria-label={`${label} ${index + 1} 값`}
                placeholder={valuePlaceholder}
                type={revealed ? "text" : "password"}
                autoComplete="off"
                value={row.value}
                onChange={(event) => update(row.id, { value: event.target.value })}
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${label} ${index + 1} 삭제`}
                onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

export function toRows(record: Record<string, string>): KeyValueRow[] {
  return Object.entries(record).map(([key, value]) => ({ id: crypto.randomUUID(), key, value }));
}

export function fromRows(rows: KeyValueRow[]): Record<string, string> {
  return Object.fromEntries(
    rows.filter((row) => row.key.trim()).map((row) => [row.key.trim(), row.value]),
  );
}

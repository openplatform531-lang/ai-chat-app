"use client";

import { useId } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FormField, FormValues } from "@/lib/mcp/schema-args";

type ArgumentFormProps = {
  fields: FormField[];
  values: FormValues;
  errors: Record<string, string>;
  onChange: (name: string, value: string | boolean) => void;
};

export function ArgumentForm({ fields, values, errors, onChange }: ArgumentFormProps) {
  const baseId = useId();

  if (fields.length === 0) {
    return <p className="text-xs text-muted-foreground">입력 인자가 없습니다.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {fields.map((field) => {
        const id = `${baseId}-${field.name}`;
        const error = errors[field.name];
        const hintId = `${id}-hint`;
        const value = values[field.name];

        return (
          <div key={field.name} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Label htmlFor={id} className="font-mono text-xs">
                {field.name}
                {field.required ? <span className="text-destructive">*</span> : null}
              </Label>
              <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
                {field.kind === "json" ? "object" : field.kind}
              </Badge>
            </div>

            {field.kind === "boolean" ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  id={id}
                  type="checkbox"
                  checked={value === true}
                  onChange={(event) => onChange(field.name, event.target.checked)}
                  className="size-4 accent-primary"
                />
                {value === true ? "true" : "false"}
              </label>
            ) : field.kind === "enum" ? (
              <Select
                value={typeof value === "string" && value ? value : null}
                onValueChange={(next) => onChange(field.name, next ?? "")}
              >
                <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error)}>
                  <SelectValue placeholder="값 선택" />
                </SelectTrigger>
                <SelectContent>
                  {field.options?.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : field.kind === "json" ? (
              <Textarea
                id={id}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(field.name, event.target.value)}
                placeholder="{ }"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={hintId}
                className="min-h-20 max-w-full font-mono text-xs"
              />
            ) : (
              <Input
                id={id}
                inputMode={field.kind === "string" ? undefined : "decimal"}
                value={typeof value === "string" ? value : ""}
                onChange={(event) => onChange(field.name, event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={hintId}
              />
            )}

            {error || field.description ? (
              <p
                id={hintId}
                className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
              >
                {error ?? field.description}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

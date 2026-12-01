"use client";

import { useMemo, useState } from "react";

import { ArgumentForm } from "@/components/inspector/argument-form";
import { RunPanel } from "@/components/inspector/run-panel";
import { useRun } from "@/hooks/use-run";
import { getPrompt } from "@/lib/mcp/api-client";
import { buildArguments, type FormField, type FormValues } from "@/lib/mcp/schema-args";
import type { McpPrompt, McpServerConfig } from "@/lib/mcp/types";

export function PromptPanel({ server, prompt }: { server: McpServerConfig; prompt: McpPrompt }) {
  const fields = useMemo<FormField[]>(
    () =>
      (prompt.arguments ?? []).map((arg) => ({
        name: arg.name,
        kind: "string",
        required: arg.required ?? false,
        description: arg.description,
      })),
    [prompt],
  );
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { state, run, cancel } = useRun();

  function execute() {
    const built = buildArguments(fields, values);
    setErrors(built.errors);
    if (Object.keys(built.errors).length > 0) return;
    const args = Object.fromEntries(
      Object.entries(built.args).map(([key, value]) => [key, String(value)]),
    );
    void run((signal) => getPrompt(server, prompt.name, args, signal));
  }

  return (
    <RunPanel
      kind="prompt"
      title={prompt.name}
      description={prompt.description}
      runLabel="프롬프트 가져오기"
      state={state}
      onRun={execute}
      onCancel={cancel}
    >
      <ArgumentForm
        fields={fields}
        values={values}
        errors={errors}
        onChange={(name, value) => setValues((prev) => ({ ...prev, [name]: value }))}
      />
    </RunPanel>
  );
}

"use client";

import { useMemo, useState } from "react";

import { ArgumentForm } from "@/components/inspector/argument-form";
import { RunPanel } from "@/components/inspector/run-panel";
import { useRun } from "@/hooks/use-run";
import { callTool } from "@/lib/mcp/api-client";
import { buildArguments, fieldsFromSchema, initialValues } from "@/lib/mcp/schema-args";
import type { McpServerConfig, McpTool } from "@/lib/mcp/types";

export function ToolPanel({ server, tool }: { server: McpServerConfig; tool: McpTool }) {
  const fields = useMemo(() => fieldsFromSchema(tool.inputSchema), [tool]);
  const [values, setValues] = useState(() => initialValues(tool.inputSchema));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { state, run, cancel } = useRun();

  function execute() {
    const built = buildArguments(fields, values);
    setErrors(built.errors);
    if (Object.keys(built.errors).length > 0) return;
    void run((signal) => callTool(server, tool.name, built.args, signal));
  }

  return (
    <RunPanel
      kind="tool"
      title={tool.name}
      subtitle={tool.title}
      description={tool.description}
      runLabel="도구 실행"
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

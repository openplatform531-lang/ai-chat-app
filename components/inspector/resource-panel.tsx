"use client";

import { useMemo, useState } from "react";

import { ArgumentForm } from "@/components/inspector/argument-form";
import { RunPanel } from "@/components/inspector/run-panel";
import { useRun } from "@/hooks/use-run";
import { readResource } from "@/lib/mcp/api-client";
import { buildArguments, type FormField, type FormValues } from "@/lib/mcp/schema-args";
import type { McpResource, McpResourceTemplate, McpServerConfig } from "@/lib/mcp/types";
import { expandTemplate, templateVariables } from "@/lib/mcp/uri-template";

export function ResourcePanel({
  server,
  resource,
}: {
  server: McpServerConfig;
  resource: McpResource;
}) {
  const { state, run, cancel } = useRun();

  return (
    <RunPanel
      kind="resource"
      title={resource.name}
      subtitle={resource.uri}
      description={describe(resource.description, resource.mimeType)}
      runLabel="리소스 읽기"
      state={state}
      onRun={() => void run((signal) => readResource(server, resource.uri, signal))}
      onCancel={cancel}
    />
  );
}

export function ResourceTemplatePanel({
  server,
  template,
}: {
  server: McpServerConfig;
  template: McpResourceTemplate;
}) {
  const fields = useMemo<FormField[]>(
    () =>
      templateVariables(template.uriTemplate).map((name) => ({
        name,
        kind: "string",
        required: true,
      })),
    [template],
  );
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { state, run, cancel } = useRun();
  const uri = expandTemplate(template.uriTemplate, toStrings(values));

  function execute() {
    const built = buildArguments(fields, values);
    setErrors(built.errors);
    if (Object.keys(built.errors).length > 0) return;
    void run((signal) => readResource(server, uri, signal));
  }

  return (
    <RunPanel
      kind="template"
      title={template.name}
      subtitle={template.uriTemplate}
      description={describe(template.description, template.mimeType)}
      runLabel="리소스 읽기"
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
      <p className="rounded-lg bg-muted/60 px-3 py-2 font-mono text-xs break-all text-muted-foreground">
        {uri}
      </p>
    </RunPanel>
  );
}

function describe(description?: string, mimeType?: string) {
  return [description, mimeType].filter(Boolean).join(" · ") || undefined;
}

function toStrings(values: FormValues): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)]));
}

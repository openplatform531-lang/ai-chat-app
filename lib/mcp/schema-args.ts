import type { JsonSchema } from "@/lib/mcp/types";

export type FieldKind = "string" | "number" | "integer" | "boolean" | "enum" | "json";

export type FormField = {
  name: string;
  kind: FieldKind;
  required: boolean;
  description?: string;
  options?: string[];
};

export type FormValues = Record<string, string | boolean>;

export function fieldsFromSchema(schema: JsonSchema): FormField[] {
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {}).map(([name, prop]) => ({
    name,
    kind: kindOf(prop),
    required: required.has(name),
    description: prop.description,
    options: prop.enum?.map(String),
  }));
}

export function initialValues(schema: JsonSchema): FormValues {
  const values: FormValues = {};
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const kind = kindOf(prop);
    if (kind === "boolean") values[name] = prop.default === true;
    else if (prop.default === undefined) values[name] = "";
    else if (kind === "json") values[name] = JSON.stringify(prop.default, null, 2);
    else values[name] = String(prop.default);
  }
  return values;
}

export function buildArguments(fields: FormField[], values: FormValues) {
  const args: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const raw = values[field.name];
    if (field.kind === "boolean") {
      args[field.name] = raw === true;
      continue;
    }
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) {
      if (field.required) errors[field.name] = "필수 값입니다.";
      continue;
    }
    if (field.kind === "number" || field.kind === "integer") {
      const number = Number(text);
      if (Number.isNaN(number) || (field.kind === "integer" && !Number.isInteger(number))) {
        errors[field.name] = field.kind === "integer" ? "정수를 입력하세요." : "숫자를 입력하세요.";
      } else {
        args[field.name] = number;
      }
    } else if (field.kind === "json") {
      try {
        args[field.name] = JSON.parse(text);
      } catch {
        errors[field.name] = "올바른 JSON이 아닙니다.";
      }
    } else {
      args[field.name] = text;
    }
  }

  return { args, errors };
}

function kindOf(schema: JsonSchema): FieldKind {
  if (schema.enum && schema.enum.length > 0) return "enum";
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") : schema.type;
  switch (type) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "integer":
      return "integer";
    case "boolean":
      return "boolean";
    default:
      return "json";
  }
}

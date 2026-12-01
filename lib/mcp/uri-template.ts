const VARIABLE = /\{([^}]+)\}/g;

export function templateVariables(template: string): string[] {
  return [...new Set([...template.matchAll(VARIABLE)].map((match) => match[1]))];
}

export function expandTemplate(template: string, values: Record<string, string>): string {
  return template.replace(VARIABLE, (_, name: string) => encodeURIComponent(values[name] ?? ""));
}

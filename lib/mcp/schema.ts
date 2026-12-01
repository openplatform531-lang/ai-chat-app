import { z } from "zod";

const stringRecord = z.record(z.string(), z.string());

export const serverConfigSchema = z.discriminatedUnion("transport", [
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    transport: z.literal("stdio"),
    command: z.string().trim().min(1),
    args: z.array(z.string()),
    env: stringRecord,
  }),
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    transport: z.literal("streamable-http"),
    url: z.url({ protocol: /^https?$/ }),
    headers: stringRecord,
  }),
]);

const withServer = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ server: serverConfigSchema, ...shape });

export const actionSchemas = {
  connect: withServer({}),
  capabilities: withServer({}),
  disconnect: withServer({}),
  "call-tool": withServer({
    name: z.string().min(1),
    arguments: z.record(z.string(), z.unknown()),
  }),
  "read-resource": withServer({ uri: z.string().min(1) }),
  "get-prompt": withServer({
    name: z.string().min(1),
    arguments: stringRecord,
  }),
};

export type McpAction = keyof typeof actionSchemas;

export type ActionInput<A extends McpAction> = z.infer<(typeof actionSchemas)[A]>;

export function isMcpAction(value: string): value is McpAction {
  return Object.hasOwn(actionSchemas, value);
}

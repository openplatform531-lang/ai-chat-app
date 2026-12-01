import "server-only";

import { actionSchemas, type McpAction } from "@/lib/mcp/schema";
import { closeSession, getSession, type Session } from "@/lib/mcp/server/pool";
import type {
  JsonSchema,
  McpServerConfig,
  ServerCapabilities,
  ServerInfo,
} from "@/lib/mcp/types";

const REQUEST_TIMEOUT_MS = 55_000;
const MAX_PAGES = 20;

export async function runAction(action: McpAction, body: unknown, signal: AbortSignal) {
  const options = { signal, timeout: REQUEST_TIMEOUT_MS };

  switch (action) {
    case "connect": {
      const { server } = actionSchemas.connect.parse(body);
      const session = await getSession(server, { fresh: true, signal });
      return describe(server, session, options);
    }
    case "capabilities": {
      const { server } = actionSchemas.capabilities.parse(body);
      const session = await getSession(server, { signal });
      return describe(server, session, options);
    }
    case "disconnect": {
      const { server } = actionSchemas.disconnect.parse(body);
      await closeSession(server.id);
      return { ok: true };
    }
    case "call-tool": {
      const input = actionSchemas["call-tool"].parse(body);
      const { client } = await getSession(input.server, { signal });
      return client.callTool({ name: input.name, arguments: input.arguments }, undefined, options);
    }
    case "read-resource": {
      const input = actionSchemas["read-resource"].parse(body);
      const { client } = await getSession(input.server, { signal });
      return client.readResource({ uri: input.uri }, options);
    }
    case "get-prompt": {
      const input = actionSchemas["get-prompt"].parse(body);
      const { client } = await getSession(input.server, { signal });
      return client.getPrompt({ name: input.name, arguments: input.arguments }, options);
    }
  }
}

type RequestOptions = { signal: AbortSignal; timeout: number };

async function describe(
  server: McpServerConfig,
  session: Session,
  options: RequestOptions,
): Promise<{ info: ServerInfo; capabilities: ServerCapabilities }> {
  const { client } = session;
  const supported = client.getServerCapabilities() ?? {};
  const version = client.getServerVersion();

  const [tools, resources, resourceTemplates, prompts] = await Promise.all([
    supported.tools
      ? paginate((cursor) => client.listTools({ cursor }, options), (page) => page.tools)
      : [],
    supported.resources
      ? paginate((cursor) => client.listResources({ cursor }, options), (page) => page.resources)
      : [],
    supported.resources
      ? paginate(
          (cursor) => client.listResourceTemplates({ cursor }, options),
          (page) => page.resourceTemplates,
        ).catch(() => [])
      : [],
    supported.prompts
      ? paginate((cursor) => client.listPrompts({ cursor }, options), (page) => page.prompts)
      : [],
  ]);

  return {
    info: {
      name: version?.name ?? server.name,
      version: version?.version ?? "",
      protocolVersion: session.protocolVersion ?? "",
      instructions: client.getInstructions(),
    },
    capabilities: {
      tools: tools.map((tool) => ({
        name: tool.name,
        title: tool.title ?? tool.annotations?.title,
        description: tool.description,
        inputSchema: tool.inputSchema as JsonSchema,
      })),
      resources: resources.map((resource) => ({
        uri: resource.uri,
        name: resource.title ?? resource.name,
        description: resource.description,
        mimeType: resource.mimeType,
      })),
      resourceTemplates: resourceTemplates.map((template) => ({
        uriTemplate: template.uriTemplate,
        name: template.title ?? template.name,
        description: template.description,
        mimeType: template.mimeType,
      })),
      prompts: prompts.map((prompt) => ({
        name: prompt.name,
        description: prompt.description,
        arguments: prompt.arguments?.map((arg) => ({
          name: arg.name,
          description: arg.description,
          required: arg.required,
        })),
      })),
    },
  };
}

async function paginate<Page extends { nextCursor?: string }, Item>(
  load: (cursor: string | undefined) => Promise<Page>,
  pick: (page: Page) => Item[],
): Promise<Item[]> {
  const items: Item[] = [];
  let cursor: string | undefined;
  for (let count = 0; count < MAX_PAGES; count += 1) {
    const page = await load(cursor);
    items.push(...pick(page));
    cursor = page.nextCursor;
    if (!cursor) break;
  }
  return items;
}

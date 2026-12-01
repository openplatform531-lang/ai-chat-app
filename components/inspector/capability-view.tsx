"use client";

import { FileText, MessageSquareText, Wrench } from "lucide-react";

import { ItemBrowser } from "@/components/inspector/item-browser";
import { PromptPanel } from "@/components/inspector/prompt-panel";
import { ResourcePanel, ResourceTemplatePanel } from "@/components/inspector/resource-panel";
import { ToolPanel } from "@/components/inspector/tool-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { McpServerConfig, ServerCapabilities } from "@/lib/mcp/types";

type CapabilityViewProps = {
  server: McpServerConfig;
  capabilities: ServerCapabilities;
};

export function CapabilityView({ server, capabilities }: CapabilityViewProps) {
  const { tools, resources, resourceTemplates, prompts } = capabilities;

  return (
    <Tabs defaultValue="tools" className="min-h-0 flex-1 gap-0">
      <div className="shrink-0 border-b px-4">
        <TabsList variant="line" className="h-11">
          <TabsTrigger value="tools">
            <Wrench data-icon="inline-start" />
            Tools
            <Count value={tools.length} />
          </TabsTrigger>
          <TabsTrigger value="resources">
            <FileText data-icon="inline-start" />
            Resources
            <Count value={resources.length + resourceTemplates.length} />
          </TabsTrigger>
          <TabsTrigger value="prompts">
            <MessageSquareText data-icon="inline-start" />
            Prompts
            <Count value={prompts.length} />
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="tools" className="min-h-0">
        <ItemBrowser
          label="도구"
          emptyLabel="이 서버는 도구를 제공하지 않습니다."
          items={tools.map((tool) => ({
            id: tool.name,
            name: tool.name,
            secondary: tool.description,
          }))}
          renderDetail={(id) => {
            const tool = tools.find((item) => item.name === id);
            return tool ? <ToolPanel server={server} tool={tool} /> : null;
          }}
        />
      </TabsContent>

      <TabsContent value="resources" className="min-h-0">
        <ItemBrowser
          label="리소스"
          emptyLabel="이 서버는 리소스를 제공하지 않습니다."
          items={[
            ...resources.map((resource) => ({
              id: `resource:${resource.uri}`,
              name: resource.name,
              secondary: resource.uri,
              group: "리소스",
            })),
            ...resourceTemplates.map((template) => ({
              id: `template:${template.uriTemplate}`,
              name: template.name,
              secondary: template.uriTemplate,
              group: "템플릿",
            })),
          ]}
          renderDetail={(id) => {
            const resource = resources.find((item) => `resource:${item.uri}` === id);
            if (resource) return <ResourcePanel server={server} resource={resource} />;
            const template = resourceTemplates.find(
              (item) => `template:${item.uriTemplate}` === id,
            );
            return template ? <ResourceTemplatePanel server={server} template={template} /> : null;
          }}
        />
      </TabsContent>

      <TabsContent value="prompts" className="min-h-0">
        <ItemBrowser
          label="프롬프트"
          emptyLabel="이 서버는 프롬프트를 제공하지 않습니다."
          items={prompts.map((prompt) => ({
            id: prompt.name,
            name: prompt.name,
            secondary: prompt.description,
          }))}
          renderDetail={(id) => {
            const prompt = prompts.find((item) => item.name === id);
            return prompt ? <PromptPanel server={server} prompt={prompt} /> : null;
          }}
        />
      </TabsContent>
    </Tabs>
  );
}

function Count({ value }: { value: number }) {
  return (
    <span className="rounded-full bg-muted px-1.5 font-mono text-[10px] leading-4 text-muted-foreground">
      {value}
    </span>
  );
}

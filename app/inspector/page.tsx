import type { Metadata } from "next";

import { InspectorScreen } from "@/components/inspector/inspector-screen";

export const metadata: Metadata = {
  title: "MCP Inspector",
  description: "MCP 서버를 연결하고 Tools, Resources, Prompts를 테스트합니다.",
};

export default function InspectorPage() {
  return <InspectorScreen />;
}

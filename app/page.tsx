import { ChatScreen } from "@/components/chat/chat-screen";
import { readModelLabel } from "@/lib/chat/model-name";

export default function Home() {
  return <ChatScreen modelName={readModelLabel()} />;
}

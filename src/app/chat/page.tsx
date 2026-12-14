import { ChatUI } from "@/components/chat-ui";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Ask · Finance" };

export default function ChatPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ask about your money"
        lede="Answers come from your own transactions. Claude looks only at what each question needs, and the conversation isn't saved."
      />
      <ChatUI />
    </div>
  );
}

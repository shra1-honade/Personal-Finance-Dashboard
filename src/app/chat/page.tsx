import { ChatUI } from "@/components/chat-ui";

export const metadata = { title: "Ask · Finance" };

export default function ChatPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Ask about your money</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Answers come from your synced transactions. Claude reads only what each question needs, and the chat isn&apos;t saved.
        </p>
      </div>
      <ChatUI />
    </div>
  );
}

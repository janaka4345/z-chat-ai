import { ChatCanvas } from "#/features/new-ui/chat-canvas.tsx";

export function NewUiPage() {
  return (
    <main className="h-svh w-full overflow-hidden bg-[#F4F5F7]">
      <ChatCanvas className="h-full min-h-0" />
    </main>
  );
}

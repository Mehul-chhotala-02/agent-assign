import { useCallback, useEffect, useState } from "react";
import {
  fetchOutline,
  streamChat,
  type ChatMessage,
  type OutlineItem,
  type ToolActivity,
} from "./api";
import { ChatPanel } from "./components/ChatPanel";
import { OutlinePanel } from "./components/OutlinePanel";

function uid() {
  return crypto.randomUUID();
}

export default function App() {
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchOutline()
      .then((items) => {
        if (alive) setOutline(items);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const onSend = useCallback(
    async (text: string) => {
      setError(null);
      setBusy(true);

      const assistantId = uid();
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "user", content: text },
        { id: assistantId, role: "assistant", content: "", tools: [] },
      ]);

      const patch = (fn: (msg: ChatMessage) => ChatMessage) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? fn(m) : m)),
        );
      };

      try {
        const nextThread = await streamChat({
          message: text,
          threadId,
          onEvent: (event) => {
            switch (event.type) {
              case "token":
                patch((m) => ({ ...m, content: m.content + event.text }));
                break;
              case "tool_start": {
                const tool: ToolActivity = {
                  id: uid(),
                  name: event.name,
                  input: event.input,
                  status: "running",
                };
                patch((m) => ({ ...m, tools: [...(m.tools ?? []), tool] }));
                break;
              }
              case "tool_end":
                patch((m) => {
                  const tools = [...(m.tools ?? [])];
                  for (let i = tools.length - 1; i >= 0; i--) {
                    if (tools[i].name === event.name && tools[i].status === "running") {
                      tools[i] = { ...tools[i], status: "done", output: event.output };
                      break;
                    }
                  }
                  return { ...m, tools };
                });
                break;
              case "outline":
                setOutline(event.outline);
                break;
              case "error":
                setError(event.message);
                patch((m) => ({
                  ...m,
                  content: m.content || event.message,
                }));
                break;
            }
          },
        });
        if (nextThread) setThreadId(nextThread);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        patch((m) => ({ ...m, content: m.content || message }));
      } finally {
        setBusy(false);
      }
    },
    [threadId],
  );

  return (
    <div className="app">
      <header className="bar">
        <strong>Outline agent</strong>
        {error ? <span className="err">{error}</span> : null}
      </header>
      <main className="cols">
        <OutlinePanel items={outline} loading={loading} />
        <ChatPanel messages={messages} busy={busy} onSend={onSend} />
      </main>
    </div>
  );
}

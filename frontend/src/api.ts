export type OutlineItem = {
  id: string;
  title: string;
  description: string;
  position: number;
};

export type ToolActivity = {
  id: string;
  name: string;
  input?: unknown;
  output?: unknown;
  status: "running" | "done";
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolActivity[];
};

export type SseEvent =
  | { type: "token"; text: string }
  | { type: "tool_start"; name: string; input: unknown }
  | { type: "tool_end"; name: string; output: unknown }
  | { type: "outline"; outline: OutlineItem[] }
  | { type: "error"; message: string }
  | { type: "done"; threadId: string };

export async function fetchOutline(): Promise<OutlineItem[]> {
  const res = await fetch("/api/outline");
  if (!res.ok) throw new Error(`outline ${res.status}`);
  const data = (await res.json()) as { outline: OutlineItem[] };
  return data.outline;
}

export async function streamChat(args: {
  message: string;
  threadId: string | null;
  onEvent: (event: SseEvent) => void;
}): Promise<string | null> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: args.message,
      threadId: args.threadId,
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error((await res.text()) || `chat ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let threadId = args.threadId;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const line = part.split("\n").find((l) => l.startsWith("data: "));
      if (!line) continue;
      try {
        const event = JSON.parse(line.slice(6)) as SseEvent;
        args.onEvent(event);
        if (event.type === "done") threadId = event.threadId;
      } catch {
        // skip a broken frame
      }
    }
  }

  return threadId;
}

import type { Response } from "express";
import { randomUUID } from "node:crypto";
import { getAgent } from "../agent/agent.js";
import { outlineStore } from "../outline/store.js";
import { errText } from "../outline/types.js";

export type SseEvent =
  | { type: "token"; text: string }
  | { type: "tool_start"; name: string; input: unknown }
  | { type: "tool_end"; name: string; output: unknown }
  | { type: "outline"; outline: ReturnType<typeof outlineStore.get> }
  | { type: "error"; message: string }
  | { type: "done"; threadId: string };

function send(res: Response, event: SseEvent) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export async function handleChatStream(opts: {
  res: Response;
  message: string;
  threadId?: string;
}) {
  const { res, message } = opts;
  const threadId = opts.threadId?.trim() || randomUUID();

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const pushOutline = () => {
    send(res, { type: "outline", outline: outlineStore.get() });
  };

  const agent = getAgent(pushOutline);

  try {
    const run = await agent.streamEvents(
      { messages: [{ role: "user", content: message }] },
      { version: "v3", configurable: { thread_id: threadId } },
    );

    const tokens = (async () => {
      for await (const msg of run.messages) {
        for await (const token of msg.text) {
          if (token) send(res, { type: "token", text: token });
        }
      }
    })();

    const tools = (async () => {
      for await (const call of run.toolCalls) {
        send(res, { type: "tool_start", name: call.name, input: call.input });
        try {
          send(res, {
            type: "tool_end",
            name: call.name,
            output: await call.output,
          });
        } catch (err) {
          send(res, {
            type: "tool_end",
            name: call.name,
            output: { error: errText(err) },
          });
        }
      }
    })();

    await Promise.all([tokens, tools, run.output]);
    pushOutline();
    send(res, { type: "done", threadId });
  } catch (err) {
    send(res, { type: "error", message: errText(err) });
    send(res, { type: "done", threadId });
  } finally {
    res.end();
  }
}

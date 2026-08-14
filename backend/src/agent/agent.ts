import { createDeepAgent } from "deepagents";
import { MemorySaver } from "@langchain/langgraph";
import { createChatModel } from "./model.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { createOutlineTools } from "./tools.js";

type StreamHandle = {
  streamEvents: (
    input: { messages: Array<{ role: string; content: string }> },
    config: { version: "v3"; configurable: { thread_id: string } },
  ) => Promise<{
    messages: AsyncIterable<{ text: AsyncIterable<string> }>;
    toolCalls: AsyncIterable<{
      name: string;
      input: unknown;
      output: Promise<unknown>;
    }>;
    output: Promise<unknown>;
  }>;
};

const checkpointer = new MemorySaver();

let outlineListener: (() => void) | undefined;
let agent: StreamHandle | undefined;

export function getAgent(onOutlineChange?: () => void): StreamHandle {
  outlineListener = onOutlineChange;
  if (!agent) {
    const tools = createOutlineTools(() => outlineListener?.());
    agent = createDeepAgent({
      model: createChatModel({ temperature: 0 }),
      tools: [...tools],
      systemPrompt: SYSTEM_PROMPT,
      checkpointer,
    }) as StreamHandle;
  }
  return agent;
}

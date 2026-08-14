import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { outlineStore } from "../outline/store.js";
import { errText, type OutlineItem } from "../outline/types.js";
import { createChatModel } from "./model.js";

function ok(outline: unknown) {
  return JSON.stringify({ ok: true, outline });
}

function fail(err: unknown) {
  return JSON.stringify({ ok: false, error: errText(err) });
}

async function generateOutlineItems(
  topic: string,
  itemCount?: number,
): Promise<OutlineItem[]> {
  const count = itemCount && itemCount > 0 ? Math.min(itemCount, 20) : 6;
  const model = createChatModel({ temperature: 0.4 });

  const response = await model.invoke([
    {
      role: "system",
      content:
        'Return JSON only: {"items":[{"title":"...","description":"..."}]}. Short titles, one-sentence descriptions. No markdown.',
    },
    {
      role: "user",
      content: `Topic: ${topic}\nItems: ${count}`,
    },
  ]);

  const text =
    typeof response.content === "string"
      ? response.content
      : Array.isArray(response.content)
        ? response.content.map((part) => ("text" in part ? String(part.text) : "")).join("")
        : String(response.content);

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("create_outline: model did not return JSON");

  const parsed = JSON.parse(match[0]) as {
    items?: Array<{ title?: string; description?: string }>;
  };

  const items = (parsed.items ?? [])
    .filter((i) => i.title?.trim())
    .slice(0, count)
    .map((i) => ({
      id: "",
      title: i.title!.trim(),
      description: (i.description ?? "").trim(),
    }));

  if (!items.length) throw new Error("create_outline: empty result");
  return items;
}

export function createOutlineTools(onChange?: () => void) {
  const listOutline = tool(
    async () => {
      try {
        return ok(outlineStore.get());
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "list_outline",
      description:
        "Current outline with 1-based positions. Call this before edits if you don't already know ids/order.",
      schema: z.object({}),
    },
  );

  const createOutline = tool(
    async ({ topic, itemCount }) => {
      try {
        const outline = outlineStore.replaceAll(
          await generateOutlineItems(topic, itemCount),
        );
        onChange?.();
        return ok(outline);
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "create_outline",
      description:
        "Generate a new outline for a topic and replace everything. Only when the user wants to start over. itemCount defaults to 6.",
      schema: z.object({
        topic: z.string().describe("What the outline is about"),
        itemCount: z.number().int().positive().optional().describe("How many slides"),
      }),
    },
  );

  const addItem = tool(
    async ({ title, description, position }) => {
      try {
        const outline = outlineStore.addItem({ title, description, position });
        onChange?.();
        return ok(outline);
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "add_item",
      description:
        "Insert a slide. position is 1-based; omit it to append.",
      schema: z.object({
        title: z.string().describe("Slide title"),
        description: z.string().optional().describe("One-sentence description"),
        position: z.number().int().positive().optional().describe("1-based insert position"),
      }),
    },
  );

  const updateItem = tool(
    async ({ id, title, description }) => {
      try {
        if (title === undefined && description === undefined) {
          return fail("need title and/or description");
        }
        const outline = outlineStore.updateItem({ id, title, description });
        onChange?.();
        return ok(outline);
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "update_item",
      description:
        "Change title and/or description by id. Get the id from list_outline.",
      schema: z.object({
        id: z.string().describe("id from list_outline"),
        title: z.string().optional(),
        description: z.string().optional(),
      }),
    },
  );

  const moveItem = tool(
    async ({ id, position }) => {
      try {
        const outline = outlineStore.moveItem({ id, position });
        onChange?.();
        return ok(outline);
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "move_item",
      description:
        "Move an item to a 1-based position. Get the id from list_outline.",
      schema: z.object({
        id: z.string().describe("id from list_outline"),
        position: z.number().int().positive().describe("1-based target"),
      }),
    },
  );

  const deleteItem = tool(
    async ({ ids }) => {
      try {
        const outline = outlineStore.deleteItems(ids);
        onChange?.();
        return ok(outline);
      } catch (err) {
        return fail(err);
      }
    },
    {
      name: "delete_item",
      description:
        "Delete items by id. Resolve titles to ids with list_outline first.",
      schema: z.object({
        ids: z.array(z.string()).min(1).describe("ids to remove"),
      }),
    },
  );

  return [listOutline, createOutline, addItem, updateItem, moveItem, deleteItem];
}

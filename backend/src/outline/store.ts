import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { nanoid } from "nanoid";
import { appConfig } from "../config.js";
import {
  type OutlineDocument,
  type OutlineItem,
  type PositionedOutlineItem,
  withPositions,
} from "./types.js";

function readDoc(): OutlineDocument {
  if (!existsSync(appConfig.outlinePath)) {
    const seed = join(dirname(appConfig.outlinePath), "outline.seed.json");
    if (existsSync(seed)) copyFileSync(seed, appConfig.outlinePath);
    else writeFileSync(appConfig.outlinePath, JSON.stringify({ items: [] }, null, 2));
  }

  const parsed = JSON.parse(readFileSync(appConfig.outlinePath, "utf8")) as OutlineDocument;
  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error("outline.json must look like { items: [...] }");
  }
  return { items: parsed.items };
}

function writeDoc(doc: OutlineDocument): PositionedOutlineItem[] {
  writeFileSync(appConfig.outlinePath, `${JSON.stringify(doc, null, 2)}\n`);
  return withPositions(doc.items);
}

function clampPos(position: number, length: number): number {
  if (!Number.isFinite(position)) return length;
  return Math.max(1, Math.min(Math.trunc(position), length));
}

function newId() {
  return nanoid(6);
}

export const outlineStore = {
  get(): PositionedOutlineItem[] {
    return withPositions(readDoc().items);
  },

  replaceAll(items: OutlineItem[]): PositionedOutlineItem[] {
    return writeDoc({
      items: items.map((item) => ({
        id: item.id || newId(),
        title: item.title.trim(),
        description: (item.description ?? "").trim(),
      })),
    });
  },

  addItem(input: {
    title: string;
    description?: string;
    position?: number;
  }): PositionedOutlineItem[] {
    const title = input.title.trim();
    if (!title) throw new Error("title is required");

    const doc = readDoc();
    const item: OutlineItem = {
      id: newId(),
      title,
      description: (input.description ?? "").trim(),
    };
    const idx =
      input.position === undefined
        ? doc.items.length
        : clampPos(input.position, doc.items.length + 1) - 1;
    doc.items.splice(idx, 0, item);
    return writeDoc(doc);
  },

  updateItem(input: {
    id: string;
    title?: string;
    description?: string;
  }): PositionedOutlineItem[] {
    const doc = readDoc();
    const item = doc.items.find((i) => i.id === input.id);
    if (!item) throw new Error(`No item with id "${input.id}"`);

    if (input.title !== undefined) {
      const title = input.title.trim();
      if (!title) throw new Error("title cannot be empty");
      item.title = title;
    }
    if (input.description !== undefined) {
      item.description = input.description.trim();
    }
    return writeDoc(doc);
  },

  moveItem(input: { id: string; position: number }): PositionedOutlineItem[] {
    const doc = readDoc();
    const from = doc.items.findIndex((i) => i.id === input.id);
    if (from < 0) throw new Error(`No item with id "${input.id}"`);

    const [item] = doc.items.splice(from, 1);
    const to = clampPos(input.position, doc.items.length + 1) - 1;
    doc.items.splice(to, 0, item);
    return writeDoc(doc);
  },

  deleteItems(ids: string[]): PositionedOutlineItem[] {
    const unique = [...new Set(ids)];
    if (unique.length === 0) throw new Error("need at least one id");

    const doc = readDoc();
    const missing = unique.filter((id) => !doc.items.some((i) => i.id === id));
    if (missing.length) throw new Error(`unknown id(s): ${missing.join(", ")}`);

    doc.items = doc.items.filter((i) => !unique.includes(i.id));
    return writeDoc(doc);
  },
};

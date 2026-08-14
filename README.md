# Outline agent

Talk to an agent to edit a document outline. Outline on the left, chat on the right. Changes land in `data/outline.json`.

## Run it

```bash
npm install
cp .env.example .env   # set MODEL_PROVIDER + API key
npm run reset-outline  # optional, back to the starter deck
npm run dev
```

UI: http://localhost:5173  
API: http://localhost:3001

`.env` is the only setup step. `MODEL_PROVIDER` is `openai` or `anthropic`. Matching key: `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`. Optional: `MODEL_NAME`, `PORT`.

## What I built

Two endpoints (`GET /api/outline`, `POST /api/chat`) and a JSON file. Express instead of Nest — Nest would have been mostly folders around those two routes, and the interesting part is the agent, not the HTTP layer.

The agent is `createDeepAgent` with a MemorySaver checkpointer (thread id from the browser). Chat streams over SSE: tokens, tool start/end, and outline snapshots so the left panel updates mid-turn instead of waiting for the whole reply.

## Tools

Six tools, Zod schemas, ids internally. People don't type ids, so the prompt tells the model to `list_outline` first when it doesn't already know the current list.

I thought about title-based tools (`delete_item({ title })`) so the model wouldn't need ids. Dropped it — titles change, "pricing" is not unique, and relative positions ("before Next Steps") still need a lookup. Ids plus list is boring and it works.

`create_outline` calls the model itself to draft items, then replaces the file. The agent loop shouldn't be inventing slides in `add_item` one by one for a "start over" request.

## The messy prompts

These are the ones I actually designed for:

- **"Delete the pricing slide"** — two pricing slides. Ask which one.
- **"Change the description of Next Steps"** after it was renamed to Closing — if list_outline plus the last turn make it obvious, edit Closing. If not, ask.
- **"Move the appendix to the top"** — there isn't one. Say so. Don't add a fake appendix.
- **"Start over with a new outline about..."** — `create_outline`, not a pile of deletes.

If something isn't in the outline, the tools return an error string. The model should surface that rather than retrying blindly.

Deepagents also injects filesystem/todo tools. I didn't add a seventh outline tool; I told the model to ignore the extras. That's weaker than stripping them from the harness (`excludedTools`). I'd do that next.

## If I had more time

- Exclude the built-in deepagents tools so they aren't even visible.
- Parse `create_outline` JSON with Zod instead of a regex.
- Write the checkpointer to disk so a restart doesn't wipe the thread.
- A tiny replay script for the 11 prompts, mainly to catch "guessed instead of asked".

## Transcript / recording

`TRANSCRIPT.md` is the 11 exchanges pasted from the UI. Recording is the same run, unedited.

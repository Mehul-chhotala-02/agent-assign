import express from "express";
import cors from "cors";
import { appConfig } from "./config.js";
import { outlineStore } from "./outline/store.js";
import { errText } from "./outline/types.js";
import { handleChatStream } from "./routes/chat.js";

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    provider: appConfig.provider,
    model: appConfig.modelName,
  });
});

app.get("/api/outline", (_req, res) => {
  try {
    res.json({ outline: outlineStore.get() });
  } catch (err) {
    res.status(500).json({ error: errText(err) });
  }
});

app.post("/api/chat", async (req, res) => {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const threadId =
    typeof req.body?.threadId === "string" ? req.body.threadId : undefined;

  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  await handleChatStream({ res, message, threadId });
});

app.listen(appConfig.port, () => {
  console.log(`api  http://localhost:${appConfig.port}`);
  console.log(`file ${appConfig.outlinePath}`);
  console.log(`model ${appConfig.provider}/${appConfig.modelName}`);
});

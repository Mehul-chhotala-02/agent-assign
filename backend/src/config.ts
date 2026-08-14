import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

loadEnv({ path: resolve(process.cwd(), "../.env") });
loadEnv();

export type ModelProvider = "openai" | "anthropic";

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

function resolveOutlinePath(): string {
  if (process.env.OUTLINE_PATH?.trim()) {
    return resolve(process.cwd(), process.env.OUTLINE_PATH.trim());
  }
  const fromRoot = resolve(process.cwd(), "../data/outline.json");
  const fromCwd = resolve(process.cwd(), "data/outline.json");
  return existsSync(fromRoot) ? fromRoot : fromCwd;
}

export const appConfig = {
  port: Number(process.env.PORT ?? 3001),
  outlinePath: resolveOutlinePath(),
  get provider(): ModelProvider {
    const raw = (process.env.MODEL_PROVIDER ?? "openai").toLowerCase();
    if (raw !== "openai" && raw !== "anthropic") {
      throw new Error(`MODEL_PROVIDER must be openai or anthropic (got "${raw}")`);
    }
    return raw;
  },
  get modelName(): string {
    if (process.env.MODEL_NAME?.trim()) return process.env.MODEL_NAME.trim();
    return this.provider === "anthropic"
      ? "claude-sonnet-4-20250514"
      : "gpt-4o-mini";
  },
  apiKeyForProvider(): string {
    return this.provider === "anthropic"
      ? requireEnv("ANTHROPIC_API_KEY")
      : requireEnv("OPENAI_API_KEY");
  },
};

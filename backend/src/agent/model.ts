import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { appConfig } from "../config.js";

export function createChatModel(options?: {
  temperature?: number;
}): BaseChatModel {
  const temperature = options?.temperature ?? 0;
  const { modelName: model } = appConfig;
  const apiKey = appConfig.apiKeyForProvider();

  if (appConfig.provider === "anthropic") {
    return new ChatAnthropic({ model, temperature, apiKey });
  }

  return new ChatOpenAI({ model, temperature, apiKey });
}

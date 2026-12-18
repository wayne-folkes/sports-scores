import { BedrockRuntimeClient, ConverseCommand, type BedrockRuntimeClientConfig } from '@aws-sdk/client-bedrock-runtime';
import { awsCredentialsProvider } from '@vercel/functions/oidc';
import type { BoxscoreResponse } from './types';

const region = process.env.SUMMARY_AWS_REGION || 'us-east-1';
const defaultProfile = 'global.amazon.ergo-1.0';
const modelFinal = process.env.SUMMARY_MODEL_FINAL || defaultProfile;

// Older deployments may pin either form of Scout. Bedrock now rejects both
// for this account because the provider retired access to inactive users.
export function resolveLiveModel(override?: string): string {
  const scout = 'meta.llama4-scout-17b-instruct-v1:0';
  return !override || override === scout || override === `us.${scout}` ? defaultProfile : override;
}
const modelLive = resolveLiveModel(process.env.SUMMARY_MODEL_LIVE);

let cachedClient: BedrockRuntimeClient | null = null;

function getClient(): BedrockRuntimeClient {
  if (cachedClient) return cachedClient;

  const options: BedrockRuntimeClientConfig = { region };
  // VERCEL_OIDC_TOKEN is only an env var locally/at build; at runtime the
  // provider fetches the token from the request context itself.
  if (process.env.AWS_ROLE_ARN) {
    options.credentials = awsCredentialsProvider({ roleArn: process.env.AWS_ROLE_ARN });
  }

  cachedClient = new BedrockRuntimeClient(options);
  return cachedClient;
}

export function selectModelAndPrompt(gameState: string): { model: string; systemPrompt: string } {
  if (gameState === 'final' || gameState === 'post') {
    return {
      model: modelFinal,
      systemPrompt:
        'You are a sports desk writer. Provide a concise 3-4 sentence recap of this game based on the provided statistics. Never invent stats not present in the input.',
    };
  }
  if (gameState === 'in') {
    return {
      model: modelLive,
      systemPrompt:
        'You are a sports desk writer covering a live game. Provide a 2-3 sentence "state of the game" update based on the current statistics. Never invent stats not present in the input. State the score accurately: only say a team leads if its score is strictly higher; when the scores are equal, describe the game as tied (or scoreless if 0-0).',
    };
  }
  return {
    model: modelLive,
    systemPrompt:
      'You are a sports desk writer. Provide a 1-2 sentence preview of this upcoming game. Never invent stats not present in the input.',
  };
}

export async function generateSummary(normalizedBoxscore: BoxscoreResponse, gameState: string): Promise<{ summary: string; model: string }> {
  const client = getClient();
  const { model, systemPrompt } = selectModelAndPrompt(gameState);

  const response = await client.send(
    new ConverseCommand({
      modelId: model,
      system: [{ text: systemPrompt }],
      messages: [{ role: 'user', content: [{ text: JSON.stringify(normalizedBoxscore) }] }],
      inferenceConfig: { maxTokens: 1024 },
    })
  );

  const summary = (response.output?.message?.content || [])
    .map((block) => block.text)
    .filter((text): text is string => Boolean(text))
    .join('');

  return { summary, model };
}

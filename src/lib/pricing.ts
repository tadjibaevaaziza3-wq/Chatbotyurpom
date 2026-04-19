// Anthropic and Replicate unit pricing. Update alongside provider changes.
// Prices in USD.

export const ANTHROPIC_PRICES: Record<
  string,
  { inputPerMtok: number; outputPerMtok: number }
> = {
  "claude-sonnet-4-5": { inputPerMtok: 3.0, outputPerMtok: 15.0 },
  "claude-haiku-4-5": { inputPerMtok: 1.0, outputPerMtok: 5.0 },
};

export const REPLICATE_PRICES: Record<string, number> = {
  "black-forest-labs/flux-1.1-pro": 0.04,
  "stability-ai/sdxl": 0.0035,
};

export function anthropicCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const p = ANTHROPIC_PRICES[model];
  if (!p) return 0;
  return (
    (inputTokens / 1_000_000) * p.inputPerMtok +
    (outputTokens / 1_000_000) * p.outputPerMtok
  );
}

export function replicateCost(model: string, runs = 1): number {
  return (REPLICATE_PRICES[model] ?? 0) * runs;
}

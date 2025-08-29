export interface EmbeddingProvider {
  generateEmbedding(text: string): Promise<number[]>;
  getDimensions(): number;
  getModelName(): string;
}

export interface EmbeddingConfig {
  provider: "openai" | "local";
  apiKey?: string;
  model?: string;
  baseURL?: string;
}

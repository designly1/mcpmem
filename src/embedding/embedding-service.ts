import { EmbeddingProvider, EmbeddingConfig } from "./provider.js";
import { OpenAIEmbeddingProvider } from "./openai-provider.js";

export class EmbeddingService {
  private provider: EmbeddingProvider;

  constructor(config: EmbeddingConfig) {
    this.provider = this.createProvider(config);
  }

  private createProvider(config: EmbeddingConfig): EmbeddingProvider {
    switch (config.provider) {
      case "openai":
        if (!config.apiKey) {
          throw new Error("OpenAI API key is required for OpenAI provider");
        }
        return new OpenAIEmbeddingProvider(
          config.apiKey,
          config.model,
          config.baseURL
        );

      case "local":
        // TODO: Implement local embedding provider (e.g., using TensorFlow.js)
        throw new Error("Local embedding provider not yet implemented");

      default:
        throw new Error(`Unknown embedding provider: ${config.provider}`);
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    if (!text.trim()) {
      throw new Error("Text cannot be empty");
    }

    return this.provider.generateEmbedding(text);
  }

  getDimensions(): number {
    return this.provider.getDimensions();
  }

  getModelName(): string {
    return this.provider.getModelName();
  }

  // Utility method to calculate cosine similarity between two embeddings
  static cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Embeddings must have the same length");
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  // Utility method to preprocess text for better embeddings
  static preprocessText(text: string): string {
    return text
      .trim()
      .replace(/\s+/g, " ") // Replace multiple whitespace with single space
      .replace(/[\r\n]+/g, " ") // Replace newlines with spaces
      .substring(0, 8000); // Limit text length for embedding models
  }
}

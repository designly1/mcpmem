import { MemoryRepository } from "../database/index.js";
import { EmbeddingService, EmbeddingConfig } from "../embedding/index.js";
import { MCPMemConfig } from "../utils/config.js";
import {
  Memory,
  MemoryInput,
  SearchResult,
  SearchOptions,
} from "../types/index.js";

export class MemoryService {
  private repository: MemoryRepository;
  private embeddingService: EmbeddingService;

  constructor(config: MCPMemConfig) {
    this.repository = new MemoryRepository(config.database?.path);
    this.embeddingService = new EmbeddingService(config.embedding);
  }

  async storeMemory(input: MemoryInput): Promise<Memory> {
    const preprocessedText = EmbeddingService.preprocessText(input.content);
    const embedding = await this.embeddingService.generateEmbedding(
      preprocessedText
    );

    return this.repository.create(input, embedding);
  }

  async searchMemories(
    query: string,
    options: SearchOptions = {}
  ): Promise<SearchResult[]> {
    const preprocessedQuery = EmbeddingService.preprocessText(query);
    const queryEmbedding = await this.embeddingService.generateEmbedding(
      preprocessedQuery
    );

    return this.repository.searchSimilar(queryEmbedding, options);
  }

  async searchMemoriesByText(query: string, limit = 10): Promise<Memory[]> {
    return this.repository.searchByText(query, limit);
  }

  async getMemory(id: string): Promise<Memory | null> {
    return this.repository.findById(id);
  }

  async getAllMemories(limit = 100): Promise<Memory[]> {
    return this.repository.findAll(limit);
  }

  async updateMemory(
    id: string,
    input: Partial<MemoryInput>
  ): Promise<Memory | null> {
    let embedding: number[] | undefined;

    if (input.content !== undefined) {
      const preprocessedText = EmbeddingService.preprocessText(input.content);
      embedding = await this.embeddingService.generateEmbedding(
        preprocessedText
      );
    }

    return this.repository.update(id, input, embedding);
  }

  async deleteMemory(id: string): Promise<boolean> {
    return this.repository.delete(id);
  }

  async getMemoryCount(): Promise<number> {
    return this.repository.count();
  }

  getEmbeddingInfo(): { model: string; dimensions: number } {
    return {
      model: this.embeddingService.getModelName(),
      dimensions: this.embeddingService.getDimensions(),
    };
  }
}

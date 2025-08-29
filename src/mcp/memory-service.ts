import { MemoryRepository } from '../database/index.js';
import { EmbeddingService } from '../embedding/index.js';
import type { Memory, MemoryInput, SearchOptions, SearchResult } from '../types/index.js';
import type { MCPMemConfig } from '../utils/config.js';
export class MemoryService {
	private repository: MemoryRepository;
	private embeddingService?: EmbeddingService;
	constructor(config: MCPMemConfig) {
		this.repository = new MemoryRepository(config.database?.path);
		if (config.embedding) {
			try {
				this.embeddingService = new EmbeddingService(config.embedding);
			} catch (_error) {
				console.warn(
					'Warning: Embedding service not available. Semantic search will not work.',
				);
			}
		}
	}
	async storeMemory(input: MemoryInput): Promise<Memory> {
		if (!this.embeddingService) {
			throw new Error(
				'Embedding service not available. Configure embeddings to store memories.',
			);
		}
		const preprocessedText = EmbeddingService.preprocessText(input.content);
		const embedding = await this.embeddingService.generateEmbedding(preprocessedText);
		return this.repository.create(input, embedding);
	}
	async searchMemories(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
		if (!this.embeddingService) {
			throw new Error(
				'Embedding service not available. Configure embedding service to use semantic search.',
			);
		}
		const preprocessedQuery = EmbeddingService.preprocessText(query);
		const queryEmbedding = await this.embeddingService.generateEmbedding(preprocessedQuery);
		return this.repository.searchSimilar(queryEmbedding, options);
	}

	async getMemory(id: string): Promise<Memory | null> {
		return this.repository.findById(id);
	}
	async getAllMemories(limit = 100): Promise<Memory[]> {
		return this.repository.findAll(limit);
	}
	async updateMemory(id: string, input: Partial<MemoryInput>): Promise<Memory | null> {
		let embedding: number[] | undefined;
		if (input.content !== undefined) {
			if (!this.embeddingService) {
				throw new Error(
					'Embedding service not available. Configure embeddings to update memories.',
				);
			}
			const preprocessedText = EmbeddingService.preprocessText(input.content);
			embedding = await this.embeddingService.generateEmbedding(preprocessedText);
		}
		return this.repository.update(id, input, embedding);
	}
	async deleteMemory(id: string): Promise<boolean> {
		return this.repository.delete(id);
	}
	async clearAllMemories(): Promise<number> {
		return this.repository.clearAll();
	}
	async getMemoryCount(): Promise<number> {
		return this.repository.count();
	}
	getEmbeddingInfo(): { model: string; dimensions: number } {
		if (!this.embeddingService) {
			return {
				model: 'No embedding service configured',
				dimensions: 0,
			};
		}
		return {
			model: this.embeddingService.getModelName(),
			dimensions: this.embeddingService.getDimensions(),
		};
	}
	async reindexEmbeddings(batchSize = 100): Promise<number> {
		if (!this.embeddingService) {
			throw new Error(
				'Embedding service not available. Configure embeddings to run reindex.',
			);
		}
		let generated = 0;
		for (let i = 0; i < 1000; i++) {
			const missing = this.repository.findWithoutEmbeddings(batchSize);
			if (missing.length === 0) break;
			for (const { id, content } of missing) {
				const preprocessed = EmbeddingService.preprocessText(content);
				const vector = await this.embeddingService.generateEmbedding(preprocessed);
				this.repository.upsertEmbedding(id, vector);
				generated += 1;
			}
		}
		return generated;
	}
}
